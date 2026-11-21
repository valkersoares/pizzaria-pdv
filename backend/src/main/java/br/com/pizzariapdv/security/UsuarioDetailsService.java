package br.com.pizzariapdv.security;

import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.repository.UsuarioRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class UsuarioDetailsService implements UserDetailsService {

    private final UsuarioRepository usuarioRepository;

    public UsuarioDetailsService(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        Usuario usuario = usuarioRepository.findFirstByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("Usuario nao encontrado: " + email));

        if (Boolean.FALSE.equals(usuario.getAtivo())) {
            throw new UsernameNotFoundException("Usuario inativo: " + email);
        }

        String perfil = usuario.getPerfil() == null ? "ATENDENTE" : usuario.getPerfil().toUpperCase();
        List<SimpleGrantedAuthority> permissoes = List.of(new SimpleGrantedAuthority("ROLE_" + perfil));

        return new UsuarioPrincipal(
                usuario.getEmail(),
                usuario.getSenha(),
                permissoes,
                usuario.getId(),
                usuario.getEmpresaId(),
                usuario.getNome()
        );
    }
}
