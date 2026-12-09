package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Adicional;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AdicionalRepository extends JpaRepository<Adicional, Long> {

    // =====================================================
    // CONSULTAS EXISTENTES
    // =====================================================

    List<Adicional> findByEmpresaId(Long empresaId);

    List<Adicional> findByEmpresaIdAndTipo(
            Long empresaId,
            String tipo
    );

    List<Adicional> findByEmpresaIdAndAtivoTrue(Long empresaId);

    boolean existsByEmpresaIdAndNome(
            Long empresaId,
            String nome
    );

    // =====================================================
    // CONSULTAS INDIVIDUAIS POR EMPRESA
    // =====================================================

    Optional<Adicional> findByIdAndEmpresaId(
            Long id,
            Long empresaId
    );

    Optional<Adicional> findByIdAndEmpresaIdAndAtivoTrue(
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

    List<Adicional> findByEmpresaIdOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );

    List<Adicional> findByEmpresaIdAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );

    List<Adicional> findByEmpresaIdAndAtivoFalseOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );

    List<Adicional> findByEmpresaIdAndTipoOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            String tipo
    );

    List<Adicional> findByEmpresaIdAndTipoAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            String tipo
    );

    // =====================================================
    // PESQUISAS E FILTROS
    // =====================================================

    List<Adicional> findByEmpresaIdAndNomeContainingIgnoreCaseOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            String nome
    );

    List<Adicional> findByEmpresaIdAndAtivoOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            Boolean ativo
    );

    List<Adicional> findByEmpresaIdAndTipoAndAtivoOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            String tipo,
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

    long countByEmpresaIdAndTipo(
            Long empresaId,
            String tipo
    );

    long countByEmpresaIdAndTipoAndAtivoTrue(
            Long empresaId,
            String tipo
    );
}