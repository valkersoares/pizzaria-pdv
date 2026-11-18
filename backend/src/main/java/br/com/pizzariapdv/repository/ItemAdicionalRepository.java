package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.ItemAdicional;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ItemAdicionalRepository extends JpaRepository<ItemAdicional, Long> {

    List<ItemAdicional> findByItemPedidoId(Long itemPedidoId);
}
