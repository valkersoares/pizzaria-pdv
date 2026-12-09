package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.GrupoAdicional;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GrupoAdicionalRepository
        extends JpaRepository<GrupoAdicional, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<GrupoAdicional> findByEmpresaId(Long empresaId);

    List<GrupoAdicional> findByEmpresaIdAndAtivoTrue(
            Long empresaId
    );

    // =====================================================
    // CONSULTAS INDIVIDUAIS POR EMPRESA
    // =====================================================

    Optional<GrupoAdicional> findByIdAndEmpresaId(
            Long id,
            Long empresaId
    );

    Optional<GrupoAdicional> findByIdAndEmpresaIdAndAtivoTrue(
            Long id,
            Long empresaId
    );

    boolean existsByIdAndEmpresaId(
            Long id,
            Long empresaId
    );

    // =====================================================
    // LISTAGEM E ORDENACAO
    // =====================================================

    List<GrupoAdicional> findByEmpresaIdOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );

    List<GrupoAdicional> findByEmpresaIdAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );

    List<GrupoAdicional> findByEmpresaIdAndAtivoFalseOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );

    // =====================================================
    // PESQUISAS E FILTROS
    // =====================================================

    List<GrupoAdicional> findByEmpresaIdAndNomeContainingIgnoreCaseOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            String nome
    );

    List<GrupoAdicional> findByEmpresaIdAndAtivoOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            Boolean ativo
    );

    List<GrupoAdicional> findByEmpresaIdAndObrigatorioOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            Boolean obrigatorio
    );

    List<GrupoAdicional> findByEmpresaIdAndObrigatorioAndAtivoOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            Boolean obrigatorio,
            Boolean ativo
    );

    // =====================================================
    // CONTROLE DE DUPLICIDADE
    // =====================================================

    boolean existsByEmpresaIdAndNomeIgnoreCase(
            Long empresaId,
            String nome
    );

    boolean existsByEmpresaIdAndNomeIgnoreCaseAndIdNot(
            Long empresaId,
            String nome,
            Long id
    );

    // =====================================================
    // INDICADORES ADMINISTRATIVOS
    // =====================================================

    long countByEmpresaId(Long empresaId);

    long countByEmpresaIdAndAtivoTrue(Long empresaId);

    long countByEmpresaIdAndAtivoFalse(Long empresaId);

    long countByEmpresaIdAndObrigatorioTrue(Long empresaId);

    long countByEmpresaIdAndObrigatorioFalse(Long empresaId);

    long countByEmpresaIdAndObrigatorioTrueAndAtivoTrue(
            Long empresaId
    );
}