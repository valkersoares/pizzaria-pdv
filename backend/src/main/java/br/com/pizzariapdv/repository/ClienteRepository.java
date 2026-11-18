package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Cliente;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {

    List<Cliente> findByEmpresaId(Long empresaId);

    List<Cliente> findByEmpresaIdAndNomeContainingIgnoreCase(Long empresaId, String nome);

    List<Cliente> findByEmpresaIdAndTelefone(Long empresaId, String telefone);
}
