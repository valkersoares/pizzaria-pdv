package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Categoria;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CategoriaRepository extends JpaRepository<Categoria, Long> {

    List<Categoria> findByEmpresaId(Long empresaId);

    List<Categoria> findByEmpresaIdAndAtivoTrue(Long empresaId);
}
