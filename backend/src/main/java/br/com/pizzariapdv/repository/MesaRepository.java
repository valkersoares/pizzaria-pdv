package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Mesa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MesaRepository extends JpaRepository<Mesa, Long> {

    Optional<Mesa> findByIdAndEmpresaId(Long id, Long empresaId);

    List<Mesa> findByEmpresaId(Long empresaId);

    List<Mesa> findByEmpresaIdAndStatus(Long empresaId, String status);

    List<Mesa> findByEmpresaIdAndNumero(Long empresaId, Integer numero);
}
