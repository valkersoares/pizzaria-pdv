package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Sabor;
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
    public List<Sabor> listar(@RequestParam(name = "empresaId", required = false) Long empresaId) { return service.listar(); }
    @GetMapping("/{id}")
    public ResponseEntity<Sabor> buscar(@PathVariable("id") Long id) { return ResponseEntity.of(service.buscar(id)); }
    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Sabor sabor) {
        var criado = service.criar(sabor);
        if (criado.isEmpty()) return ResponseEntity.badRequest().body(Map.of("erro", "Ja existe um sabor com esse nome nesta empresa."));
        return ResponseEntity.ok(criado.get());
    }
    @PutMapping("/{id}")
    public ResponseEntity<Sabor> atualizar(@PathVariable("id") Long id, @RequestBody Sabor dados) { return ResponseEntity.of(service.atualizar(id, dados)); }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable("id") Long id) {
        if (!service.desativar(id)) return ResponseEntity.notFound().build();
        return ResponseEntity.noContent().build();
    }
}
