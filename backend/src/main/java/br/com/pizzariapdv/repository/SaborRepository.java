package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Sabor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SaborRepository extends JpaRepository<Sabor, Long> {

    List<Sabor> findByEmpresaId(Long empresaId);

    List<Sabor> findByEmpresaIdAndAtivoTrue(Long empresaId);

    boolean existsByEmpresaIdAndNome(Long empresaId, String nome);
}
