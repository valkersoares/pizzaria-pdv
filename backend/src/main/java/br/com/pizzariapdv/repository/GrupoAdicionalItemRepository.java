package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.GrupoAdicionalItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GrupoAdicionalItemRepository
        extends JpaRepository<GrupoAdicionalItem, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<GrupoAdicionalItem> findByEmpresaId(
            Long empresaId
    );

    Optional<GrupoAdicionalItem> findByIdAndEmpresaId(
            Long id,
            Long empresaId
    );

    Optional<GrupoAdicionalItem> findByIdAndEmpresaIdAndAtivoTrue(
            Long id,
            Long empresaId
    );

    // =====================================================
    // CONSULTAS POR GRUPO
    // =====================================================

    List<GrupoAdicionalItem> findByEmpresaIdAndGrupoId(
            Long empresaId,
            Long grupoId
    );

    List<GrupoAdicionalItem> findByEmpresaIdAndGrupoIdOrderByOrdemExibicaoAscIdAsc(
            Long empresaId,
            Long grupoId
    );

    List<GrupoAdicionalItem> findByEmpresaIdAndGrupoIdAndAtivoTrueOrderByOrdemExibicaoAscIdAsc(
            Long empresaId,
            Long grupoId
    );

    List<GrupoAdicionalItem> findByEmpresaIdAndGrupoIdAndAtivoFalseOrderByOrdemExibicaoAscIdAsc(
            Long empresaId,
            Long grupoId
    );

    List<GrupoAdicionalItem> findByEmpresaIdAndGrupoIdAndAtivoOrderByOrdemExibicaoAscIdAsc(
            Long empresaId,
            Long grupoId,
            Boolean ativo
    );

    // =====================================================
    // CONSULTAS POR ADICIONAL
    // =====================================================

    List<GrupoAdicionalItem> findByEmpresaIdAndAdicionalId(
            Long empresaId,
            Long adicionalId
    );

    List<GrupoAdicionalItem> findByEmpresaIdAndAdicionalIdAndAtivoTrue(
            Long empresaId,
            Long adicionalId
    );

    // =====================================================
    // CONSULTAS DE VINCULOS
    // =====================================================

    Optional<GrupoAdicionalItem> findByEmpresaIdAndGrupoIdAndAdicionalId(
            Long empresaId,
            Long grupoId,
            Long adicionalId
    );

    Optional<GrupoAdicionalItem> findByEmpresaIdAndGrupoIdAndAdicionalIdAndAtivoTrue(
            Long empresaId,
            Long grupoId,
            Long adicionalId
    );

    // =====================================================
    // CONTROLE DE DUPLICIDADE
    // =====================================================

    boolean existsByEmpresaIdAndGrupoIdAndAdicionalId(
            Long empresaId,
            Long grupoId,
            Long adicionalId
    );

    boolean existsByEmpresaIdAndGrupoIdAndAdicionalIdAndIdNot(
            Long empresaId,
            Long grupoId,
            Long adicionalId,
            Long id
    );

    boolean existsByEmpresaIdAndAdicionalIdAndAtivoTrue(
            Long empresaId,
            Long adicionalId
    );

    // =====================================================
    // INDICADORES ADMINISTRATIVOS
    // =====================================================

    long countByEmpresaId(
            Long empresaId
    );

    long countByEmpresaIdAndGrupoId(
            Long empresaId,
            Long grupoId
    );

    long countByEmpresaIdAndGrupoIdAndAtivoTrue(
            Long empresaId,
            Long grupoId
    );

    long countByEmpresaIdAndGrupoIdAndAtivoFalse(
            Long empresaId,
            Long grupoId
    );

    long countByEmpresaIdAndAdicionalIdAndAtivoTrue(
            Long empresaId,
            Long adicionalId
    );
}