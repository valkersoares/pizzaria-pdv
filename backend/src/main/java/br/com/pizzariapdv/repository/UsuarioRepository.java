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

    // ----------------------------------------------------------------
    // Multiempresa: no login o email vem sem a empresa, porque e
    // justamente a empresa que o sistema precisa descobrir.
    // ----------------------------------------------------------------

    /** Busca o usuario so pelo email. */
    List<Usuario> findAllByEmail(String email);

    /**
     * Busca o usuario pelo email e devolve o primeiro.
     */
    default Optional<Usuario> findFirstByEmail(String email) {
        List<Usuario> lista = findAllByEmail(email);
        if (lista == null || lista.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(lista.get(0));
    }

    boolean existsByEmail(String email);
}
