package br.com.pizzariapdv.controller;
import br.com.pizzariapdv.dto.*;
import br.com.pizzariapdv.service.UsuarioService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/usuarios")
@PreAuthorize("hasRole('ADMIN')")
public class UsuarioController {
    private final UsuarioService service;
    public UsuarioController(UsuarioService service) { this.service = service; }
    @GetMapping public List<UsuarioResponse> listar() { return service.listar(); }
    @GetMapping("/{id}") public UsuarioResponse buscar(@PathVariable("id") Long id) { return service.buscar(id); }
    @PostMapping public ResponseEntity<UsuarioResponse> criar(@RequestBody UsuarioRequest dados) {
        return ResponseEntity.status(201).body(service.criar(dados));
    }
    @PutMapping("/{id}") public UsuarioResponse atualizar(@PathVariable("id") Long id, @RequestBody UsuarioRequest dados) { return service.atualizar(id, dados); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> desativar(@PathVariable("id") Long id) {
        service.desativar(id); return ResponseEntity.noContent().build();
    }
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String,String>> erro(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("erro", e.getReason() == null ? "Falha na operação." : e.getReason()));
    }
}
