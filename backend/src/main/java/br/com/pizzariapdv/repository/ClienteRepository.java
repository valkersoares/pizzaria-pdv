package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Cliente;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {

    // Listagem por empresa
    List<Cliente> findByEmpresaId(Long empresaId);

    // Pesquisa por nome
    List<Cliente> findByEmpresaIdAndNomeContainingIgnoreCase(
            Long empresaId,
            String nome
    );

    // Pesquisa por telefone exato
    List<Cliente> findByEmpresaIdAndTelefone(
            Long empresaId,
            String telefone
    );

    // Consulta segura por ID e empresa
    Optional<Cliente> findByIdAndEmpresaId(
            Long id,
            Long empresaId
    );

    // Verificação de existência por empresa
    boolean existsByIdAndEmpresaId(
            Long id,
            Long empresaId
    );

    // Listagem ordenada
    List<Cliente> findByEmpresaIdOrderByNomeAsc(
            Long empresaId
    );

    // Pesquisa por nome com limite de resultados
    List<Cliente> findByEmpresaIdAndNomeContainingIgnoreCaseOrderByNomeAsc(
            Long empresaId,
            String nome,
            Pageable pageable
    );

    // Pesquisa por telefone parcial
    List<Cliente> findByEmpresaIdAndTelefoneContainingOrderByNomeAsc(
            Long empresaId,
            String telefone,
            Pageable pageable
    );

    // Pesquisa integrada por nome ou telefone,
    // mantendo o isolamento da empresa nos dois critérios
    List<Cliente>
    findByEmpresaIdAndNomeContainingIgnoreCaseOrEmpresaIdAndTelefoneContainingOrderByNomeAsc(
            Long empresaIdNome,
            String nome,
            Long empresaIdTelefone,
            String telefone,
            Pageable pageable
    );
}