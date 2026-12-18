package br.com.pizzariapdv.service;
import br.com.pizzariapdv.mapper.EstoqueMapper;

import br.com.pizzariapdv.model.ItemPedido;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.model.ReservaEstoque;

import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.repository.ProdutoRepository;
import br.com.pizzariapdv.repository.ReservaEstoqueRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

@Service
public class ReservaEstoqueService {

    private static final BigDecimal ZERO =
            BigDecimal.ZERO.setScale(3);

    private static final BigDecimal QUANTIDADE_MAXIMA =
            new BigDecimal("9999999.999");

    private static final Set<String> STATUS_ATIVOS = Set.of(
            "ABERTO",
            "EM_PREPARO",
            "PRONTO",
            "EM_ENTREGA"
    );

    private final ReservaEstoqueRepository reservaRepository;
    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final BloqueioFinanceiroService bloqueioFinanceiroService;

    public ReservaEstoqueService(
            ReservaEstoqueRepository reservaRepository,
            PedidoRepository pedidoRepository,
            ProdutoRepository produtoRepository,
            BloqueioFinanceiroService bloqueioFinanceiroService) {

        this.reservaRepository = reservaRepository;
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
    }


    // =====================================================
    // SINCRONIZACAO DAS RESERVAS DO PEDIDO
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void sincronizarReservas(
            Long empresaId,
            Long pedidoId) {

        Pedido pedido = bloquearPedido(
                empresaId,
                pedidoId
        );

        validarPedidoAtivo(pedido);

        Map<Long, BigDecimal> quantidades =
                agruparItens(pedido);

        Map<Long, ReservaEstoque> existentes =
                buscarReservas(empresaId, pedidoId);

        Map<Long, Produto> produtos =
                bloquearProdutos(
                        empresaId,
                        quantidades.keySet(),
                        existentes.keySet()
                );

        Map<Long, BigDecimal> desejadas =
                new TreeMap<>();

        // Valida todas as quantidades antes de alterar reservas.

        for (Map.Entry<Long, BigDecimal> entrada
                : quantidades.entrySet()) {

            Long produtoId = entrada.getKey();

            Produto produto = produtos.get(produtoId);

            if (!Boolean.TRUE.equals(
                    produto.getControlaEstoque())) {

                continue;
            }

            BigDecimal quantidade = normalizar(
                    entrada.getValue()
            );

            BigDecimal estoqueFisico = normalizar(
                    produto.getEstoque()
            );

            BigDecimal reservadoOutros = normalizar(
                    reservaRepository
                        .somarQuantidadeReservadaPorOutrosPedidos(
                                empresaId,
                                produtoId,
                                pedidoId
                        )
            );

            BigDecimal disponivel =
                    estoqueFisico.subtract(reservadoOutros);

            if (disponivel.compareTo(quantidade) < 0) {

                throw conflito(
                        "Estoque insuficiente para "
                        + produto.getNome()
                        + ". Disponivel: "
                        + disponivel
                        + " | Necessario: "
                        + quantidade
                );
            }

            desejadas.put(produtoId, quantidade);
        }

        // Remove reservas que nao fazem mais parte do pedido.

        for (ReservaEstoque reserva : existentes.values()) {

            if (!desejadas.containsKey(
                    reserva.getProdutoId())) {

                reservaRepository.delete(reserva);
            }
        }

        // Cria ou atualiza as reservas necessarias.

        for (Map.Entry<Long, BigDecimal> entrada
                : desejadas.entrySet()) {

            Long produtoId = entrada.getKey();

            BigDecimal quantidade = entrada.getValue();

            ReservaEstoque reserva =
                    existentes.get(produtoId);

            if (reserva == null) {

                reserva = new ReservaEstoque(
                        empresaId,
                        pedidoId,
                        produtoId,
                        quantidade
                );

                reservaRepository.save(reserva);

            } else if (reserva.getQuantidade()
                    .compareTo(quantidade) != 0) {

                reserva.setQuantidade(quantidade);

                reservaRepository.save(reserva);
            }
        }

        reservaRepository.flush();
    }


    // =====================================================
    // VALIDACAO DAS RESERVAS ANTES DA BAIXA
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void validarReservasParaBaixa(
            Long empresaId,
            Long pedidoId) {

        Pedido pedido = bloquearPedido(
                empresaId,
                pedidoId
        );

        validarPedidoAtivo(pedido);

        Map<Long, BigDecimal> quantidades =
                agruparItens(pedido);

        if (quantidades.isEmpty()) {

            throw erro("O pedido nao possui itens.");
        }

        Map<Long, ReservaEstoque> reservas =
                buscarReservas(empresaId, pedidoId);

        Map<Long, Produto> produtos =
                bloquearProdutos(
                        empresaId,
                        quantidades.keySet(),
                        reservas.keySet()
                );

        for (Map.Entry<Long, BigDecimal> entrada
                : quantidades.entrySet()) {

            Long produtoId = entrada.getKey();

            Produto produto = produtos.get(produtoId);

            ReservaEstoque reserva =
                    reservas.get(produtoId);

            if (!Boolean.TRUE.equals(
                    produto.getControlaEstoque())) {

                if (reserva != null) {

                    throw conflito(
                            "Reserva inconsistente para "
                            + produto.getNome()
                    );
                }

                continue;
            }

            BigDecimal quantidade = normalizar(
                    entrada.getValue()
            );

            if (reserva == null
                    || reserva.getQuantidade()
                        .compareTo(quantidade) != 0) {

                throw conflito(
                        "Reserva de estoque divergente para "
                        + produto.getNome()
                );
            }

            BigDecimal estoqueFisico = normalizar(
                    produto.getEstoque()
            );

            BigDecimal totalReservado = normalizar(
                    reservaRepository
                        .somarQuantidadeReservada(
                                empresaId,
                                produtoId
                        )
            );

            if (estoqueFisico.compareTo(totalReservado) < 0) {

                throw conflito(
                        "Estoque fisico inferior ao reservado para "
                        + produto.getNome()
                );
            }
        }

        // Impede a existencia de reservas sem itens correspondentes.

        for (ReservaEstoque reserva : reservas.values()) {

            if (!quantidades.containsKey(
                    reserva.getProdutoId())) {

                throw conflito(
                        "O pedido possui uma reserva sem item correspondente."
                );
            }
        }
    }


    // =====================================================
    // LIBERACAO DAS RESERVAS
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void liberarReservas(
            Long empresaId,
            Long pedidoId) {

        Pedido pedido = bloquearPedido(
                empresaId,
                pedidoId
        );

        if (!"CANCELADO".equals(pedido.getStatus())
                && !"FINALIZADO".equals(pedido.getStatus())) {

            throw conflito(
                    "Somente pedidos cancelados ou finalizados "
                    + "permitem liberacao integral das reservas."
            );
        }

        Map<Long, ReservaEstoque> reservas =
                buscarReservas(empresaId, pedidoId);

        if (reservas.isEmpty()) {

            return;
        }

        bloquearProdutos(
                empresaId,
                reservas.keySet(),
                Set.of()
        );

        reservaRepository.deleteAll(
                reservas.values()
        );

        reservaRepository.flush();
    }


    // =====================================================
    // PROTECAO DAS MOVIMENTACOES MANUAIS
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void validarSaldoFisico(
            Long empresaId,
            Long produtoId,
            BigDecimal novoSaldo) {

        validarIdentificador(empresaId);
        validarIdentificador(produtoId);

        if (novoSaldo == null) {

            throw erro("Informe o novo saldo de estoque.");
        }

        bloqueioFinanceiroService.bloquear(empresaId);

        Produto produto = buscarProdutoBloqueado(
                empresaId,
                produtoId
        );

        BigDecimal saldo = normalizar(novoSaldo);

        BigDecimal reservado = normalizar(
                reservaRepository.somarQuantidadeReservada(
                        empresaId,
                        produtoId
                )
        );

        if (saldo.signum() < 0) {

            throw conflito(
                    "O estoque fisico nao pode ser negativo."
            );
        }

        if (saldo.compareTo(reservado) < 0) {

            throw conflito(
                    "A movimentacao comprometeria as reservas de "
                    + produto.getNome()
                    + ". Novo saldo: "
                    + saldo
                    + " | Reservado: "
                    + reservado
            );
        }
    }


    // =====================================================
    // PROTECAO DO CONTROLE DE ESTOQUE DO PRODUTO
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void validarDesativacaoControleEstoque(
            Long empresaId,
            Long produtoId) {

        validarIdentificador(empresaId);
        validarIdentificador(produtoId);

        bloqueioFinanceiroService.bloquear(empresaId);

        buscarProdutoBloqueado(
                empresaId,
                produtoId
        );

        if (reservaRepository.existsByEmpresaIdAndProdutoId(
                empresaId,
                produtoId)) {

            throw conflito(
                    "O produto possui reservas de estoque ativas."
            );
        }
    }


    // =====================================================
    // CONSULTA DE DISPONIBILIDADE
    // =====================================================

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Map<String, Object> consultarDisponibilidade(
            Long empresaId,
            Long produtoId) {

        validarIdentificador(empresaId);
        validarIdentificador(produtoId);

        Produto produto = produtoRepository
                .findByIdAndEmpresaId(produtoId, empresaId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Produto nao encontrado."
                ));

        BigDecimal estoqueFisico = normalizar(
                produto.getEstoque()
        );

        BigDecimal reservado = normalizar(
                reservaRepository.somarQuantidadeReservada(
                        empresaId,
                        produtoId
                )
        );

        return EstoqueMapper.disponibilidade(produto, estoqueFisico, reservado);
    }

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public List<Map<String, Object>> listarDisponibilidade(Long empresaId) {
        validarIdentificador(empresaId);
        List<Produto> produtos = produtoRepository.findByEmpresaId(empresaId);
        if (produtos.isEmpty()) return List.of();

        Map<Long, BigDecimal> reservas = new java.util.HashMap<>();
        for (Object[] linha : reservaRepository.totalizarReservasPorProduto(empresaId)) {
            reservas.put((Long) linha[0], normalizar((BigDecimal) linha[1]));
        }
        return produtos.stream()
                .map(produto -> EstoqueMapper.disponibilidade(produto,
                        normalizar(produto.getEstoque()), reservas.getOrDefault(produto.getId(), ZERO)))
                .toList();
    }


    // =====================================================
    // CONSULTA DAS RESERVAS DO PEDIDO
    // =====================================================

    @Transactional(readOnly = true)
    public List<ReservaEstoque> listarPorPedido(
            Long empresaId,
            Long pedidoId) {

        validarIdentificador(empresaId);
        validarIdentificador(pedidoId);

        pedidoRepository.findByIdAndEmpresaId(
                pedidoId,
                empresaId
        ).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Pedido nao encontrado."
        ));

        return reservaRepository
                .findByEmpresaIdAndPedidoIdOrderByProdutoIdAsc(
                        empresaId,
                        pedidoId
                );
    }


    // =====================================================
    // BLOQUEIO DA EMPRESA E DO PEDIDO
    // =====================================================

    private Pedido bloquearPedido(
            Long empresaId,
            Long pedidoId) {

        validarIdentificador(empresaId);
        validarIdentificador(pedidoId);

        bloqueioFinanceiroService.bloquear(empresaId);

        return pedidoRepository
                .buscarParaAtualizacao(
                        pedidoId,
                        empresaId
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Pedido nao encontrado."
                ));
    }


    // =====================================================
    // BLOQUEIO DOS PRODUTOS
    // =====================================================

    private Map<Long, Produto> bloquearProdutos(
            Long empresaId,
            Set<Long> produtosAtuais,
            Set<Long> produtosReservados) {

        Set<Long> ids = new TreeSet<>();

        ids.addAll(produtosAtuais);
        ids.addAll(produtosReservados);

        Map<Long, Produto> produtos =
                new LinkedHashMap<>();

        for (Long produtoId : ids) {

            Produto produto = buscarProdutoBloqueado(
                    empresaId,
                    produtoId
            );

            produtos.put(produtoId, produto);
        }

        return produtos;
    }

    private Produto buscarProdutoBloqueado(
            Long empresaId,
            Long produtoId) {

        return produtoRepository
                .buscarParaAtualizacao(
                        produtoId,
                        empresaId
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Produto nao encontrado: " + produtoId
                ));
    }


    // =====================================================
    // AGRUPAMENTO DOS ITENS
    // =====================================================

    private Map<Long, BigDecimal> agruparItens(
            Pedido pedido) {

        Map<Long, BigDecimal> quantidades =
                new TreeMap<>();

        if (pedido.getItens() == null) {

            return quantidades;
        }

        for (ItemPedido item : pedido.getItens()) {

            if (item == null
                    || item.getProdutoId() == null
                    || item.getProdutoId() <= 0) {

                throw erro("Item sem produto valido.");
            }

            if (item.getQuantidade() == null
                    || item.getQuantidade() <= 0) {

                throw erro("Quantidade invalida no pedido.");
            }

            BigDecimal quantidade = normalizar(
                    BigDecimal.valueOf(
                            item.getQuantidade()
                    )
            );

            quantidades.merge(
                    item.getProdutoId(),
                    quantidade,
                    (anterior, atual) ->
                            normalizar(anterior.add(atual))
            );
        }

        return quantidades;
    }


    // =====================================================
    // RESERVAS EXISTENTES
    // =====================================================

    private Map<Long, ReservaEstoque> buscarReservas(
            Long empresaId,
            Long pedidoId) {

        Map<Long, ReservaEstoque> resultado =
                new TreeMap<>();

        List<ReservaEstoque> reservas =
                reservaRepository
                    .findByEmpresaIdAndPedidoIdOrderByProdutoIdAsc(
                            empresaId,
                            pedidoId
                    );

        for (ReservaEstoque reserva : reservas) {

            resultado.put(
                    reserva.getProdutoId(),
                    reserva
            );
        }

        return resultado;
    }


    // =====================================================
    // VALIDACOES
    // =====================================================

    private void validarPedidoAtivo(Pedido pedido) {

        if (pedido.getStatus() == null
                || !STATUS_ATIVOS.contains(pedido.getStatus())) {

            throw conflito(
                    "O pedido nao permite alteracao de reservas."
            );
        }
    }

    private void validarIdentificador(Long id) {

        if (id == null || id <= 0) {

            throw erro("Identificador invalido.");
        }
    }

    private BigDecimal normalizar(BigDecimal valor) {

        if (valor == null) {

            return ZERO;
        }

        if (valor.abs().compareTo(QUANTIDADE_MAXIMA) > 0) {

            throw erro(
                    "Quantidade acima do limite permitido."
            );
        }

        try {

            return valor.setScale(
                    3,
                    RoundingMode.UNNECESSARY
            );

        } catch (ArithmeticException e) {

            throw erro(
                    "Quantidade com precisao invalida."
            );
        }
    }


    // =====================================================
    // TRATAMENTO DE ERROS
    // =====================================================

    private ResponseStatusException erro(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                mensagem
        );
    }

    private ResponseStatusException conflito(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                mensagem
        );
    }
}