package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.model.MovimentacaoCaixa;
import br.com.pizzariapdv.repository.MesaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import java.math.RoundingMode;
import java.util.Objects;

import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.PedidoRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class EstornoService {
    @org.springframework.beans.factory.annotation.Autowired
    private br.com.pizzariapdv.service.PermissaoPerfilService permissoes;

    private static final BigDecimal ZERO =
            BigDecimal.ZERO.setScale(2);

    private static final Set<String> FORMAS_VALIDAS = Set.of(
            "DINHEIRO",
            "PIX",
            "DEBITO",
            "CREDITO",
            "VOUCHER"
    );

    private final PedidoRepository pedidoRepository;

    private final PagamentoRepository pagamentoRepository;

    private final EstoqueService estoqueService;

    private final CaixaService caixaService;

    private final BloqueioFinanceiroService bloqueioFinanceiroService;

    private static final List<String> STATUS_ATIVOS = List.of(
            "ABERTO", "EM_PREPARO", "PRONTO", "EM_ENTREGA");
    private final ReservaEstoqueService reservaEstoqueService;
    private final MesaRepository mesaRepository;
    private final EmpresaAtual empresaAtual;
    private final ImpressaoAutomaticaService impressaoAutomaticaService;

    @jakarta.annotation.Resource
    private AuditoriaCancelamentoService auditoriaCancelamentoService;

    public EstornoService(
            PedidoRepository pedidoRepository,
            PagamentoRepository pagamentoRepository,
            EstoqueService estoqueService,
            CaixaService caixaService,
            BloqueioFinanceiroService bloqueioFinanceiroService,
            ReservaEstoqueService reservaEstoqueService,
            MesaRepository mesaRepository,
            EmpresaAtual empresaAtual,
            ImpressaoAutomaticaService impressaoAutomaticaService) {

        this.pedidoRepository = pedidoRepository;

        this.pagamentoRepository = pagamentoRepository;

        this.estoqueService = estoqueService;

        this.caixaService = caixaService;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
        this.reservaEstoqueService = reservaEstoqueService;
        this.mesaRepository = mesaRepository;
        this.empresaAtual = empresaAtual;
        this.impressaoAutomaticaService = impressaoAutomaticaService;
    }

    // Cancelamento integral: devolve somente o saldo ainda recebido.
    @Transactional
    public Map<String, Object> estornarPedido(Long empresaId, Long pedidoId,
            String motivo) {
        Long operador = validarOperador(empresaId, pedidoId);
        String motivoFinal = validarMotivo(motivo);
        Pedido pedido = bloquearPedido(empresaId, pedidoId);
        boolean finalizado = "FINALIZADO".equals(pedido.getStatus());
        if (!finalizado && !STATUS_ATIVOS.contains(pedido.getStatus())) {
            throw conflito("Pedido indisponivel para cancelamento.");
        }
        List<Pagamento> originais = pagamentoRepository
                .buscarRecebimentosDoPedido(pedidoId, empresaId);
        Map<Pagamento, BigDecimal> saldos = conferirHistorico(pedido, originais);
        if (originais.isEmpty()) {
            throw conflito("Pedido sem recebimentos. Utilize o cancelamento comum.");
        }
        BigDecimal saldo = saldos.values().stream().reduce(ZERO, BigDecimal::add);
        if (finalizado && saldo.compareTo(pedido.getTotal()) != 0) {
            throw conflito("Venda finalizada com divergencia financeira.");
        }
        permissoes.exigirFinanceiro(br.com.pizzariapdv.model.OperacaoPermissao.CANCELAR_PEDIDO, "X-Autorizacao-Cancelamento", "ESTORNO_INTEGRAL", pedidoId, saldo, motivoFinal);
        permissoes.exigirFinanceiro(br.com.pizzariapdv.model.OperacaoPermissao.ESTORNAR_PAGAMENTO, "X-Autorizacao-Gerencial", "INTEGRAL", pedidoId, saldo, motivoFinal);
        MovimentacaoCaixa turno = exigirTurno(empresaId);
        BigDecimal dinheiro = ZERO;
        for (var entrada : saldos.entrySet()) {
            if ("DINHEIRO".equals(entrada.getKey().getForma())) {
                dinheiro = dinheiro.add(entrada.getValue());
            }
        }
        conferirGaveta(empresaId, dinheiro);
        List<Map<String, Object>> devolvidos = finalizado
                ? estoqueService.devolverEstoqueVenda(empresaId, pedidoId, motivoFinal)
                : List.of();
        LocalDateTime agora = LocalDateTime.now();
        List<Pagamento> registros = new ArrayList<>();
        for (var entrada : saldos.entrySet()) {
            if (entrada.getValue().signum() > 0) {
                registros.add(criarEstorno(pedido, entrada.getKey(), entrada.getValue(),
                        motivoFinal, operador, turno.getId(), agora, null));
            }
        }
        if (!registros.isEmpty()) {
            registros = pagamentoRepository.saveAllAndFlush(registros);
        }
        pedido.getPagamentos().addAll(registros);
        pedido.setStatus("CANCELADO");
        registrarMotivo(pedido, motivoFinal, agora);
        pedidoRepository.saveAndFlush(pedido);
        conferirSaldo(pedido, ZERO);
        reservaEstoqueService.liberarReservas(empresaId, pedidoId);
        BigDecimal recebidoBruto = originais.stream().map(Pagamento::getValor).reduce(ZERO, BigDecimal::add);
        auditoriaCancelamentoService.registrar(pedido, motivoFinal, recebidoBruto, recebidoBruto, "ESTORNADO", agora);
        boolean mesaLiberada = liberarMesa(pedido);
        registrarComprovanteEstorno(pedido, registros, ZERO, motivoFinal, true);
        registrarCancelamentoCozinha(pedido, motivoFinal, agora);
        Map<String, Object> resultado = resposta(pedido, registros, ZERO, motivoFinal, false);
        resultado.put("estornadoEm", agora);
        resultado.put("mesaLiberada", mesaLiberada);
        resultado.put("itensDevolvidosAoEstoque", devolvidos);
        resultado.put("quantidadeProdutosDevolvidos", devolvidos.size());
        return resultado;
    }

    // Estorno individual em pedido ativo: nao cancela nem altera estoque.
    @Transactional
    public Map<String, Object> estornarPagamentoParcial(Long empresaId, Long pedidoId,
            Long pagamentoId, BigDecimal valor, String motivo, String chaveIdempotencia) {
        Long operador = validarOperador(empresaId, pedidoId);
        String motivoFinal = validarMotivo(motivo);
        if (pagamentoId == null || pagamentoId <= 0 || valor == null) {
            throw erro("Pagamento ou valor invalido.");
        }
        try { valor = valor.setScale(2, RoundingMode.UNNECESSARY); }
        catch (ArithmeticException e) { throw erro("Valor com mais de duas casas decimais."); }
        if (valor.signum() <= 0 || valor.compareTo(new BigDecimal("99999999.99")) > 0) {
            throw erro("Valor de estorno invalido.");
        }
        if (chaveIdempotencia == null || chaveIdempotencia.isBlank()
                || chaveIdempotencia.trim().length() > 100) {
            throw erro("Informe uma chave de idempotencia valida.");
        }
        String chave = chaveIdempotencia.trim();
        Pedido pedido = bloquearPedido(empresaId, pedidoId);
        permissoes.exigirFinanceiro(br.com.pizzariapdv.model.OperacaoPermissao.ESTORNAR_PAGAMENTO, "X-Autorizacao-Gerencial", "PARCIAL", pedidoId, pagamentoId, valor, motivoFinal, chave);
        List<Pagamento> anteriores = pagamentoRepository
                .buscarPorChaveIdempotencia(empresaId, pedidoId, chave);
        if (!anteriores.isEmpty()) {
            Pagamento anterior = anteriores.get(0);
            if (anteriores.size() != 1 || !Objects.equals(anterior.getPagamentoOriginalId(), pagamentoId)
                    || anterior.getValor().compareTo(valor.negate()) != 0
                    || !Objects.equals(anterior.getMotivoEstorno(), motivoFinal)) {
                throw conflito("Chave de idempotencia ja utilizada com outros dados.");
            }
            return resposta(pedido, anteriores, saldoAtual(pedido), motivoFinal, true);
        }
        if (!STATUS_ATIVOS.contains(pedido.getStatus())) {
            throw conflito("Estorno individual permitido somente em pedidos ativos.");
        }
        Map<Pagamento, BigDecimal> saldos = conferirHistorico(pedido,
                pagamentoRepository.buscarRecebimentosDoPedido(pedidoId, empresaId));
        Pagamento original = saldos.keySet().stream()
                .filter(p -> pagamentoId.equals(p.getId())).findFirst()
                .orElseThrow(() -> erro("Recebimento original nao encontrado neste pedido."));
        if (valor.compareTo(saldos.get(original)) > 0) {
            throw conflito("Estorno superior ao saldo do recebimento original.");
        }
        BigDecimal saldoAnterior = saldoAtual(pedido);
        MovimentacaoCaixa turno = exigirTurno(empresaId);
        conferirGaveta(empresaId, "DINHEIRO".equals(original.getForma()) ? valor : ZERO);
        Pagamento registro = criarEstorno(pedido, original, valor, motivoFinal,
                operador, turno.getId(), LocalDateTime.now(), chave);
        registro = pagamentoRepository.saveAndFlush(registro);
        pedido.getPagamentos().add(registro);
        pedidoRepository.saveAndFlush(pedido);
        BigDecimal saldoFinal = saldoAnterior.subtract(valor);
        conferirSaldo(pedido, saldoFinal);
        registrarComprovanteEstorno(pedido, List.of(registro), saldoFinal, motivoFinal, false);
        return resposta(pedido, List.of(registro), saldoFinal, motivoFinal, false);
    }

    private void registrarCancelamentoCozinha(Pedido pedido, String motivo,
            LocalDateTime agora) {
        String mesa = pedido.getMesaId() == null ? "" : mesaRepository
                .findById(pedido.getMesaId())
                .filter(m -> pedido.getEmpresaId().equals(m.getEmpresaId()))
                .map(m -> "MESA: " + m.getNumero() + "\n")
                .orElse("MESA ID: " + pedido.getMesaId() + "\n");
        String texto = "COZINHA - CANCELAMENTO TOTAL\n"
                + "================================\n"
                + "PEDIDO: " + pedido.getId() + "\n"
                + "TIPO: " + pedido.getTipo() + "\n"
                + mesa
                + "DATA: " + agora.format(java.time.format.DateTimeFormatter
                        .ofPattern("dd/MM/yyyy HH:mm:ss")) + "\n"
                + "MOTIVO: " + motivo + "\n"
                + "INTERROMPER O PREPARO, SE AINDA EM CURSO\n"
                + "NAO PREPARAR NOVOS ITENS\n";
        impressaoAutomaticaService.registrarDocumento(pedido,
                "CANCELAMENTO_PEDIDO", "COZINHA",
                "PEDIDO:" + pedido.getId() + ":CANCELAMENTO", texto, 1);
    }

    private void registrarComprovanteEstorno(Pedido pedido, List<Pagamento> registros,
            BigDecimal saldo, String motivo, boolean integral) {
        if (registros.isEmpty()) return;
        if (registros.stream().anyMatch(r -> r.getId() == null)) {
            throw new IllegalStateException("Estorno sem identificador apos persistencia.");
        }
        Pagamento primeiro = registros.get(0);
        StringBuilder texto = new StringBuilder();
        texto.append("COMPROVANTE DE ESTORNO\nNAO FISCAL\n");
        texto.append(integral ? "CANCELAMENTO INTEGRAL\n" : "ESTORNO PARCIAL\n");
        texto.append("================================\n");
        texto.append("PEDIDO: ").append(pedido.getId()).append("\n");
        texto.append("TIPO: ").append(pedido.getTipo()).append("\n");
        texto.append("DATA: ").append(primeiro.getPagoEm().format(
                java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss"))).append("\n");
        texto.append("OPERADOR: ").append(primeiro.getUsuarioId()).append("\n");
        texto.append("TURNO: ").append(primeiro.getTurnoCaixaId()).append("\n");
        texto.append("--------------------------------\n");
        BigDecimal total = ZERO;
        for (Pagamento registro : registros) {
            BigDecimal valor = registro.getValor().negate();
            total = total.add(valor);
            texto.append(registro.getForma()).append(": R$ ").append(valor.toPlainString()).append("\n");
            texto.append("ESTORNO N. ").append(registro.getId()).append("\n");
            texto.append("RECEBIMENTO N. ").append(registro.getPagamentoOriginalId()).append("\n");
        }
        texto.append("--------------------------------\n");
        texto.append("TOTAL ESTORNADO: R$ ").append(total.toPlainString()).append("\n");
        texto.append("SALDO RECEBIDO: R$ ").append(saldo.toPlainString()).append("\n");
        if (!integral) {
            texto.append("SALDO A PAGAR: R$ ").append(pedido.getTotal().subtract(saldo).toPlainString()).append("\n");
        }
        texto.append("STATUS: ").append(pedido.getStatus()).append("\n");
        texto.append("MOTIVO: ").append(motivo).append("\n");
        texto.append("================================\n");
        impressaoAutomaticaService.registrarDocumento(pedido,
                "COMPROVANTE_ESTORNO", "CAIXA",
                "PEDIDO:" + pedido.getId() + ":ESTORNO:" + primeiro.getId(),
                texto.toString(), 2);
    }

    private Long validarOperador(Long empresaId, Long pedidoId) {
        if (empresaId == null || empresaId <= 0 || pedidoId == null || pedidoId <= 0) {
            throw erro("Empresa ou pedido invalido.");
        }
        Long operador = empresaAtual.usuarioId();
        if (!empresaId.equals(empresaAtual.id()) || operador == null || operador <= 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Operador nao autorizado.");
        }
        return operador;
    }

    private Pedido bloquearPedido(Long empresaId, Long pedidoId) {
        bloqueioFinanceiroService.bloquear(empresaId);
        return pedidoRepository.buscarParaAtualizacao(pedidoId, empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Pedido nao encontrado."));
    }

    private MovimentacaoCaixa exigirTurno(Long empresaId) {
        MovimentacaoCaixa turno = caixaService.turnoAberto(empresaId);
        if (turno == null) throw conflito("Abra o caixa antes de realizar o estorno.");
        return turno;
    }

    private BigDecimal saldoAtual(Pedido pedido) {
        BigDecimal saldo = pagamentoRepository.somarSaldoDoPedido(pedido.getId(), pedido.getEmpresaId());
        if (saldo == null) throw conflito("Saldo financeiro indisponivel.");
        return saldo;
    }

    private void conferirSaldo(Pedido pedido, BigDecimal esperado) {
        if (saldoAtual(pedido).compareTo(esperado) != 0) {
            throw conflito("Saldo financeiro inconsistente.");
        }
    }

    private Map<Pagamento, BigDecimal> conferirHistorico(Pedido pedido, List<Pagamento> originais) {
        Long empresaId = pedido.getEmpresaId();
        Long pedidoId = pedido.getId();
        if (!pagamentoRepository.buscarEstornosSemVinculoOriginal(empresaId, pedidoId).isEmpty()) {
            throw conflito("Historico legado sem vinculo de estorno. Necessaria conciliacao.");
        }
        Map<Pagamento, BigDecimal> saldos = new LinkedHashMap<>();
        BigDecimal total = ZERO;
        for (Pagamento original : originais) {
            if (original.getValor() == null || original.getValor().signum() <= 0
                    || original.getForma() == null || !FORMAS_VALIDAS.contains(original.getForma())) {
                throw conflito("Recebimento original inconsistente.");
            }
            BigDecimal estornado = pagamentoRepository.somarEstornosDoPagamentoOriginal(
                    empresaId, pedidoId, original.getId());
            if (estornado == null || estornado.signum() < 0
                    || estornado.compareTo(original.getValor()) > 0) {
                throw conflito("Historico de estorno inconsistente.");
            }
            BigDecimal restante = original.getValor().subtract(estornado);
            saldos.put(original, restante);
            total = total.add(restante);
        }
        conferirSaldo(pedido, total);
        return saldos;
    }

    private void conferirGaveta(Long empresaId, BigDecimal dinheiro) {
        if (dinheiro.signum() > 0 && caixaService.saldoGaveta(empresaId).compareTo(dinheiro) < 0) {
            throw conflito("Saldo insuficiente na gaveta para estorno.");
        }
    }

    private Pagamento criarEstorno(Pedido pedido, Pagamento original, BigDecimal valor,
            String motivo, Long operador, Long turno, LocalDateTime agora, String chave) {
        Pagamento registro = new Pagamento();
        registro.setPedido(pedido);
        registro.setEmpresaId(pedido.getEmpresaId());
        registro.setForma(original.getForma());
        registro.setValor(valor.negate());
        registro.setTroco(ZERO);
        registro.setPagoEm(agora);
        registro.setUsuarioId(operador);
        registro.setTurnoCaixaId(turno);
        registro.setPagamentoOriginalId(original.getId());
        registro.setMotivoEstorno(motivo);
        if (chave != null) {
            registro.setChaveIdempotencia(chave);
            registro.setSequenciaOperacao(1);
        }
        return registro;
    }

    private boolean liberarMesa(Pedido pedido) {
        if (pedido.getMesaId() == null || pedidoRepository.existsByEmpresaIdAndMesaIdAndStatusIn(
                pedido.getEmpresaId(), pedido.getMesaId(), STATUS_ATIVOS)) return false;
        return mesaRepository.findById(pedido.getMesaId())
                .filter(m -> pedido.getEmpresaId().equals(m.getEmpresaId()))
                .map(m -> { m.setStatus("LIVRE"); mesaRepository.save(m); return true; })
                .orElse(false);
    }

    private Map<String, Object> resposta(Pedido pedido, List<Pagamento> registros,
            BigDecimal saldo, String motivo, boolean repeticao) {
        Map<String, BigDecimal> porForma = new LinkedHashMap<>();
        BigDecimal total = ZERO;
        for (Pagamento registro : registros) {
            BigDecimal valor = registro.getValor().negate();
            total = total.add(valor);
            porForma.merge(registro.getForma(), valor, BigDecimal::add);
        }
        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("pedidoId", pedido.getId());
        resultado.put("status", pedido.getStatus());
        resultado.put("totalOriginal", pedido.getTotal());
        resultado.put("valorEstornado", total);
        resultado.put("estornoDinheiro", porForma.getOrDefault("DINHEIRO", ZERO));
        resultado.put("saldoFinanceiro", saldo);
        resultado.put("motivo", motivo);
        resultado.put("estornadoEm", registros.isEmpty() ? null : registros.get(0).getPagoEm());
        resultado.put("porForma", porForma);
        resultado.put("quantidadeEstornos", registros.size());
        resultado.put("repeticaoIdempotente", repeticao);
        resultado.put("itensDevolvidosAoEstoque", List.of());
        resultado.put("quantidadeProdutosDevolvidos", 0);
        resultado.put("mensagem", repeticao ? "Estorno ja registrado." : "Estorno registrado com sucesso.");
        return resultado;
    }

    // =====================================================
    // VALIDACAO DO MOTIVO
    // =====================================================

    private String validarMotivo(String motivo) {

        if (motivo == null || motivo.isBlank()) {

            throw erro(
                    "Informe o motivo do estorno.");
        }

        String motivoFinal = motivo.trim();

        if (motivoFinal.length() > 500) {

            throw erro(
                    "O motivo deve possuir no maximo "
                    + "500 caracteres.");
        }

        return motivoFinal;
    }

    // =====================================================
    // HISTORICO DO PEDIDO
    // =====================================================

    private void registrarMotivo(
            Pedido pedido,
            String motivo,
            LocalDateTime data) {

        String observacao =
                pedido.getObservacao() == null
                        ? ""
                        : pedido.getObservacao();

        String registro =
                "[ESTORNADO EM: "
                + data
                + " | MOTIVO: "
                + motivo
                + "]";

        pedido.setObservacao(
                observacao.isBlank()
                        ? registro
                        : observacao + "\n" + registro);
    }

    // =====================================================
    // TRATAMENTO DE ERROS
    // =====================================================

    private ResponseStatusException erro(
            String mensagem) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                mensagem);
    }

    private ResponseStatusException conflito(
            String mensagem) {

        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                mensagem);
    }
}