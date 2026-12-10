package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.model.MovimentacaoCaixa;
import br.com.pizzariapdv.security.EmpresaAtual;

import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.repository.MesaRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.Set;

@Service
public class PagamentoService {

    private static final Set<String> FORMAS = Set.of(
            "DINHEIRO",
            "PIX",
            "DEBITO",
            "CREDITO",
            "VOUCHER"
    );

    private static final List<String> STATUS_ATIVOS = List.of(
            "ABERTO",
            "EM_PREPARO",
            "PRONTO",
            "EM_ENTREGA"
    );

    private static final BigDecimal ZERO =
            BigDecimal.ZERO.setScale(2);

    private static final BigDecimal VALOR_MAXIMO =
            new BigDecimal("99999999.99");

    private final PagamentoRepository pagamentoRepository;
    private final PedidoRepository pedidoRepository;
    private final MesaRepository mesaRepository;
    private final CaixaService caixaService;
    private final EstoqueService estoqueService;
    private final BloqueioFinanceiroService bloqueioFinanceiroService;

    private final ReservaEstoqueService reservaEstoqueService;
    private final EmpresaAtual empresaAtual;

    @jakarta.annotation.Resource
    private ImpressaoAutomaticaService impressaoAutomaticaService;

    public PagamentoService(
            PagamentoRepository pagamentoRepository,
            PedidoRepository pedidoRepository,
            MesaRepository mesaRepository,
            CaixaService caixaService,
            EstoqueService estoqueService,
            BloqueioFinanceiroService bloqueioFinanceiroService,
            ReservaEstoqueService reservaEstoqueService,
            EmpresaAtual empresaAtual) {

        this.pagamentoRepository = pagamentoRepository;
        this.pedidoRepository = pedidoRepository;
        this.mesaRepository = mesaRepository;
        this.caixaService = caixaService;
        this.estoqueService = estoqueService;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
        this.reservaEstoqueService = reservaEstoqueService;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // DADOS DO PAGAMENTO
    // =====================================================

    public record DadosPagamento(
            String forma,
            BigDecimal valor,
            BigDecimal valorRecebido) {
    }

    private record PagamentoValidado(
            String forma,
            BigDecimal valor,
            BigDecimal recebido,
            BigDecimal troco) {
    }

    // =====================================================
    // PAGAMENTO UNICO
    // =====================================================

    @Transactional
    public Map<String, Object> registrarPagamento(
            Long empresaId,
            Long pedidoId,
            String forma,
            BigDecimal valor,
            BigDecimal valorRecebido) {

        return processarPagamento(
                empresaId,
                pedidoId,
                List.of(new DadosPagamento(
                        forma,
                        valor,
                        valorRecebido)), false, null
        );
    }

    // =====================================================
    // PAGAMENTO COMBINADO
    // =====================================================

    @Transactional
    public Map<String, Object> registrarPagamentoCombinado(
            Long empresaId,
            Long pedidoId,
            List<DadosPagamento> pagamentos) {

        return processarPagamento(
                empresaId,
                pedidoId,
                pagamentos, false, null);
    }

    // =====================================================
    // PROCESSAMENTO FINANCEIRO
    // =====================================================

    @Transactional
    public Map<String, Object> registrarPagamentoParcial(
            Long empresaId, Long pedidoId,
            List<DadosPagamento> pagamentos, String chaveIdempotencia) {
        return processarPagamento(empresaId, pedidoId, pagamentos,
                true, chaveObrigatoria(chaveIdempotencia));
    }

    @Transactional
    public Map<String, Object> registrarPagamentoCombinado(
            Long empresaId, Long pedidoId,
            List<DadosPagamento> pagamentos, String chaveIdempotencia) {
        return processarPagamento(empresaId, pedidoId, pagamentos,
                false, chaveObrigatoria(chaveIdempotencia));
    }

    private String chaveObrigatoria(String chave) {
        if (chave == null || chave.isBlank() || chave.trim().length() > 100) {
            throw erro("Informe uma chave de idempotencia valida.");
        }
        return chave.trim();
    }

    private Map<String, Object> processarPagamento(
            Long empresaId, Long pedidoId, List<DadosPagamento> pagamentos,
            boolean permiteParcial, String chave) {
        if (empresaId == null || empresaId <= 0 || pedidoId == null || pedidoId <= 0) {
            throw erro("Empresa ou pedido invalido.");
        }
        Long usuarioId = empresaAtual.usuarioId();
        if (!empresaId.equals(empresaAtual.id()) || usuarioId == null || usuarioId <= 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Operador invalido.");
        }
        if (pagamentos == null || pagamentos.isEmpty()) {
            throw erro("Informe pelo menos um pagamento.");
        }
        bloqueioFinanceiroService.bloquear(empresaId);
        Pedido pedido = pedidoRepository.buscarParaAtualizacao(pedidoId, empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Pedido nao encontrado."));

        // Repeticoes com chave sao verificadas antes do status e do caixa.
        // A resposta informa o estado atual, sem repetir efeitos financeiros.
        if (chave != null) {
            List<Pagamento> anteriores = pagamentoRepository.buscarPorChaveIdempotencia(
                    empresaId, pedidoId, chave);
            if (!anteriores.isEmpty()) {
                if (anteriores.size() != pagamentos.size()) {
                    throw conflito("Chave ja utilizada com outros dados.");
                }
                for (int i = 0; i < anteriores.size(); i++) {
                    Pagamento anterior = anteriores.get(i);
                    DadosPagamento entrada = pagamentos.get(i);
                    if (entrada == null || entrada.valor() == null) {
                        throw erro("Informe explicitamente o valor de cada pagamento com chave.");
                    }
                    PagamentoValidado validado = validarPagamento(entrada, ZERO, false);
                    if (!usuarioId.equals(anterior.getUsuarioId())
                            || !Integer.valueOf(i + 1).equals(anterior.getSequenciaOperacao())
                            || !validado.forma().equals(anterior.getForma())
                            || validado.valor().compareTo(anterior.getValor()) != 0
                            || validado.troco().compareTo(anterior.getTroco()) != 0) {
                        throw conflito("Chave ja utilizada com outros dados.");
                    }
                }
                return resposta(pedido, anteriores, List.of(), false, true);
            }
        }
        validarPedido(pedido);
        MovimentacaoCaixa turno = caixaService.turnoAberto(empresaId);
        if (turno == null) {
            throw conflito("Nenhum caixa aberto. Abra o caixa primeiro.");
        }
        BigDecimal totalPedido = moeda(pedido.getTotal());
        BigDecimal saldoPago = moeda(pagamentoRepository.somarSaldoDoPedido(pedidoId, empresaId));
        if (totalPedido.signum() <= 0 || saldoPago.signum() < 0
                || saldoPago.compareTo(totalPedido) >= 0) {
            throw conflito("Saldo financeiro invalido para recebimento.");
        }
        // O fluxo legado sem chave continua restrito a uma quitacao unica.
        if (chave == null && pagamentoRepository.existsByPedidoId(pedidoId)) {
            throw conflito("Pedido com registros financeiros exige recebimento com chave.");
        }
        BigDecimal pendente = totalPedido.subtract(saldoPago);
        List<PagamentoValidado> validados = new ArrayList<>();
        BigDecimal totalOperacao = ZERO;
        for (DadosPagamento dados : pagamentos) {
            if (chave != null && (dados == null || dados.valor() == null)) {
                throw erro("Informe explicitamente o valor de cada pagamento com chave.");
            }
            PagamentoValidado validado = validarPagamento(dados, pendente,
                    pagamentos.size() == 1 && chave == null);
            validados.add(validado);
            totalOperacao = totalOperacao.add(validado.valor());
        }
        if (totalOperacao.compareTo(pendente) > 0) {
            throw erro("Pagamento superior ao saldo pendente: " + pendente);
        }
        boolean quitado = totalOperacao.compareTo(pendente) == 0;
        if (!permiteParcial && !quitado) {
            throw erro("A soma dos pagamentos deve ser igual ao saldo pendente: " + pendente);
        }
        if ("DELIVERY".equals(pedido.getTipo())
                && (pedido.getClienteNome() == null || pedido.getClienteNome().isBlank()
                    || pedido.getClienteTelefone() == null
                    || pedido.getClienteTelefone().replaceAll("[^0-9]", "").length() < 8
                    || pedido.getEnderecoEntrega() == null || pedido.getEnderecoEntrega().isBlank())) {
            throw erro("Informe o cliente, telefone e endereco antes de receber o delivery.");
        }
        reservaEstoqueService.validarReservasParaBaixa(empresaId, pedidoId);
        List<Map<String, Object>> movimentacoes = quitado
                ? estoqueService.baixarEstoqueVenda(empresaId, pedidoId) : List.of();
        LocalDateTime agora = LocalDateTime.now();
        List<Pagamento> registros = new ArrayList<>();
        int sequencia = 0;
        for (PagamentoValidado dados : validados) {
            Pagamento pagamento = new Pagamento();
            pagamento.setPedido(pedido);
            pagamento.setUsuarioId(usuarioId);
            pagamento.setTurnoCaixaId(turno.getId());
            if (chave != null) {
                pagamento.setChaveIdempotencia(chave);
                pagamento.setSequenciaOperacao(++sequencia);
            }
            pagamento.setForma(dados.forma());
            pagamento.setValor(dados.valor());
            pagamento.setTroco(dados.troco());
            pagamento.setPagoEm(agora);
            registros.add(pagamento);
        }
        // Persistir explicitamente e utilizar as instancias gerenciadas retornadas.
        // Assim os identificadores existem antes de registrar o comprovante.
        registros = pagamentoRepository.saveAllAndFlush(registros);
        pedido.getPagamentos().addAll(registros);
        if (quitado) {
            pedido.setStatus("FINALIZADO");
            pedido.setFinalizadoEm(agora);
            if ("DELIVERY".equals(pedido.getTipo())) {
                pedido.setAguardandoEnvioDesde(agora);
            }
        }
        pedidoRepository.saveAndFlush(pedido);
        BigDecimal saldoConfirmado = moeda(pagamentoRepository.somarSaldoDoPedido(pedidoId, empresaId));
        if (saldoConfirmado.compareTo(saldoPago.add(totalOperacao)) != 0) {
            throw conflito("Divergencia no saldo financeiro apos recebimento.");
        }
        boolean mesaLiberada = false;
        if (quitado) {
            reservaEstoqueService.liberarReservas(empresaId, pedidoId);
            mesaLiberada = liberarMesa(pedido);
        }
        registrarComprovante(pedido, registros, totalOperacao,
                saldoConfirmado, quitado, agora, usuarioId);
        return resposta(pedido, registros, movimentacoes, mesaLiberada, false);
    }

    // Comprovante da operacao financeira, registrado na mesma transacao.
    private void registrarComprovante(Pedido pedido, List<Pagamento> registros,
            BigDecimal totalOperacao, BigDecimal saldoConfirmado,
            boolean quitado, LocalDateTime agora, Long usuarioId) {

        StringBuilder texto = new StringBuilder();
        texto.append(quitado ? "COMPROVANTE DE PAGAMENTO\n" : "COMPROVANTE DE PAGAMENTO PARCIAL\n");
        texto.append("DOCUMENTO NAO FISCAL\n");
        texto.append("================================\n");
        texto.append("Pedido N. ").append(pedido.getId()).append('\n');
        texto.append("Empresa: ").append(pedido.getEmpresaId()).append('\n');
        texto.append("Tipo: ").append(pedido.getTipo()).append('\n');
        texto.append("Data: ").append(agora.format(java.time.format.DateTimeFormatter
                .ofPattern("dd/MM/yyyy HH:mm:ss"))).append('\n');
        texto.append("Operador: ").append(usuarioId).append('\n');
        if (pedido.getMesaId() != null) {
            mesaRepository.findById(pedido.getMesaId())
                    .filter(m -> pedido.getEmpresaId().equals(m.getEmpresaId()))
                    .ifPresent(m -> texto.append("Mesa: ").append(m.getNumero()).append('\n'));
        }
        if (pedido.getClienteNome() != null && !pedido.getClienteNome().isBlank()) {
            texto.append("Cliente: ").append(pedido.getClienteNome()).append('\n');
        }
        texto.append("--------------------------------\n");
        BigDecimal troco = ZERO;
        for (Pagamento registro : registros) {
            texto.append(registro.getForma()).append(": ")
                    .append(formatarComprovante(registro.getValor())).append('\n');
            troco = troco.add(registro.getTroco());
        }
        texto.append("--------------------------------\n");
        texto.append("Total pedido: ").append(formatarComprovante(pedido.getTotal())).append('\n');
        texto.append("Recebido nesta operacao: ").append(formatarComprovante(totalOperacao.add(troco))).append('\n');
        texto.append("Troco: ").append(formatarComprovante(troco)).append('\n');
        texto.append("Pagamento liquido: ").append(formatarComprovante(totalOperacao)).append('\n');
        texto.append("Total pago liquido: ").append(formatarComprovante(saldoConfirmado)).append('\n');
        texto.append("Saldo pendente: ").append(formatarComprovante(pedido.getTotal().subtract(saldoConfirmado))).append('\n');
        texto.append(quitado ? "PEDIDO QUITADO\n" : "PAGAMENTO PARCIAL - SALDO EM ABERTO\n");
        texto.append("================================\n");
        Long primeiroPagamentoId = registros.get(0).getId();
        if (primeiroPagamentoId == null) {
            throw new IllegalStateException("Pagamento sem identificador apos persistencia.");
        }
        impressaoAutomaticaService.registrarDocumento(pedido,
                quitado ? "COMPROVANTE_PAGAMENTO" : "COMPROVANTE_PARCIAL",
                "CAIXA", "PEDIDO:" + pedido.getId() + ":PAGAMENTO:" + primeiroPagamentoId,
                texto.toString(), 2);
    }

    private String formatarComprovante(BigDecimal valor) {
        return "R$ " + valor.setScale(2, RoundingMode.HALF_UP).toPlainString().replace('.', ',');
    }

    private Map<String, Object> resposta(Pedido pedido, List<Pagamento> registros,
            List<Map<String, Object>> movimentacoes, boolean mesaLiberada, boolean repeticao) {
        BigDecimal total = moeda(pedido.getTotal());
        BigDecimal saldoPago = moeda(pagamentoRepository.somarSaldoDoPedido(
                pedido.getId(), pedido.getEmpresaId()));
        BigDecimal valorOperacao = ZERO;
        BigDecimal troco = ZERO;
        Map<String, BigDecimal> porForma = new LinkedHashMap<>();
        for (Pagamento registro : registros) {
            valorOperacao = valorOperacao.add(registro.getValor());
            troco = troco.add(registro.getTroco());
            porForma.merge(registro.getForma(), registro.getValor(), BigDecimal::add);
        }
        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("pedidoId", pedido.getId());
        resultado.put("total", total);
        resultado.put("totalPago", saldoPago);
        resultado.put("valorOperacao", valorOperacao);
        resultado.put("saldoPendente", total.subtract(saldoPago));
        resultado.put("valorRecebido", valorOperacao.add(troco));
        resultado.put("troco", troco);
        resultado.put("status", pedido.getStatus());
        resultado.put("mesaLiberada", mesaLiberada);
        resultado.put("finalizadoEm", pedido.getFinalizadoEm());
        resultado.put("porForma", porForma);
        resultado.put("quantidadePagamentos", registros.size());
        resultado.put("forma", registros.size() == 1 ? registros.get(0).getForma() : "COMBINADO");
        resultado.put("movimentacoesEstoque", movimentacoes);
        resultado.put("quantidadeProdutosMovimentados", movimentacoes.size());
        resultado.put("repeticaoIdempotente", repeticao);
        resultado.put("mensagem", repeticao ? "Recebimento ja registrado."
                : "FINALIZADO".equals(pedido.getStatus()) ? "Pagamento realizado com sucesso."
                : "Pagamento parcial registrado com sucesso.");
        return resultado;
    }

    private ResponseStatusException conflito(String mensagem) {
        return new ResponseStatusException(HttpStatus.CONFLICT, mensagem);
    }

    // =====================================================
    // VALIDACAO DO PEDIDO
    // =====================================================

    private void validarPedido(Pedido pedido) {

        if ("FINALIZADO".equals(pedido.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Este pedido ja foi finalizado.");
        }

        if ("CANCELADO".equals(pedido.getStatus())) {

            throw erro("Este pedido esta cancelado.");
        }

        if (!STATUS_ATIVOS.contains(pedido.getStatus())) {

            throw erro(
                    "O pedido nao esta disponivel para pagamento.");
        }

        if (pedido.getItens() == null
                || pedido.getItens().isEmpty()) {

            throw erro("O pedido nao possui itens.");
        }
    }

    // =====================================================
    // VALIDACAO DOS VALORES
    // =====================================================

    private PagamentoValidado validarPagamento(
            DadosPagamento dados,
            BigDecimal totalPedido,
            boolean pagamentoUnico) {

        if (dados == null) {

            throw erro("Pagamento invalido.");
        }

        String forma = dados.forma() == null
                ? ""
                : dados.forma()
                        .trim()
                        .toUpperCase(Locale.ROOT);

        if (!FORMAS.contains(forma)) {

            throw erro(
                    "Forma de pagamento invalida: " + forma);
        }

        BigDecimal valor = dados.valor();

        if (valor == null && pagamentoUnico) {
            valor = totalPedido;
        }

        if (valor == null) {

            throw erro("Informe o valor do pagamento.");
        }

        valor = moeda(valor);

        if (valor.signum() <= 0) {

            throw erro(
                    "O valor do pagamento deve ser positivo.");
        }

        BigDecimal recebido = dados.valorRecebido() == null
                ? valor
                : moeda(dados.valorRecebido());

        if (recebido.compareTo(valor) < 0) {

            throw erro(
                    "O valor recebido e inferior ao pagamento.");
        }

        BigDecimal troco = ZERO;

        if ("DINHEIRO".equals(forma)) {

            troco = recebido.subtract(valor);

        } else if (recebido.compareTo(valor) != 0) {

            throw erro(
                    "Somente pagamentos em dinheiro "
                    + "permitem troco.");
        }

        return new PagamentoValidado(
                forma,
                valor,
                recebido,
                troco);
    }

    // =====================================================
    // LIBERACAO DA MESA
    // =====================================================

    private boolean liberarMesa(Pedido pedido) {

        if (pedido.getMesaId() == null) {
            return false;
        }

        boolean possuiPedidosAtivos =
                pedidoRepository
                        .existsByEmpresaIdAndMesaIdAndStatusIn(
                                pedido.getEmpresaId(),
                                pedido.getMesaId(),
                                STATUS_ATIVOS);

        if (possuiPedidosAtivos) {
            return false;
        }

        return mesaRepository.findById(pedido.getMesaId())
                .filter(mesa ->
                        pedido.getEmpresaId().equals(
                                mesa.getEmpresaId()))
                .map(mesa -> {

                    mesa.setStatus("LIVRE");

                    mesaRepository.save(mesa);

                    return true;
                })
                .orElse(false);
    }

    // =====================================================
    // CONSULTAS FINANCEIRAS
    // =====================================================

    @Transactional(readOnly = true)
    public List<Pagamento> listar(
            Long empresaId,
            Long pedidoId) {

        if (pedidoId != null) {

            return pagamentoRepository
                    .buscarPorPedidoEEmpresa(
                            pedidoId,
                            empresaId);
        }

        return pagamentoRepository
                .buscarPorEmpresa(empresaId);
    }

    // =====================================================
    // UTILITARIOS
    // =====================================================

    private BigDecimal moeda(BigDecimal valor) {

        if (valor == null) {
            return ZERO;
        }

        if (valor.abs().compareTo(VALOR_MAXIMO) > 0) {

            throw erro("Valor monetario acima do limite.");
        }

        try {

            return valor.setScale(
                    2,
                    RoundingMode.UNNECESSARY);

        } catch (ArithmeticException e) {

            throw erro(
                    "O valor deve possuir no maximo "
                    + "duas casas decimais.");
        }
    }

    private ResponseStatusException erro(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                mensagem);
    }
}