package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Adicional;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AdicionalRepository extends JpaRepository<Adicional, Long> {

    List<Adicional> findByEmpresaId(Long empresaId);

    List<Adicional> findByEmpresaIdAndTipo(Long empresaId, String tipo);

    List<Adicional> findByEmpresaIdAndAtivoTrue(Long empresaId);

    boolean existsByEmpresaIdAndNome(Long empresaId, String nome);
}
