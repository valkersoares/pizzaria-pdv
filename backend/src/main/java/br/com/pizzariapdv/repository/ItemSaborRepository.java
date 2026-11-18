package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.ItemSabor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ItemSaborRepository extends JpaRepository<ItemSabor, Long> {

    List<ItemSabor> findByItemPedidoId(Long itemPedidoId);
}
