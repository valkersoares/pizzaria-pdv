package br.com.pizzariapdv.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import br.com.pizzariapdv.model.Empresa;
public interface EmpresaRepository extends JpaRepository<Empresa, Long> {}
