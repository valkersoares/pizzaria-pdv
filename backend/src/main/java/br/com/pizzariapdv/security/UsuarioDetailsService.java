package br.com.pizzariapdv.security;

import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.repository.UsuarioRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Ensina o Spring Security a encontrar o usuario.
 *
 * O login e feito pelo e-mail, e a senha vem do banco (criptografada com BCrypt).
 * O perfil (ADMIN, GERENTE, ATENDENTE, COZINHA) vira uma permissao ROLE_*.
 */
@Service
public class UsuarioDetailsService implements UserDetailsService {

    private final UsuarioRepository usuarioRepository;

    public UsuarioDetailsService(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        // Busca o primeiro usuario ativo com esse e-mail (o e-mail e unico por empresa).
        Usuario usuario = usuarioRepository.findAll().stream()
                .filter(u -> u.getEmail() != null && u.getEmail().equalsIgnoreCase(email))
                .filter(u -> Boolean.TRUE.equals(u.getAtivo()))
                .findFirst()
                .orElseThrow(() -> new UsernameNotFoundException("Usuario nao encontrado: " + email));

        return User.builder()
                .username(usuario.getEmail())
                .password(usuario.getSenha())
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_" + usuario.getPerfil().toUpperCase())))
                .build();
    }
}
