package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    @org.springframework.data.jpa.repository.Query("""
        select count(u) from Usuario u, Empresa e
        where u.id = ?1 and u.empresaId = ?2 and e.id = u.empresaId
          and u.ativo = true and e.ativo = true
          and upper(trim(u.perfil)) = ?3 and lower(u.email) = lower(?4)
        """)
    long contarAcessoAtivo(Long usuarioId, Long empresaId, String perfil, String email);

    boolean existsByIdAndEmpresaIdAndPerfilAndAtivoTrue(Long id, Long empresaId, String perfil);

    List<Usuario> findByEmpresaId(Long empresaId);

    List<Usuario> findByEmpresaIdAndAtivoTrue(Long empresaId);

    Optional<Usuario> findByEmpresaIdAndEmail(
            Long empresaId, String email);

    boolean existsByEmpresaIdAndEmail(
            Long empresaId, String email);

    // Busca por email - compatibilidade com o sistema atual

    List<Usuario> findAllByEmail(String email);

    default Optional<Usuario> findFirstByEmail(String email) {
        List<Usuario> lista = findAllByEmail(email);

        if (lista == null || lista.isEmpty()) {
            return Optional.empty();
        }

        return Optional.of(lista.get(0));
    }

    boolean existsByEmail(String email);

    // Nova estrutura de autenticacao

    List<Usuario> findAllByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmpresaIdAndEmailIgnoreCase(
            Long empresaId, String email);

    List<Usuario> findAllByEmpresaIdAndEmailIgnoreCase(
            Long empresaId, String email);

    Optional<Usuario> findByIdAndEmpresaId(
            Long id, Long empresaId);
}