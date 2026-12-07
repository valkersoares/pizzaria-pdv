package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.ItemPedido;

import br.com.pizzariapdv.model.Pedido;

import br.com.pizzariapdv.model.Produto;

import br.com.pizzariapdv.model.MovimentacaoEstoque;

import br.com.pizzariapdv.repository.ProdutoRepository;

import br.com.pizzariapdv.repository.PedidoRepository;

import br.com.pizzariapdv.repository.MovimentacaoEstoqueRepository;

import org.springframework.stereotype.Service;

import org.springframework.transaction.annotation.Transactional;

import org.springframework.transaction.annotation.Propagation;

import org.springframework.web.server.ResponseStatusException;

import org.springframework.http.HttpStatus;

import java.math.BigDecimal;

import java.math.RoundingMode;

import java.time.LocalDateTime;

import java.util.ArrayList;

import java.util.LinkedHashMap;

import java.util.List;

import java.util.Map;

import java.util.TreeMap;

@Service

public class EstoqueService {

    private static final BigDecimal ZERO =

            BigDecimal.ZERO.setScale(3);

    private static final BigDecimal ESTOQUE_MAXIMO =

            new BigDecimal("9999999.999");

    private static final String VENDA = "VENDA";

    private static final String ESTORNO = "ESTORNO";

    private final BloqueioFinanceiroService bloqueioFinanceiroService;
    private final ReservaEstoqueService reservaEstoqueService;

    private final ProdutoRepository produtoRepository;

    private final PedidoRepository pedidoRepository;

    private final MovimentacaoEstoqueRepository

            movimentacaoEstoqueRepository;

    public EstoqueService(

            ProdutoRepository produtoRepository,

            PedidoRepository pedidoRepository,

            MovimentacaoEstoqueRepository

                    movimentacaoEstoqueRepository,
            BloqueioFinanceiroService bloqueioFinanceiroService,
            ReservaEstoqueService reservaEstoqueService) {

        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
        this.reservaEstoqueService = reservaEstoqueService;
        this.produtoRepository = produtoRepository;

        this.pedidoRepository = pedidoRepository;

        this.movimentacaoEstoqueRepository =

                movimentacaoEstoqueRepository;

    }

    // Movimentacoes manuais: ajuste informa o saldo final desejado.
    @Transactional
    public Map<String, Object> movimentarManual(Long empresaId, Long produtoId,
            String tipo, BigDecimal quantidade, String motivo) {
        if (empresaId == null || empresaId <= 0 || produtoId == null || produtoId <= 0) {
            throw erro("Empresa ou produto invalido.");
        }
        if (!"ENTRADA".equals(tipo) && !"SAIDA".equals(tipo) && !"AJUSTE".equals(tipo)) {
            throw erro("Tipo de movimentacao invalido.");
        }
        if (quantidade == null || quantidade.signum() < 0
                || (!"AJUSTE".equals(tipo) && quantidade.signum() == 0)) {
            throw erro("Quantidade invalida.");
        }
        if (motivo == null || motivo.isBlank() || motivo.trim().length() > 500) {
            throw erro("Informe um motivo de ate 500 caracteres.");
        }
        BigDecimal valor = normalizar(quantidade);
        bloqueioFinanceiroService.bloquear(empresaId);
        Produto produto = produtoRepository.buscarParaAtualizacao(produtoId, empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Produto nao encontrado."));
        if (!Boolean.TRUE.equals(produto.getControlaEstoque())) {
            throw conflito("O produto nao possui controle de estoque ativo.");
        }
        BigDecimal antes = normalizar(produto.getEstoque());
        BigDecimal depois = normalizar(switch (tipo) {
            case "ENTRADA" -> antes.add(valor);
            case "SAIDA" -> antes.subtract(valor);
            default -> valor;
        });
        if (depois.signum() < 0) {
            throw conflito("A movimentacao resultaria em estoque negativo.");
        }
        reservaEstoqueService.validarSaldoFisico(empresaId, produtoId, depois);

        BigDecimal diferenca = normalizar(depois.subtract(antes).abs());
        if (diferenca.signum() == 0) {
            throw erro("O saldo informado ja corresponde ao estoque atual.");
        }
        produto.setEstoque(depois);
        produtoRepository.save(produto);
        registrarMovimentacao(empresaId, null, produtoId, tipo, diferenca,
                antes, depois, motivo.trim(), LocalDateTime.now());
        return resumirMovimentacao(produto, tipo, diferenca, antes, depois);
    }

    @Transactional(readOnly = true)
    public List<Produto> listarEstoqueBaixo(Long empresaId) {
        return produtoRepository.findByEmpresaId(empresaId).stream()
                .filter(p -> Boolean.TRUE.equals(p.getAtivo()))
                .filter(p -> Boolean.TRUE.equals(p.getControlaEstoque()))
                .filter(p -> normalizar(p.getEstoque()).compareTo(
                        normalizar(p.getEstoqueMinimo())) <= 0)
                .toList();
    }

    // =====================================================

    // BAIXA DE ESTOQUE POR VENDA

    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)

    public List<Map<String, Object>> baixarEstoqueVenda(

            Long empresaId,

            Long pedidoId) {

        bloqueioFinanceiroService.bloquear(empresaId);

        Pedido pedido = buscarPedido(

                empresaId,

                pedidoId);

        if ("CANCELADO".equals(pedido.getStatus())

                || "FINALIZADO".equals(pedido.getStatus())) {

            throw conflito(

                    "O pedido nao permite baixa de estoque.");

        }

        boolean possuiBaixa =

                movimentacaoEstoqueRepository

                        .existsByEmpresaIdAndPedidoIdAndTipo(

                                empresaId,

                                pedidoId,

                                VENDA);

        if (possuiBaixa) {

            throw conflito(

                    "Este pedido ja possui baixa de estoque.");

        }

        reservaEstoqueService.validarReservasParaBaixa(empresaId, pedidoId);

        Map<Long, BigDecimal> quantidades =

                agruparItens(pedido);

        Map<Long, Produto> produtos =

                bloquearProdutos(

                        empresaId,

                        quantidades);

        // A liberacao ocorre no servico de pagamento, apos FINALIZADO,
        // dentro da mesma transacao.
        // Valida todos os produtos antes de movimentar.

        for (Map.Entry<Long, BigDecimal> entrada

                : quantidades.entrySet()) {

            Produto produto =

                    produtos.get(entrada.getKey());

            if (!Boolean.TRUE.equals(

                    produto.getControlaEstoque())) {

                continue;

            }

            BigDecimal quantidade =

                    entrada.getValue();

            BigDecimal disponivel =

                    normalizar(produto.getEstoque());

            if (disponivel.compareTo(quantidade) < 0) {

                throw conflito(

                        "Estoque insuficiente para "

                        + produto.getNome()

                        + ". Disponivel: "

                        + disponivel

                        + " | Necessario: "

                        + quantidade);

            }

        }

        List<Map<String, Object>> resultado =

                new ArrayList<>();

        LocalDateTime agora = LocalDateTime.now();

        // Efetua as baixas.

        for (Map.Entry<Long, BigDecimal> entrada

                : quantidades.entrySet()) {

            Produto produto =

                    produtos.get(entrada.getKey());

            if (!Boolean.TRUE.equals(

                    produto.getControlaEstoque())) {

                continue;

            }

            BigDecimal quantidade =

                    entrada.getValue();

            BigDecimal saldoAntes =

                    normalizar(produto.getEstoque());

            BigDecimal saldoDepois =

                    normalizar(

                            saldoAntes.subtract(quantidade));

            produto.setEstoque(saldoDepois);

            produtoRepository.save(produto);

            registrarMovimentacao(

                    empresaId,

                    pedidoId,

                    produto.getId(),

                    VENDA,

                    quantidade,

                    saldoAntes,

                    saldoDepois,

                    "Baixa referente ao pedido #" + pedidoId,

                    agora);

            resultado.add(

                    resumirMovimentacao(

                            produto,

                            VENDA,

                            quantidade,

                            saldoAntes,

                            saldoDepois));

        }

        return resultado;

    }

    // =====================================================

    // DEVOLUCAO DE ESTOQUE POR ESTORNO

    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)

    public List<Map<String, Object>> devolverEstoqueVenda(

            Long empresaId,

            Long pedidoId,

            String motivo) {

        bloqueioFinanceiroService.bloquear(empresaId);

        Pedido pedido = buscarPedido(

                empresaId,

                pedidoId);

        if (!"FINALIZADO".equals(pedido.getStatus())) {

            throw conflito(

                    "Somente pedidos finalizados "

                    + "permitem estorno de estoque.");

        }

        List<MovimentacaoEstoque> historico =

                movimentacaoEstoqueRepository

                        .findByEmpresaIdAndPedidoIdOrderByCriadoEmAscIdAsc(

                                empresaId,

                                pedidoId);

        Map<Long, BigDecimal> quantidades =

                new TreeMap<>();

        // Utiliza somente as baixas efetivamente registradas.

        for (MovimentacaoEstoque movimento : historico) {

            if (ESTORNO.equals(movimento.getTipo())) {

                throw conflito(

                        "Este pedido ja possui estorno "

                        + "de estoque. Verifique o historico.");

            }

            if (!VENDA.equals(movimento.getTipo())) {

                continue;

            }

            if (movimento.getProdutoId() == null

                    || movimento.getQuantidade() == null

                    || movimento.getSaldoAntes() == null

                    || movimento.getSaldoDepois() == null) {

                throw conflito(

                        "Movimentacao de estoque incompleta.");

            }

            BigDecimal quantidade =

                    normalizar(

                            movimento.getQuantidade().abs());

            BigDecimal baixaReal =

                    normalizar(

                            movimento.getSaldoAntes()

                                    .subtract(

                                            movimento.getSaldoDepois()));

            if (quantidade.signum() <= 0

                    || baixaReal.compareTo(quantidade) != 0) {

                throw conflito(

                        "Historico de baixa inconsistente. "

                        + "Verifique a movimentacao #"

                        + movimento.getId());

            }

            quantidades.merge(

                    movimento.getProdutoId(),

                    quantidade,

                    BigDecimal::add);

        }

        // Pedidos sem baixa registrada nao geram devolucao.

        if (quantidades.isEmpty()) {

            return new ArrayList<>();

        }

        Map<Long, Produto> produtos =

                bloquearProdutos(

                        empresaId,

                        quantidades);

        List<Map<String, Object>> resultado =

                new ArrayList<>();

        LocalDateTime agora = LocalDateTime.now();

        String motivoFinal =

                motivo == null || motivo.isBlank()

                        ? "Estorno do pedido #" + pedidoId

                        : motivo.trim();

        // Devolve as quantidades comprovadas pelo historico.

        for (Map.Entry<Long, BigDecimal> entrada

                : quantidades.entrySet()) {

            Produto produto =

                    produtos.get(entrada.getKey());

            BigDecimal quantidade =

                    normalizar(entrada.getValue());

            BigDecimal saldoAntes =

                    normalizar(produto.getEstoque());

            BigDecimal saldoDepois =

                    normalizar(

                            saldoAntes.add(quantidade));

            produto.setEstoque(saldoDepois);

            produtoRepository.save(produto);

            registrarMovimentacao(

                    empresaId,

                    pedidoId,

                    produto.getId(),

                    ESTORNO,

                    quantidade,

                    saldoAntes,

                    saldoDepois,

                    motivoFinal,

                    agora);

            resultado.add(

                    resumirMovimentacao(

                            produto,

                            ESTORNO,

                            quantidade,

                            saldoAntes,

                            saldoDepois));

        }

        return resultado;

    }

    // =====================================================

    // AGRUPAMENTO DOS ITENS DO PEDIDO

    // =====================================================

    private Map<Long, BigDecimal> agruparItens(

            Pedido pedido) {

        Map<Long, BigDecimal> quantidades =

                new TreeMap<>();

        if (pedido.getItens() == null

                || pedido.getItens().isEmpty()) {

            throw erro("O pedido nao possui itens.");

        }

        for (ItemPedido item : pedido.getItens()) {

            if (item == null

                    || item.getProdutoId() == null) {

                throw erro(

                        "Item do pedido sem produto valido.");

            }

            if (item.getQuantidade() == null

                    || item.getQuantidade() <= 0) {

                throw erro(

                        "Quantidade invalida no pedido.");

            }

            BigDecimal quantidade =

                    BigDecimal.valueOf(

                            item.getQuantidade());

            quantidades.merge(

                    item.getProdutoId(),

                    quantidade,

                    BigDecimal::add);

        }

        return quantidades;

    }

    // =====================================================

    // BLOQUEIO TRANSACIONAL DOS PRODUTOS

    // =====================================================

    private Map<Long, Produto> bloquearProdutos(

            Long empresaId,

            Map<Long, BigDecimal> quantidades) {

        Map<Long, Produto> produtos =

                new LinkedHashMap<>();

        // Os IDs sao processados em ordem crescente.

        for (Long produtoId : quantidades.keySet()) {

            Produto produto =

                    produtoRepository

                            .buscarParaAtualizacao(

                                    produtoId,

                                    empresaId)

                            .orElseThrow(() ->

                                    new ResponseStatusException(

                                            HttpStatus.NOT_FOUND,

                                            "Produto nao encontrado: "

                                            + produtoId));

            produtos.put(

                    produto.getId(),

                    produto);

        }

        return produtos;

    }

    // =====================================================

    // REGISTRO DO HISTORICO

    // =====================================================

    private void registrarMovimentacao(

            Long empresaId,

            Long pedidoId,

            Long produtoId,

            String tipo,

            BigDecimal quantidade,

            BigDecimal saldoAntes,

            BigDecimal saldoDepois,

            String motivo,

            LocalDateTime criadoEm) {

        MovimentacaoEstoque movimento =

                new MovimentacaoEstoque();

        movimento.setEmpresaId(empresaId);

        movimento.setPedidoId(pedidoId);

        movimento.setProdutoId(produtoId);

        movimento.setTipo(tipo);

        movimento.setQuantidade(quantidade);

        movimento.setSaldoAntes(saldoAntes);

        movimento.setSaldoDepois(saldoDepois);

        movimento.setMotivo(motivo);

        movimento.setCriadoEm(criadoEm);

        movimentacaoEstoqueRepository.save(movimento);

    }

    // =====================================================

    // CONSULTA DO HISTORICO

    // =====================================================

    @Transactional(readOnly = true)

    public List<MovimentacaoEstoque> listarHistorico(

            Long empresaId,

            Long produtoId) {

        if (produtoId != null) {

            return movimentacaoEstoqueRepository

                    .findByEmpresaIdAndProdutoIdOrderByCriadoEmDesc(

                            empresaId,

                            produtoId);

        }

        return movimentacaoEstoqueRepository

                .findByEmpresaIdOrderByCriadoEmDesc(

                        empresaId);

    }

    // =====================================================

    // BUSCA SEGURA DO PEDIDO

    // =====================================================

    private Pedido buscarPedido(

            Long empresaId,

            Long pedidoId) {

        if (empresaId == null || pedidoId == null) {

            throw erro("Empresa ou pedido invalido.");

        }

        return pedidoRepository

                .buscarParaAtualizacao(

                        pedidoId,

                        empresaId)

                .orElseThrow(() ->

                        new ResponseStatusException(

                                HttpStatus.NOT_FOUND,

                                "Pedido nao encontrado."));

    }

    // =====================================================

    // RESUMO DA MOVIMENTACAO

    // =====================================================

    private Map<String, Object> resumirMovimentacao(

            Produto produto,

            String tipo,

            BigDecimal quantidade,

            BigDecimal saldoAntes,

            BigDecimal saldoDepois) {

        Map<String, Object> resultado =

                new LinkedHashMap<>();

        resultado.put("produtoId", produto.getId());

        resultado.put("produtoNome", produto.getNome());

        resultado.put("tipo", tipo);

        resultado.put("quantidade", quantidade);

        resultado.put("saldoAntes", saldoAntes);

        resultado.put("saldoDepois", saldoDepois);

        resultado.put(

                "estoqueBaixo",

                saldoDepois.compareTo(

                        normalizar(

                                produto.getEstoqueMinimo())) <= 0);

        return resultado;

    }

    // =====================================================

    // UTILITARIOS

    // =====================================================

    private BigDecimal normalizar(BigDecimal valor) {

        if (valor == null) {

            return ZERO;

        }

        if (valor.abs().compareTo(ESTOQUE_MAXIMO) > 0) {

            throw erro(

                    "Quantidade acima do limite de estoque.");

        }

        try {

            return valor.setScale(

                    3,

                    RoundingMode.UNNECESSARY);

        } catch (ArithmeticException e) {

            throw erro(

                    "Quantidade com precisao invalida.");

        }

    }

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