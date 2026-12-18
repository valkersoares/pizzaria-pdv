package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.SaborRequest;
import br.com.pizzariapdv.dto.SaborResponse;
import jakarta.validation.Valid;
import br.com.pizzariapdv.service.SaborService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/sabores")
public class SaborController {
    private final SaborService service;
    public SaborController(SaborService service) { this.service = service; }
    @GetMapping
    public List<SaborResponse> listar(@RequestParam(name = "empresaId", required = false) Long empresaId) { return service.listar().stream().map(SaborResponse::de).toList(); }
    @GetMapping("/{id}")
    public ResponseEntity<SaborResponse> buscar(@PathVariable("id") Long id) { return ResponseEntity.of(service.buscar(id).map(SaborResponse::de)); }
    @PostMapping
    public ResponseEntity<?> criar(@Valid @RequestBody SaborRequest sabor) {
        var criado = service.criar(sabor);
        if (criado.isEmpty()) return ResponseEntity.badRequest().body(Map.of("erro", "Ja existe um sabor com esse nome nesta empresa."));
        return ResponseEntity.ok(SaborResponse.de(criado.get()));
    }
    @PutMapping("/{id}")
    public ResponseEntity<SaborResponse> atualizar(@PathVariable("id") Long id, @Valid @RequestBody SaborRequest dados) { return ResponseEntity.of(service.atualizar(id, dados).map(SaborResponse::de)); }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable("id") Long id) {
        if (!service.desativar(id)) return ResponseEntity.notFound().build();
        return ResponseEntity.noContent().build();
    }
}
