package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.repository.UsuarioRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class LoginController {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    public LoginController(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /**
     * POST /api/login
     * Confere o e-mail e a senha e devolve os dados do usuario logado.
     *
     * Corpo: { "email": "admin@example.invalid", "senha": "SENHA_REMOVIDA" }
     *
     * Se estiver correto, devolve nome, e-mail, perfil e empresa.
     */
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> corpo) {
        String email = corpo.get("email");
        String senha = corpo.get("senha");

        if (email == null || senha == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe email e senha."));
        }

        Usuario usuario = usuarioRepository.findAll().stream()
                .filter(u -> u.getEmail() != null && u.getEmail().equalsIgnoreCase(email))
                .filter(u -> Boolean.TRUE.equals(u.getAtivo()))
                .findFirst()
                .orElse(null);

        if (usuario == null || !passwordEncoder.matches(senha, usuario.getSenha())) {
            return ResponseEntity.status(401).body(Map.of("erro", "E-mail ou senha invalidos."));
        }

        return ResponseEntity.ok(Map.of(
                "id", usuario.getId(),
                "nome", usuario.getNome(),
                "email", usuario.getEmail(),
                "perfil", usuario.getPerfil(),
                "empresaId", usuario.getEmpresaId(),
                "mensagem", "Login realizado com sucesso"
        ));
    }

    /** GET /api/eu — quem esta logado (precisa de usuario e senha valida). */
    @GetMapping("/eu")
    public ResponseEntity<?> quemSouEu(Authentication authentication) {
        if (authentication == null) {
            return ResponseEntity.status(401).body(Map.of("erro", "Nao autenticado."));
        }
        List<String> permissoes = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .toList();
        return ResponseEntity.ok(Map.of(
                "usuario", authentication.getName(),
                "permissoes", permissoes
        ));
    }
}
