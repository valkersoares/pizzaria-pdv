package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.CategoriaRequest;
import br.com.pizzariapdv.dto.CategoriaResponse;
import br.com.pizzariapdv.service.CategoriaService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/categorias")
public class CategoriaController {
    private final CategoriaService service;

    public CategoriaController(CategoriaService service) {
        this.service = service;
    }

    @GetMapping
    public List<CategoriaResponse> listar() {
        return service.listar();
    }

    @GetMapping("/{id}")
    public ResponseEntity<CategoriaResponse> buscar(@PathVariable("id") Long id) {
        return ResponseEntity.of(service.buscar(id));
    }

    @PostMapping
    public CategoriaResponse criar(@RequestBody CategoriaRequest dados) {
        return service.criar(dados);
    }

    @PutMapping("/{id}")
    public ResponseEntity<CategoriaResponse> atualizar(@PathVariable("id") Long id,
                                                       @RequestBody CategoriaRequest dados) {
        return ResponseEntity.of(service.atualizar(id, dados));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable("id") Long id) {
        if (!service.desativar(id)) return ResponseEntity.notFound().build();
        return ResponseEntity.noContent().build();
    }
}
