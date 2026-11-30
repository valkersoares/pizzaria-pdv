package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.MovimentacaoCaixa;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface MovimentacaoCaixaRepository
        extends JpaRepository<MovimentacaoCaixa, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<MovimentacaoCaixa> findByEmpresaId(
            Long empresaId);

    List<MovimentacaoCaixa> findByEmpresaIdAndTipo(
            Long empresaId,
            String tipo);

    List<MovimentacaoCaixa> findByEmpresaIdOrderByCriadoEmDesc(
            Long empresaId);

    // =====================================================
    // CONSULTAS POR PERIODO
    // =====================================================

    List<MovimentacaoCaixa> findByEmpresaIdAndCriadoEmBetween(
            Long empresaId,
            LocalDateTime inicio,
            LocalDateTime fim);

    List<MovimentacaoCaixa> findByEmpresaIdAndCriadoEmAfterOrderByCriadoEmAsc(
            Long empresaId,
            LocalDateTime inicio);

    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.criadoEm >= :inicio
        AND m.criadoEm < :fim
        ORDER BY m.criadoEm ASC, m.id ASC
        """)
    List<MovimentacaoCaixa> buscarPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // CONTROLE DE TURNOS
    // =====================================================

    List<MovimentacaoCaixa> findTop20ByEmpresaIdAndTipoOrderByCriadoEmDesc(
            Long empresaId,
            String tipo);

    Optional<MovimentacaoCaixa> findFirstByEmpresaIdAndTipoOrderByCriadoEmDescIdDesc(
            Long empresaId,
            String tipo);

    Optional<MovimentacaoCaixa> findFirstByEmpresaIdAndTipoInOrderByCriadoEmDescIdDesc(
            Long empresaId,
            List<String> tipos);

    boolean existsByEmpresaIdAndTipoAndCriadoEmAfter(
            Long empresaId,
            String tipo,
            LocalDateTime criadoEm);

    // =====================================================
    // CONTROLE TRANSACIONAL
    // =====================================================

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.id = :movimentacaoId
        AND m.empresaId = :empresaId
        """)
    Optional<MovimentacaoCaixa> buscarParaAtualizacao(
            @Param("movimentacaoId") Long movimentacaoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // CONSOLIDACAO FINANCEIRA
    // =====================================================

    @Query("""
        SELECT m.tipo, SUM(m.valor)
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.criadoEm >= :inicio
        AND m.criadoEm < :fim
        GROUP BY m.tipo
        """)
    List<Object[]> totalizarPorTipo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);
}