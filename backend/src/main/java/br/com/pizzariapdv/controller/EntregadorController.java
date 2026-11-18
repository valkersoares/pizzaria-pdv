package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Entregador;
import br.com.pizzariapdv.repository.EntregadorRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/entregadores")
public class EntregadorController {

    private final EntregadorRepository repository;

    public EntregadorController(EntregadorRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Entregador> listar(@RequestParam(required = false) Long empresaId) {
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Entregador> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public Entregador criar(@RequestBody Entregador entregador) {
        entregador.setId(null);
        return repository.save(entregador);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Entregador> atualizar(@PathVariable Long id, @RequestBody Entregador dados) {
        return repository.findById(id).map(entregador -> {
            entregador.setEmpresaId(dados.getEmpresaId());
            entregador.setNome(dados.getNome());
            entregador.setTelefone(dados.getTelefone());
            entregador.setVeiculo(dados.getVeiculo());
            if (dados.getAtivo() != null) entregador.setAtivo(dados.getAtivo());
            return ResponseEntity.ok(repository.save(entregador));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        return repository.findById(id).map(entregador -> {
            entregador.setAtivo(false);
            repository.save(entregador);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
