package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.FilaImpressao;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface FilaImpressaoRepository
        extends JpaRepository<FilaImpressao, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    @Query("""
        select f from FilaImpressao f where f.empresaId = :empresa
          and (:status is null or f.status = :status)
          and (:setor is null or f.setor = :setor)
          and (:pedido is null or f.pedidoId = :pedido)
          and (:documento is null or f.id = :documento)
        order by f.criadoEm desc, f.id desc
        """)
    Page<FilaImpressao> consultarFila(@Param("empresa") Long empresa,
            @Param("status") String status, @Param("setor") String setor,
            @Param("pedido") Long pedido, @Param("documento") Long documento,
            Pageable pagina);

    Optional<FilaImpressao> findByIdAndEmpresaId(
            Long id,
            Long empresaId);

    Page<FilaImpressao> findByEmpresaIdOrderByCriadoEmDesc(
            Long empresaId,
            Pageable pageable);

    Page<FilaImpressao> findByEmpresaIdAndStatusOrderByCriadoEmDesc(
            Long empresaId,
            String status,
            Pageable pageable);

    List<FilaImpressao> findByEmpresaIdAndPedidoIdOrderByCriadoEmDesc(
            Long empresaId,
            Long pedidoId);

    @Query("""
            select f.status, count(f) from FilaImpressao f
            where f.empresaId = :empresaId group by f.status
            """)
    List<Object[]> contarPorStatus(@Param("empresaId") Long empresaId);

    long countByEmpresaIdAndStatus(
            Long empresaId,
            String status);

    // =====================================================
    // CONTROLE DE DUPLICIDADE
    // =====================================================

    boolean existsByEmpresaIdAndChaveIdempotencia(
            Long empresaId,
            String chaveIdempotencia);

    Optional<FilaImpressao> findByEmpresaIdAndChaveIdempotencia(
            Long empresaId,
            String chaveIdempotencia);

    // =====================================================
    // PROCESSAMENTO SEGURO DA FILA
    // =====================================================

    @Query(value = """
            SELECT *
            FROM fila_impressao
            WHERE status = 'PENDENTE'
              AND tentativas < maximo_tentativas
              AND proxima_tentativa_em <= CURRENT_TIMESTAMP
            ORDER BY prioridade ASC,
                     proxima_tentativa_em ASC,
                     id ASC
            LIMIT 1
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    Optional<FilaImpressao> buscarProximaParaProcessamento();

    // =====================================================
    // RECUPERACAO DE PROCESSAMENTOS INTERROMPIDOS
    // =====================================================

    @Query(value = """
            SELECT *
            FROM fila_impressao
            WHERE status = 'PROCESSANDO'
              AND processamento_iniciado_em < :limite
            ORDER BY processamento_iniciado_em ASC
            LIMIT 100
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    List<FilaImpressao> buscarProcessamentosInterrompidos(
            @Param("limite") LocalDateTime limite);

    // =====================================================
    // HISTORICO E REIMPRESSOES
    // =====================================================

    List<FilaImpressao> findByEmpresaIdAndImpressaoOrigemIdOrderByCriadoEmDesc(
            Long empresaId,
            Long impressaoOrigemId);
}