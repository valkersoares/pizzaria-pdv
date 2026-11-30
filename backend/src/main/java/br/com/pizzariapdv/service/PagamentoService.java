package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;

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

    public PagamentoService(
            PagamentoRepository pagamentoRepository,
            PedidoRepository pedidoRepository,
            MesaRepository mesaRepository,
            CaixaService caixaService,
            EstoqueService estoqueService,
            BloqueioFinanceiroService bloqueioFinanceiroService) {

        this.pagamentoRepository = pagamentoRepository;
        this.pedidoRepository = pedidoRepository;
        this.mesaRepository = mesaRepository;
        this.caixaService = caixaService;
        this.estoqueService = estoqueService;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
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
                        valorRecebido))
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
                pagamentos);
    }

    // =====================================================
    // PROCESSAMENTO FINANCEIRO
    // =====================================================

    private Map<String, Object> processarPagamento(
            Long empresaId,
            Long pedidoId,
            List<DadosPagamento> pagamentos) {

        if (empresaId == null || empresaId <= 0
                || pedidoId == null || pedidoId <= 0) {
            throw erro("Empresa ou pedido invalido.");
        }

        if (pagamentos == null || pagamentos.isEmpty()) {
            throw erro("Informe pelo menos um pagamento.");
        }

        // Bloqueio compartilhado: empresa antes do pedido e dos produtos.
        bloqueioFinanceiroService.bloquear(empresaId);

        // Verifica o turno enquanto o bloqueio da empresa esta ativo.
        if (caixaService.turnoAberto(empresaId) == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Nenhum caixa aberto. Abra o caixa primeiro.");
        }

        Pedido pedido = pedidoRepository
                .buscarParaAtualizacao(pedidoId, empresaId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Pedido nao encontrado."));

        validarPedido(pedido);

        // Impede pagamentos duplicados.

        if (pagamentoRepository.existsByPedidoId(pedidoId)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Este pedido ja possui registros financeiros.");
        }

        BigDecimal totalPedido = moeda(pedido.getTotal());

        if (totalPedido.signum() <= 0) {

            throw erro(
                    "O total do pedido precisa ser maior que zero.");
        }

        List<PagamentoValidado> validados =
                new ArrayList<>();

        BigDecimal totalPago = ZERO;
        BigDecimal totalRecebido = ZERO;
        BigDecimal totalTroco = ZERO;

        // Valida todos os pagamentos.

        for (DadosPagamento dados : pagamentos) {

            PagamentoValidado pagamento =
                    validarPagamento(
                            dados,
                            totalPedido,
                            pagamentos.size() == 1);

            validados.add(pagamento);

            totalPago = totalPago.add(
                    pagamento.valor());

            totalRecebido = totalRecebido.add(
                    pagamento.recebido());

            totalTroco = totalTroco.add(
                    pagamento.troco());
        }

        // Exige quitacao integral.

        if (totalPago.compareTo(totalPedido) != 0) {

            throw erro(
                    "A soma dos pagamentos deve ser igual "
                    + "ao total do pedido. Total: "
                    + totalPedido
                    + " | Informado: "
                    + totalPago);
        }

        // =================================================
        // BAIXA TRANSACIONAL DE ESTOQUE
        // =================================================

        List<Map<String, Object>> movimentacoesEstoque =
                estoqueService.baixarEstoqueVenda(
                        empresaId,
                        pedidoId);

        // =================================================
        // REGISTRO DOS PAGAMENTOS
        // =================================================

        LocalDateTime agora = LocalDateTime.now();

        List<Pagamento> registros = new ArrayList<>();

        Map<String, BigDecimal> porForma =
                new LinkedHashMap<>();

        for (PagamentoValidado dados : validados) {

            Pagamento pagamento = new Pagamento();

            pagamento.setPedido(pedido);
            pagamento.setForma(dados.forma());
            pagamento.setValor(dados.valor());
            pagamento.setTroco(dados.troco());
            pagamento.setPagoEm(agora);

            registros.add(pagamento);

            porForma.merge(
                    dados.forma(),
                    dados.valor(),
                    BigDecimal::add);
        }

        pedido.getPagamentos().addAll(registros);

        // =================================================
        // FINALIZACAO FINANCEIRA
        // =================================================

        pedido.setStatus("FINALIZADO");
        pedido.setFinalizadoEm(agora);

        pedidoRepository.saveAndFlush(pedido);

        // Libera a mesa quando nao houver pedidos ativos.

        boolean mesaLiberada = liberarMesa(pedido);

        // =================================================
        // RESPOSTA PARA O FRONTEND
        // =================================================

        Map<String, Object> resultado =
                new LinkedHashMap<>();

        resultado.put("pedidoId", pedido.getId());
        resultado.put("total", totalPedido);
        resultado.put("totalPago", totalPago);
        resultado.put("valorRecebido", totalRecebido);
        resultado.put("troco", totalTroco);
        resultado.put("status", pedido.getStatus());
        resultado.put("mesaLiberada", mesaLiberada);
        resultado.put("finalizadoEm", agora);
        resultado.put("porForma", porForma);

        resultado.put(
                "quantidadePagamentos",
                registros.size());

        resultado.put(
                "forma",
                registros.size() == 1
                        ? registros.get(0).getForma()
                        : "COMBINADO");

        resultado.put(
                "movimentacoesEstoque",
                movimentacoesEstoque);

        resultado.put(
                "quantidadeProdutosMovimentados",
                movimentacoesEstoque.size());

        resultado.put(
                "mensagem",
                "Pagamento realizado com sucesso.");

        return resultado;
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