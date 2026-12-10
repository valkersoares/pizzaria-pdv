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