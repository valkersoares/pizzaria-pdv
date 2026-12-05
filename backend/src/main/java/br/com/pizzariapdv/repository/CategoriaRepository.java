package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Categoria;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CategoriaRepository extends JpaRepository<Categoria, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<Categoria> findByEmpresaId(Long empresaId);

    List<Categoria> findByEmpresaIdAndAtivoTrue(Long empresaId);

    // =====================================================
    // VALIDACAO MULTIEMPRESA
    // =====================================================

    Optional<Categoria> findByIdAndEmpresaId(
            Long id,
            Long empresaId);

    boolean existsByIdAndEmpresaId(
            Long id,
            Long empresaId);

    boolean existsByIdAndEmpresaIdAndAtivoTrue(
            Long id,
            Long empresaId);
}