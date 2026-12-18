package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Produto;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<Produto> findByEmpresaId(Long empresaId);

    List<Produto> findByEmpresaIdAndIdIn(Long empresaId, List<Long> ids);

    Optional<Produto> findByIdAndEmpresaId(
            Long id,
            Long empresaId);

    List<Produto> findByEmpresaIdAndCategoriaId(
            Long empresaId,
            Long categoriaId);

    List<Produto> findByEmpresaIdAndAtivoTrue(
            Long empresaId);

    // =====================================================
    // IDENTIFICACAO COMERCIAL
    // =====================================================

    @Query("""
        SELECT p
        FROM Produto p
        WHERE p.empresaId = :empresaId
        AND UPPER(TRIM(p.codigoInterno)) =
            UPPER(TRIM(:codigoInterno))
        """)
    Optional<Produto> buscarPorCodigoInterno(
            @Param("empresaId") Long empresaId,
            @Param("codigoInterno") String codigoInterno);

    @Query("""
        SELECT p
        FROM Produto p
        WHERE p.empresaId = :empresaId
        AND TRIM(p.codigoBarras) = TRIM(:codigoBarras)
        """)
    Optional<Produto> buscarPorCodigoBarras(
            @Param("empresaId") Long empresaId,
            @Param("codigoBarras") String codigoBarras);

    // =====================================================
    // CLASSIFICACAO COMERCIAL
    // =====================================================

    List<Produto> findByEmpresaIdAndTipoProduto(
            Long empresaId,
            String tipoProduto);

    List<Produto> findByEmpresaIdAndTipoProdutoAndAtivoTrue(
            Long empresaId,
            String tipoProduto);

    // =====================================================
    // CONTROLE TRANSACIONAL DE ESTOQUE
    // =====================================================

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT p
        FROM Produto p
        WHERE p.id = :produtoId
        AND p.empresaId = :empresaId
        """)
    Optional<Produto> buscarParaAtualizacao(
            @Param("produtoId") Long produtoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // BLOQUEIO DE MULTIPLOS PRODUTOS
    // =====================================================

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT p
        FROM Produto p
        WHERE p.empresaId = :empresaId
        AND p.id IN :produtoIds
        ORDER BY p.id ASC
        """)
    List<Produto> buscarProdutosParaAtualizacao(
            @Param("empresaId") Long empresaId,
            @Param("produtoIds") List<Long> produtoIds);

    // =====================================================
    // VALIDACAO MULTIEMPRESA
    // =====================================================

    boolean existsByIdAndEmpresaId(
            Long id,
            Long empresaId);
}