package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Tamanho;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TamanhoRepository extends JpaRepository<Tamanho, Long> {

    List<Tamanho> findByEmpresaId(Long empresaId);

    List<Tamanho> findByEmpresaIdAndAtivoTrue(Long empresaId);

    boolean existsByEmpresaIdAndNome(Long empresaId, String nome);
}
