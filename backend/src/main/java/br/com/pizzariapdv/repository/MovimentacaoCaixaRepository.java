package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.MovimentacaoCaixa;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface MovimentacaoCaixaRepository
        extends JpaRepository<MovimentacaoCaixa, Long> {

    // =====================================================
    // IDENTIFICACAO E SEGURANCA MULTIEMPRESA
    // =====================================================

    Optional<MovimentacaoCaixa> findByIdAndEmpresaId(
            Long id,
            Long empresaId);

    boolean existsByIdAndEmpresaId(
            Long id,
            Long empresaId);

    Optional<MovimentacaoCaixa> findByIdAndEmpresaIdAndTipo(
            Long id,
            Long empresaId,
            String tipo);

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
    // CONSULTAS POR PERIODO - COMPATIBILIDADE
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
    // CONTROLE DE TURNOS - COMPATIBILIDADE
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
    // IDENTIFICACAO DA ABERTURA DO TURNO
    // =====================================================

    /**
     * O identificador da abertura representa
     * o identificador do turno de caixa.
     */
    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.id = :turnoCaixaId
        AND m.empresaId = :empresaId
        AND m.tipo = 'ABERTURA'
        """)
    Optional<MovimentacaoCaixa> buscarAberturaDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // IDENTIFICACAO DO FECHAMENTO DO TURNO
    // =====================================================

    /**
     * Retorna os fechamentos explicitamente
     * vinculados ao turno.
     *
     * A lista permite identificar inconsistencias
     * caso exista mais de um fechamento.
     */
    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.turnoCaixaId = :turnoCaixaId
        AND m.tipo = 'FECHAMENTO'
        ORDER BY m.criadoEm ASC, m.id ASC
        """)
    List<MovimentacaoCaixa> buscarFechamentosDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    boolean existsByEmpresaIdAndTurnoCaixaIdAndTipo(
            Long empresaId,
            Long turnoCaixaId,
            String tipo);

    long countByEmpresaIdAndTurnoCaixaIdAndTipo(
            Long empresaId,
            Long turnoCaixaId,
            String tipo);

    // =====================================================
    // MOVIMENTACOES VINCULADAS AO TURNO
    // =====================================================

    /**
     * Retorna as movimentacoes vinculadas ao turno.
     *
     * Nao inclui a propria abertura, pois ela
     * nao possui turnoCaixaId.
     */
    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.turnoCaixaId = :turnoCaixaId
        ORDER BY m.criadoEm ASC, m.id ASC
        """)
    List<MovimentacaoCaixa> buscarMovimentacoesDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // HISTORICO COMPLETO DO TURNO
    // =====================================================

    /**
     * Inclui a abertura e todas as movimentacoes
     * explicitamente vinculadas ao turno.
     */
    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND (
            (
                m.id = :turnoCaixaId
                AND m.tipo = 'ABERTURA'
            )
            OR m.turnoCaixaId = :turnoCaixaId
        )
        ORDER BY m.criadoEm ASC, m.id ASC
        """)
    List<MovimentacaoCaixa> buscarHistoricoCompletoDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // MOVIMENTACOES DO TURNO POR TIPO
    // =====================================================

    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.turnoCaixaId = :turnoCaixaId
        AND m.tipo = :tipo
        ORDER BY m.criadoEm ASC, m.id ASC
        """)
    List<MovimentacaoCaixa> buscarMovimentacoesDoTurnoPorTipo(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId,
            @Param("tipo") String tipo);

    // =====================================================
    // TOTAL DE SANGRIAS DO TURNO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(m.valor), 0)
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.turnoCaixaId = :turnoCaixaId
        AND m.tipo = 'SANGRIA'
        """)
    BigDecimal somarSangriasDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // TOTAL DE SUPRIMENTOS DO TURNO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(m.valor), 0)
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.turnoCaixaId = :turnoCaixaId
        AND m.tipo = 'SUPRIMENTO'
        """)
    BigDecimal somarSuprimentosDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // CONSOLIDACAO DAS MOVIMENTACOES DO TURNO
    // =====================================================

    /**
     * Retorna os totais separados por tipo.
     *
     * Nao representa diretamente o saldo da gaveta.
     */
    @Query("""
        SELECT m.tipo, SUM(m.valor)
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.turnoCaixaId = :turnoCaixaId
        GROUP BY m.tipo
        """)
    List<Object[]> totalizarPorTipoDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // REGISTROS HISTORICOS SEM TURNO
    // =====================================================

    /**
     * Recupera movimentacoes antigas sem
     * vinculacao explicita ao turno.
     *
     * Exclui as aberturas, pois elas naturalmente
     * nao possuem turnoCaixaId.
     */
    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.turnoCaixaId IS NULL
        AND m.tipo <> 'ABERTURA'
        AND m.criadoEm >= :inicio
        AND m.criadoEm < :fim
        ORDER BY m.criadoEm ASC, m.id ASC
        """)
    List<MovimentacaoCaixa> buscarSemTurnoPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // MOVIMENTACOES POR OPERADOR
    // =====================================================

    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.usuarioId = :usuarioId
        AND m.criadoEm >= :inicio
        AND m.criadoEm < :fim
        ORDER BY m.criadoEm DESC, m.id DESC
        """)
    List<MovimentacaoCaixa> buscarPorOperadorEPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("usuarioId") Long usuarioId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.usuarioId = :usuarioId
        AND (
            (
                m.id = :turnoCaixaId
                AND m.tipo = 'ABERTURA'
            )
            OR m.turnoCaixaId = :turnoCaixaId
        )
        ORDER BY m.criadoEm ASC, m.id ASC
        """)
    List<MovimentacaoCaixa> buscarPorOperadorETurno(
            @Param("empresaId") Long empresaId,
            @Param("usuarioId") Long usuarioId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // HISTORICO DE ABERTURAS
    // =====================================================

    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.empresaId = :empresaId
        AND m.tipo = 'ABERTURA'
        AND m.criadoEm >= :inicio
        AND m.criadoEm < :fim
        ORDER BY m.criadoEm DESC, m.id DESC
        """)
    List<MovimentacaoCaixa> buscarAberturasPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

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

    /**
     * Bloqueia o registro de abertura do turno
     * durante uma operacao transacional.
     *
     * Deve respeitar a ordem de bloqueios
     * definida pelos servicos financeiros.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT m
        FROM MovimentacaoCaixa m
        WHERE m.id = :turnoCaixaId
        AND m.empresaId = :empresaId
        AND m.tipo = 'ABERTURA'
        """)
    Optional<MovimentacaoCaixa> buscarAberturaParaAtualizacao(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // CONSOLIDACAO FINANCEIRA - COMPATIBILIDADE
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