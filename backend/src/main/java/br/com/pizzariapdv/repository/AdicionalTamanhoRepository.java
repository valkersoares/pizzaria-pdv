package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.AdicionalTamanho;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AdicionalTamanhoRepository
        extends JpaRepository<AdicionalTamanho, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<AdicionalTamanho> findByEmpresaId(
            Long empresaId
    );

    Optional<AdicionalTamanho> findByIdAndEmpresaId(
            Long id,
            Long empresaId
    );

    // =====================================================
    // CONSULTAS POR ADICIONAL
    // =====================================================

    List<AdicionalTamanho> findByEmpresaIdAndAdicionalId(
            Long empresaId,
            Long adicionalId
    );

    List<AdicionalTamanho> findByEmpresaIdAndAdicionalIdAndAtivoTrue(
            Long empresaId,
            Long adicionalId
    );

    // =====================================================
    // CONSULTAS POR TAMANHO
    // =====================================================

    List<AdicionalTamanho> findByEmpresaIdAndTamanhoId(
            Long empresaId,
            Long tamanhoId
    );

    List<AdicionalTamanho> findByEmpresaIdAndTamanhoIdAndAtivoTrue(
            Long empresaId,
            Long tamanhoId
    );

    // =====================================================
    // CONSULTA DE PREÇO ESPECÍFICO
    // =====================================================

    Optional<AdicionalTamanho> findByEmpresaIdAndAdicionalIdAndTamanhoId(
            Long empresaId,
            Long adicionalId,
            Long tamanhoId
    );

    Optional<AdicionalTamanho> findByEmpresaIdAndAdicionalIdAndTamanhoIdAndAtivoTrue(
            Long empresaId,
            Long adicionalId,
            Long tamanhoId
    );

    // =====================================================
    // CONTROLE DE DUPLICIDADE
    // =====================================================

    boolean existsByEmpresaIdAndAdicionalIdAndTamanhoId(
            Long empresaId,
            Long adicionalId,
            Long tamanhoId
    );

    // =====================================================
    // LISTAGEM ADMINISTRATIVA
    // =====================================================

    List<AdicionalTamanho> findByEmpresaIdOrderByAdicionalIdAscTamanhoIdAsc(
            Long empresaId
    );

    List<AdicionalTamanho> findByEmpresaIdAndAtivoTrue(
            Long empresaId
    );

    List<AdicionalTamanho> findByEmpresaIdAndAtivoFalse(
            Long empresaId
    );

    // =====================================================
    // INDICADORES
    // =====================================================

    long countByEmpresaId(Long empresaId);

    long countByEmpresaIdAndAtivoTrue(Long empresaId);

    long countByEmpresaIdAndAtivoFalse(Long empresaId);

    long countByEmpresaIdAndAdicionalId(
            Long empresaId,
            Long adicionalId
    );
}