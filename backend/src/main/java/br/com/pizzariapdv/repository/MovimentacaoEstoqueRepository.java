package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.MovimentacaoEstoque;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MovimentacaoEstoqueRepository extends JpaRepository<MovimentacaoEstoque, Long> {

    List<MovimentacaoEstoque> findByEmpresaIdOrderByCriadoEmDesc(Long empresaId);

    List<MovimentacaoEstoque> findByEmpresaIdAndProdutoIdOrderByCriadoEmDesc(Long empresaId, Long produtoId);

    List<MovimentacaoEstoque> findByEmpresaIdAndPedidoId(Long empresaId, Long pedidoId);
}
