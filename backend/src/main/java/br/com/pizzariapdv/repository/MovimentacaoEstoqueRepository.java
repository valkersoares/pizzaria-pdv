package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.MovimentacaoEstoque;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface MovimentacaoEstoqueRepository
        extends JpaRepository<MovimentacaoEstoque, Long> {

    // =====================================================
    // HISTORICO POR EMPRESA
    // =====================================================

    List<MovimentacaoEstoque> findByEmpresaIdOrderByCriadoEmDesc(
            Long empresaId);

    List<MovimentacaoEstoque> findByEmpresaIdAndProdutoIdOrderByCriadoEmDesc(
            Long empresaId,
            Long produtoId);

    // =====================================================
    // MOVIMENTACOES VINCULADAS AO PEDIDO
    // =====================================================

    List<MovimentacaoEstoque> findByEmpresaIdAndPedidoId(
            Long empresaId,
            Long pedidoId);

    List<MovimentacaoEstoque> findByEmpresaIdAndPedidoIdOrderByCriadoEmAscIdAsc(
            Long empresaId,
            Long pedidoId);

    List<MovimentacaoEstoque> findByEmpresaIdAndPedidoIdAndTipo(
            Long empresaId,
            Long pedidoId,
            String tipo);

    List<MovimentacaoEstoque> findByEmpresaIdAndPedidoIdAndProdutoId(
            Long empresaId,
            Long pedidoId,
            Long produtoId);

    // =====================================================
    // VERIFICACAO DE MOVIMENTACOES
    // =====================================================

    boolean existsByEmpresaIdAndPedidoIdAndTipo(
            Long empresaId,
            Long pedidoId,
            String tipo);

    boolean existsByEmpresaIdAndPedidoIdAndProdutoIdAndTipo(
            Long empresaId,
            Long pedidoId,
            Long produtoId,
            String tipo);

    // =====================================================
    // CONSULTAS POR PERIODO
    // =====================================================

    @Query("""
        SELECT m
        FROM MovimentacaoEstoque m
        WHERE m.empresaId = :empresaId
        AND m.criadoEm >= :inicio
        AND m.criadoEm < :fim
        ORDER BY m.criadoEm DESC, m.id DESC
        """)
    List<MovimentacaoEstoque> buscarPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // HISTORICO DO PRODUTO POR PERIODO
    // =====================================================

    @Query("""
        SELECT m
        FROM MovimentacaoEstoque m
        WHERE m.empresaId = :empresaId
        AND m.produtoId = :produtoId
        AND m.criadoEm >= :inicio
        AND m.criadoEm < :fim
        ORDER BY m.criadoEm DESC, m.id DESC
        """)
    List<MovimentacaoEstoque> buscarHistoricoProduto(
            @Param("empresaId") Long empresaId,
            @Param("produtoId") Long produtoId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);
}