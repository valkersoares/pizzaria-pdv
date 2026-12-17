package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.ConfiguracaoImpressao;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ConfiguracaoImpressaoRepository
        extends JpaRepository<ConfiguracaoImpressao, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<ConfiguracaoImpressao> findByEmpresaIdOrderBySetorAsc(
            Long empresaId);

    List<ConfiguracaoImpressao> findByEmpresaIdAndSetorIn(
            Long empresaId, List<String> setores);

    Optional<ConfiguracaoImpressao> findByIdAndEmpresaId(
            Long id,
            Long empresaId);

    Optional<ConfiguracaoImpressao> findByEmpresaIdAndSetor(
            Long empresaId,
            String setor);

    // =====================================================
    // IMPRESSORAS ATIVAS
    // =====================================================

    List<ConfiguracaoImpressao> findByEmpresaIdAndAtivoTrue(
            Long empresaId);

    Optional<ConfiguracaoImpressao> findByEmpresaIdAndSetorAndAtivoTrue(
            Long empresaId,
            String setor);

    // =====================================================
    // CONTROLE DE CONFIGURACOES
    // =====================================================

    boolean existsByEmpresaIdAndSetor(
            Long empresaId,
            String setor);

    long countByEmpresaIdAndAtivoTrue(
            Long empresaId);
}