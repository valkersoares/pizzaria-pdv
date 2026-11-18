package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Entregador;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EntregadorRepository extends JpaRepository<Entregador, Long> {

    List<Entregador> findByEmpresaId(Long empresaId);

    List<Entregador> findByEmpresaIdAndAtivoTrue(Long empresaId);
}
