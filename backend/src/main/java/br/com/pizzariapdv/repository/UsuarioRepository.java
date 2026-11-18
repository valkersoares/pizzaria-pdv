package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    List<Usuario> findByEmpresaId(Long empresaId);

    List<Usuario> findByEmpresaIdAndAtivoTrue(Long empresaId);

    Optional<Usuario> findByEmpresaIdAndEmail(Long empresaId, String email);

    boolean existsByEmpresaIdAndEmail(Long empresaId, String email);
}
