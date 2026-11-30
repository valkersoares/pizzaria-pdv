package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Pagamento;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface PagamentoRepository
        extends JpaRepository<Pagamento, Long> {

    // =====================================================
    // PAGAMENTOS DE UM PEDIDO
    // =====================================================

    List<Pagamento> findByPedidoId(Long pedidoId);

    boolean existsByPedidoId(Long pedidoId);

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE pedido.id = :pedidoId
        AND pedido.empresaId = :empresaId
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarPorPedidoEEmpresa(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // SALDO FINANCEIRO DO PEDIDO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.pedido.id = :pedidoId
        AND p.pedido.empresaId = :empresaId
        """)
    BigDecimal somarSaldoDoPedido(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PAGAMENTOS ORIGINAIS DO PEDIDO
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        WHERE p.pedido.id = :pedidoId
        AND p.pedido.empresaId = :empresaId
        AND p.valor > 0
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarRecebimentosDoPedido(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // ESTORNOS DO PEDIDO
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        WHERE p.pedido.id = :pedidoId
        AND p.pedido.empresaId = :empresaId
        AND p.valor < 0
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarEstornosDoPedido(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PAGAMENTOS DA EMPRESA
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE pedido.empresaId = :empresaId
        ORDER BY p.pagoEm DESC, p.id DESC
        """)
    List<Pagamento> buscarPorEmpresa(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PAGAMENTOS POR PERIODO
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        ORDER BY p.pagoEm DESC, p.id DESC
        """)
    List<Pagamento> buscarPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FATURAMENTO LIQUIDO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        """)
    BigDecimal somarFaturamento(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FATURAMENTO BRUTO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor > 0
        """)
    BigDecimal somarFaturamentoBruto(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // TOTAL ESTORNADO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor < 0
        """)
    BigDecimal somarEstornos(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // PEDIDOS DISTINTOS COM MOVIMENTO FINANCEIRO
    // =====================================================

    @Query("""
        SELECT COUNT(DISTINCT p.pedido.id)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        """)
    Long contarPedidosPagos(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // PEDIDOS DISTINTOS COM RECEBIMENTOS POSITIVOS
    // =====================================================

    @Query("""
        SELECT COUNT(DISTINCT p.pedido.id)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor > 0
        """)
    Long contarVendasComRecebimento(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // QUANTIDADE DE PEDIDOS ESTORNADOS
    // =====================================================

    @Query("""
        SELECT COUNT(DISTINCT p.pedido.id)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor < 0
        """)
    Long contarPedidosEstornados(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FATURAMENTO POR FORMA DE PAGAMENTO
    // =====================================================

    @Query("""
        SELECT p.forma, SUM(p.valor)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        GROUP BY p.forma
        """)
    List<Object[]> faturamentoPorForma(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FATURAMENTO POR MODALIDADE DE ATENDIMENTO
    // =====================================================

    @Query("""
        SELECT p.pedido.tipo, SUM(p.valor)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        GROUP BY p.pedido.tipo
        """)
    List<Object[]> faturamentoPorModalidade(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // TOTAL DE TROCO POR PERIODO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.troco), 0)
        FROM Pagamento p
        WHERE p.pedido.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor > 0
        """)
    BigDecimal somarTroco(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);
}