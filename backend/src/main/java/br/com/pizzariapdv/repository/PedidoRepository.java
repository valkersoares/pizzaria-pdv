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

    List<Pedido> findByEmpresaIdAndMesaId(Long empresaId, Long mesaId);

    List<Pedido> findByEmpresaIdAndMesaIdAndStatus(Long empresaId, Long mesaId, String status);

    // Pedidos do dia, de um status especifico
    List<Pedido> findByEmpresaIdAndStatusAndCriadoEmBetween(
            Long empresaId, String status, LocalDateTime inicio, LocalDateTime fim);

    // Pedidos do dia, em varios status (ex.: os que ainda estao em producao)
    List<Pedido> findByEmpresaIdAndStatusInAndCriadoEmBetween(
            Long empresaId, List<String> status, LocalDateTime inicio, LocalDateTime fim);
}
