package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.repository.UsuarioRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private static final Set<String> PERFIS_VALIDOS = Set.of("ADMIN", "GERENTE", "ATENDENTE", "COZINHA");

    private final UsuarioRepository repository;

    public UsuarioController(UsuarioRepository repository) {
        this.repository = repository;
    }

    // GET /api/usuarios
    // GET /api/usuarios?empresaId=1
    @GetMapping
    public List<Usuario> listar(@RequestParam(required = false) Long empresaId) {
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Usuario> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Usuario usuario) {
        if (!perfilValido(usuario.getPerfil())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Perfil inválido. Use ADMIN, GERENTE, ATENDENTE ou COZINHA."));
        }
        if (repository.existsByEmpresaIdAndEmail(usuario.getEmpresaId(), usuario.getEmail())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Já existe um usuário com esse e-mail nesta empresa."));
        }
        usuario.setId(null);
        return ResponseEntity.ok(repository.save(usuario));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> atualizar(@PathVariable Long id, @RequestBody Usuario dados) {
        if (!perfilValido(dados.getPerfil())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Perfil inválido. Use ADMIN, GERENTE, ATENDENTE ou COZINHA."));
        }
        return repository.findById(id).map(usuario -> {
            usuario.setEmpresaId(dados.getEmpresaId());
            usuario.setNome(dados.getNome());
            usuario.setEmail(dados.getEmail());
            usuario.setPerfil(dados.getPerfil());
            if (dados.getSenha() != null && !dados.getSenha().isBlank()) {
                usuario.setSenha(dados.getSenha());
            }
            if (dados.getAtivo() != null) usuario.setAtivo(dados.getAtivo());
            return ResponseEntity.ok(repository.save(usuario));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        return repository.findById(id).map(usuario -> {
            usuario.setAtivo(false);
            repository.save(usuario);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    private boolean perfilValido(String perfil) {
        return perfil != null && PERFIS_VALIDOS.contains(perfil.toUpperCase());
    }
}
