package br.com.pizzariapdv.security;

import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.repository.UsuarioRepository;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class UsuarioDetailsService implements UserDetailsService {

    private final UsuarioRepository usuarioRepository;

    private static final Set<String> PERFIS_VALIDOS = Set.of(
            "ADMIN",
            "GERENTE",
            "ATENDENTE",
            "COZINHA"
    );

    public UsuarioDetailsService(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email)
            throws UsernameNotFoundException {

        if (email == null || email.isBlank()) {
            throw new UsernameNotFoundException("Credenciais invalidas.");
        }

        String emailNormalizado = email.trim()
                .toLowerCase(Locale.ROOT);

        List<Usuario> usuarios =
                usuarioRepository.findAllByEmailIgnoreCase(emailNormalizado);

        if (usuarios.size() != 1) {
            throw new UsernameNotFoundException("Credenciais invalidas.");
        }

        Usuario usuario = usuarios.get(0);

        if (!Boolean.TRUE.equals(usuario.getAtivo())) {
            throw new UsernameNotFoundException("Credenciais invalidas.");
        }

        if (usuario.getId() == null
                || usuario.getEmpresaId() == null
                || usuario.getSenha() == null
                || usuario.getSenha().isBlank()
                || usuario.getPerfil() == null) {

            throw new UsernameNotFoundException("Credenciais invalidas.");
        }

        String perfil = usuario.getPerfil()
                .trim()
                .toUpperCase(Locale.ROOT);

        if (!acessoAtivo(usuario.getId(), usuario.getEmpresaId(), perfil, usuario.getEmail())) {
            throw new UsernameNotFoundException("Credenciais invalidas.");
        }

        List<SimpleGrantedAuthority> permissoes = List.of(
                new SimpleGrantedAuthority("ROLE_" + perfil)
        );

        return new UsuarioPrincipal(
                usuario.getEmail(),
                usuario.getSenha(),
                permissoes,
                usuario.getId(),
                usuario.getEmpresaId(),
                usuario.getNome()
        );
    }

    boolean acessoAtivo(Long usuarioId, Long empresaId, String perfil, String email) {
        return usuarioId != null && empresaId != null && email != null && perfil != null
                && PERFIS_VALIDOS.contains(perfil)
                && usuarioRepository.contarAcessoAtivo(usuarioId, empresaId, perfil, email) == 1;
    }
}
