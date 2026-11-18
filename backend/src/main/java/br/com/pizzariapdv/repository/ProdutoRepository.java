package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Produto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    List<Produto> findByEmpresaId(Long empresaId);

    List<Produto> findByEmpresaIdAndCategoriaId(Long empresaId, Long categoriaId);

    List<Produto> findByEmpresaIdAndAtivoTrue(Long empresaId);
}
