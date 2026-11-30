package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;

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

    public EstornoService(
            PedidoRepository pedidoRepository,
            PagamentoRepository pagamentoRepository,
            EstoqueService estoqueService,
            CaixaService caixaService,
            BloqueioFinanceiroService bloqueioFinanceiroService) {

        this.pedidoRepository = pedidoRepository;

        this.pagamentoRepository = pagamentoRepository;

        this.estoqueService = estoqueService;

        this.caixaService = caixaService;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
    }

    // =====================================================
    // ESTORNO FINANCEIRO COMPLETO
    // =====================================================

    @Transactional
    public Map<String, Object> estornarPedido(
            Long empresaId,
            Long pedidoId,
            String motivo) {

        if (empresaId == null || empresaId <= 0
                || pedidoId == null || pedidoId <= 0) {

            throw erro("Empresa ou pedido invalido.");
        }

        String motivoFinal = validarMotivo(motivo);

        // Bloqueia a empresa antes de qualquer bloqueio de pedido.
        bloqueioFinanceiroService.bloquear(empresaId);

        // Verifica a existencia de caixa aberto.

        if (caixaService.turnoAberto(empresaId) == null) {

            throw conflito(
                    "Abra o caixa antes de realizar o estorno.");
        }

        // Bloqueia o pedido durante toda a transacao.

        Pedido pedido = pedidoRepository
                .buscarParaAtualizacao(
                        pedidoId,
                        empresaId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Pedido nao encontrado."));

        validarPedido(pedido);

        // Recupera os pagamentos originais.

        List<Pagamento> recebimentos =
                pagamentoRepository
                        .buscarRecebimentosDoPedido(
                                pedidoId,
                                empresaId);

        if (recebimentos.isEmpty()) {

            throw conflito(
                    "O pedido nao possui recebimentos "
                    + "validos para estorno.");
        }

        // Impede estornos duplicados.

        List<Pagamento> estornosExistentes =
                pagamentoRepository
                        .buscarEstornosDoPedido(
                                pedidoId,
                                empresaId);

        if (!estornosExistentes.isEmpty()) {

            throw conflito(
                    "Este pedido ja possui registros de estorno.");
        }

        // =================================================
        // VALIDACAO FINANCEIRA
        // =================================================

        BigDecimal totalRecebido = ZERO;
        BigDecimal estornoDinheiro = ZERO;

        for (Pagamento original : recebimentos) {

            if (original.getValor() == null
                    || original.getValor().signum() <= 0) {

                throw conflito(
                        "Pagamento original inconsistente.");
            }

            if (original.getForma() == null
                    || !FORMAS_VALIDAS.contains(
                            original.getForma())) {

                throw conflito(
                        "Forma de pagamento original invalida.");
            }

            totalRecebido = totalRecebido.add(
                    original.getValor());

            if ("DINHEIRO".equals(original.getForma())) {
                estornoDinheiro = estornoDinheiro.add(original.getValor());
            }
        }

        BigDecimal saldoFinanceiro =
                pagamentoRepository.somarSaldoDoPedido(
                        pedidoId,
                        empresaId);

        if (saldoFinanceiro == null
                || saldoFinanceiro.compareTo(
                        totalRecebido) != 0) {

            throw conflito(
                    "Saldo financeiro inconsistente. "
                    + "Verifique o historico do pedido.");
        }

        // Confere a gaveta sob o mesmo bloqueio financeiro.
        if (estornoDinheiro.signum() > 0) {
            BigDecimal saldoGaveta = caixaService.saldoGaveta(empresaId);
            if (saldoGaveta.compareTo(estornoDinheiro) < 0) {
                throw conflito("Saldo insuficiente na gaveta para estorno. "
                        + "Disponivel: R$ " + saldoGaveta
                        + " | Necessario: R$ " + estornoDinheiro);
            }
        }

        // =================================================
        // DEVOLUCAO TRANSACIONAL DE ESTOQUE
        // =================================================

        List<Map<String, Object>> itensDevolvidos =
                estoqueService.devolverEstoqueVenda(
                        empresaId,
                        pedidoId,
                        motivoFinal);

        // =================================================
        // REGISTRO DOS ESTORNOS FINANCEIROS
        // =================================================

        LocalDateTime agora = LocalDateTime.now();

        List<Pagamento> registrosEstorno =
                new ArrayList<>();

        Map<String, BigDecimal> porForma =
                new LinkedHashMap<>();

        BigDecimal totalEstornado = ZERO;

        for (Pagamento original : recebimentos) {

            BigDecimal valorOriginal =
                    original.getValor();

            BigDecimal valorNegativo =
                    valorOriginal.negate();

            Pagamento estorno = new Pagamento();

            estorno.setPedido(pedido);

            estorno.setForma(original.getForma());

            estorno.setValor(valorNegativo);

            estorno.setTroco(ZERO);

            estorno.setPagoEm(agora);

            registrosEstorno.add(estorno);

            totalEstornado = totalEstornado.add(
                    valorOriginal);

            porForma.merge(
                    original.getForma(),
                    valorOriginal,
                    BigDecimal::add);
        }

        // Preserva os pagamentos originais.

        pedido.getPagamentos().addAll(
                registrosEstorno);

        // =================================================
        // CANCELAMENTO FINANCEIRO DO PEDIDO
        // =================================================

        pedido.setStatus("CANCELADO");

        registrarMotivo(
                pedido,
                motivoFinal,
                agora);

        // A data original de finalizacao e preservada.

        pedidoRepository.saveAndFlush(pedido);

        // =================================================
        // CONFERENCIA DO SALDO FINAL
        // =================================================

        BigDecimal saldoFinal =
                pagamentoRepository.somarSaldoDoPedido(
                        pedidoId,
                        empresaId);

        if (saldoFinal == null
                || saldoFinal.compareTo(ZERO) != 0) {

            throw conflito(
                    "Nao foi possivel zerar o saldo "
                    + "financeiro do pedido.");
        }

        // =================================================
        // RESPOSTA PARA O FRONTEND
        // =================================================

        Map<String, Object> resultado =
                new LinkedHashMap<>();

        resultado.put("pedidoId", pedido.getId());

        resultado.put("status", pedido.getStatus());

        resultado.put("totalOriginal", pedido.getTotal());

        resultado.put("valorEstornado", totalEstornado);
        resultado.put("estornoDinheiro", estornoDinheiro);

        resultado.put("saldoFinanceiro", saldoFinal);

        resultado.put("motivo", motivoFinal);

        resultado.put("estornadoEm", agora);

        resultado.put("porForma", porForma);

        resultado.put(
                "quantidadeEstornos",
                registrosEstorno.size());

        resultado.put(
                "itensDevolvidosAoEstoque",
                itensDevolvidos);

        resultado.put(
                "quantidadeProdutosDevolvidos",
                itensDevolvidos.size());

        resultado.put(
                "mensagem",
                "Estorno registrado com sucesso.");

        return resultado;
    }

    // =====================================================
    // VALIDACAO DO PEDIDO
    // =====================================================

    private void validarPedido(Pedido pedido) {

        if ("CANCELADO".equals(pedido.getStatus())) {

            throw conflito(
                    "Este pedido ja esta cancelado.");
        }

        if (!"FINALIZADO".equals(pedido.getStatus())) {

            throw conflito(
                    "Somente pedidos finalizados "
                    + "podem ser estornados.");
        }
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