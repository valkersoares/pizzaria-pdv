package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Sabor;
import br.com.pizzariapdv.repository.SaborRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/sabores")
public class SaborController {

    private final SaborRepository repository;

    public SaborController(SaborRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Sabor> listar(@RequestParam(required = false) Long empresaId) {
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Sabor> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Sabor sabor) {
        if (sabor.getEmpresaId() == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe o empresaId."));
        }
        if (repository.existsByEmpresaIdAndNome(sabor.getEmpresaId(), sabor.getNome())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Ja existe um sabor com esse nome nesta empresa."));
        }
        sabor.setId(null);
        return ResponseEntity.ok(repository.save(sabor));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Sabor> atualizar(@PathVariable Long id, @RequestBody Sabor dados) {
        return repository.findById(id).map(sabor -> {
            sabor.setEmpresaId(dados.getEmpresaId());
            sabor.setNome(dados.getNome());
            sabor.setDescricao(dados.getDescricao());
            if (dados.getAtivo() != null) sabor.setAtivo(dados.getAtivo());
            return ResponseEntity.ok(repository.save(sabor));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        return repository.findById(id).map(sabor -> {
            sabor.setAtivo(false);
            repository.save(sabor);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
