package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.security.EmpresaAtual;
import java.nio.charset.StandardCharsets;
import br.com.pizzariapdv.repository.UsuarioRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Define a senha (criptografada) de um usuario.
 *
 * As senhas que estavam em texto puro precisam ser trocadas por senhas BCrypt.
 * Use POST /api/usuarios/{id}/senha para isso.
 */
@RestController
@RequestMapping("/api/usuarios")
public class SenhaController {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    private final EmpresaAtual empresa;

    public SenhaController(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder, EmpresaAtual empresa) {
        this.empresa = empresa;
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/{id}/senha")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> definirSenha(@PathVariable Long id, @RequestBody Map<String, String> corpo) {
        String nova = corpo.get("senha");
        if (nova == null || nova.isBlank() || nova.length() < 8 || nova.getBytes(StandardCharsets.UTF_8).length > 72) {
            return ResponseEntity.badRequest().body(Map.of("erro", "A senha precisa de pelo menos 8 caracteres e no máximo 72 bytes UTF-8."));
        }
        return usuarioRepository.findByIdAndEmpresaId(id, empresa.idObrigatorio()).map(usuario -> {
            usuario.setSenha(passwordEncoder.encode(nova));
            usuarioRepository.save(usuario);
            return ResponseEntity.ok(Map.of(
                    "id", usuario.getId(),
                    "email", usuario.getEmail(),
                    "mensagem", "Senha definida com seguranca (BCrypt)"
            ));
        }).orElse(ResponseEntity.notFound().build());
    }
}
