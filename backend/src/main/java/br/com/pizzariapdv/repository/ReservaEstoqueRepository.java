package br.com.pizzariapdv.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.pizzariapdv.model.ReservaEstoque;

@Repository
public interface ReservaEstoqueRepository
        extends JpaRepository<ReservaEstoque, Long> {

    // ==================================================
    // CONSULTAS POR EMPRESA
    // ==================================================

    List<ReservaEstoque> findByEmpresaId(
            Long empresaId
    );

    Optional<ReservaEstoque> findByIdAndEmpresaId(
            Long id,
            Long empresaId
    );


    // ==================================================
    // CONSULTAS POR PEDIDO
    // ==================================================

    List<ReservaEstoque>
        findByEmpresaIdAndPedidoIdOrderByProdutoIdAsc(
            Long empresaId,
            Long pedidoId
    );

    boolean existsByEmpresaIdAndPedidoId(
            Long empresaId,
            Long pedidoId
    );


    // ==================================================
    // CONSULTAS POR PRODUTO
    // ==================================================

    List<ReservaEstoque>
        findByEmpresaIdAndProdutoIdOrderByPedidoIdAsc(
            Long empresaId,
            Long produtoId
    );

    boolean existsByEmpresaIdAndProdutoId(
            Long empresaId,
            Long produtoId
    );


    // ==================================================
    // RESERVA INDIVIDUAL
    // ==================================================

    Optional<ReservaEstoque>
        findByEmpresaIdAndPedidoIdAndProdutoId(
            Long empresaId,
            Long pedidoId,
            Long produtoId
    );


    // ==================================================
    // TOTAL RESERVADO DO PRODUTO
    // ==================================================

    @Query("""
        SELECT COALESCE(SUM(r.quantidade), 0)
        FROM ReservaEstoque r
        WHERE r.empresaId = :empresaId
          AND r.produtoId = :produtoId
        """)
    BigDecimal somarQuantidadeReservada(
            @Param("empresaId") Long empresaId,
            @Param("produtoId") Long produtoId
    );


    // ==================================================
    // TOTAL RESERVADO POR OUTROS PEDIDOS
    // ==================================================

    @Query("""
        SELECT COALESCE(SUM(r.quantidade), 0)
        FROM ReservaEstoque r
        WHERE r.empresaId = :empresaId
          AND r.produtoId = :produtoId
          AND r.pedidoId <> :pedidoId
        """)
    BigDecimal somarQuantidadeReservadaPorOutrosPedidos(
            @Param("empresaId") Long empresaId,
            @Param("produtoId") Long produtoId,
            @Param("pedidoId") Long pedidoId
    );


    // ==================================================
    // TOTAL RESERVADO AGRUPADO POR PRODUTO
    // ==================================================

    @Query("""
        SELECT r.produtoId, SUM(r.quantidade)
        FROM ReservaEstoque r
        WHERE r.empresaId = :empresaId
        GROUP BY r.produtoId
        ORDER BY r.produtoId
        """)
    List<Object[]> totalizarReservasPorProduto(
            @Param("empresaId") Long empresaId
    );


    // ==================================================
    // CONTAGEM DE RESERVAS
    // ==================================================

    long countByEmpresaId(
            Long empresaId
    );

    long countByEmpresaIdAndPedidoId(
            Long empresaId,
            Long pedidoId
    );

    long countByEmpresaIdAndProdutoId(
            Long empresaId,
            Long produtoId
    );
}