package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Pedido;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    List<Pedido> findByEmpresaId(Long empresaId);

    List<Pedido> findByEmpresaIdAndStatus(Long empresaId, String status);

    List<Pedido> findByEmpresaIdAndTipo(Long empresaId, String tipo);

    List<Pedido> findByEmpresaIdAndCriadoEmBetween(Long empresaId, LocalDateTime inicio, LocalDateTime fim);
}
