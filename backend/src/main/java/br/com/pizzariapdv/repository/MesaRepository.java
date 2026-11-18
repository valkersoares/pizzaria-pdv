package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Mesa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MesaRepository extends JpaRepository<Mesa, Long> {

    List<Mesa> findByEmpresaId(Long empresaId);

    List<Mesa> findByEmpresaIdAndStatus(Long empresaId, String status);

    List<Mesa> findByEmpresaIdAndNumero(Long empresaId, Integer numero);
}
