package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Categoria;
import br.com.pizzariapdv.repository.CategoriaRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categorias")
public class CategoriaController {

    private final CategoriaRepository repository;

    public CategoriaController(CategoriaRepository repository) {
        this.repository = repository;
    }

    // GET /api/categorias            -> todas
    // GET /api/categorias?empresaId=1 -> filtradas por empresa
    @GetMapping
    public List<Categoria> listar(@RequestParam(required = false) Long empresaId) {
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Categoria> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public Categoria criar(@RequestBody Categoria categoria) {
        categoria.setId(null);
        return repository.save(categoria);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Categoria> atualizar(@PathVariable Long id, @RequestBody Categoria dados) {
        return repository.findById(id).map(categoria -> {
            categoria.setEmpresaId(dados.getEmpresaId());
            categoria.setNome(dados.getNome());
            categoria.setDescricao(dados.getDescricao());
            if (dados.getAtivo() != null) categoria.setAtivo(dados.getAtivo());
            return ResponseEntity.ok(repository.save(categoria));
        }).orElse(ResponseEntity.notFound().build());
    }

    // Desativa em vez de apagar, para não quebrar produtos vinculados.
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        return repository.findById(id).map(categoria -> {
            categoria.setAtivo(false);
            repository.save(categoria);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
