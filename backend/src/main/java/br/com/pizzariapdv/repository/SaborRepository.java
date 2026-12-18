package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Sabor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SaborRepository extends JpaRepository<Sabor, Long> {

    Optional<Sabor> findByIdAndEmpresaId(Long id, Long empresaId);

    List<Sabor> findByEmpresaId(Long empresaId);

    List<Sabor> findByEmpresaIdAndAtivoTrue(Long empresaId);

    boolean existsByEmpresaIdAndNome(Long empresaId, String nome);
}
