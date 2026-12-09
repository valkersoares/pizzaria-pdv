package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Tamanho;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TamanhoRepository extends JpaRepository<Tamanho, Long> {

    // =====================================================
    // MÉTODOS EXISTENTES
    // =====================================================

    List<Tamanho> findByEmpresaId(Long empresaId);

    List<Tamanho> findByEmpresaIdAndAtivoTrue(Long empresaId);

    boolean existsByEmpresaIdAndNome(Long empresaId, String nome);


    // =====================================================
    // CONSULTAS COM ISOLAMENTO MULTIEMPRESA
    // =====================================================

    Optional<Tamanho> findByIdAndEmpresaId(
            Long id,
            Long empresaId
    );

    Optional<Tamanho> findByIdAndEmpresaIdAndAtivoTrue(
            Long id,
            Long empresaId
    );

    boolean existsByIdAndEmpresaId(
            Long id,
            Long empresaId
    );


    // =====================================================
    // ORDENAÇÃO DOS TAMANHOS
    // =====================================================

    List<Tamanho> findByEmpresaIdOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );

    List<Tamanho> findByEmpresaIdAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );

    List<Tamanho> findByEmpresaIdAndAtivoFalseOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId
    );


    // =====================================================
    // PESQUISA E FILTROS
    // =====================================================

    List<Tamanho> findByEmpresaIdAndNomeContainingIgnoreCaseOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            String nome
    );

    List<Tamanho> findByEmpresaIdAndAtivoOrderByOrdemExibicaoAscNomeAsc(
            Long empresaId,
            Boolean ativo
    );


    // =====================================================
    // VALIDAÇÃO DE DUPLICIDADE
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
}