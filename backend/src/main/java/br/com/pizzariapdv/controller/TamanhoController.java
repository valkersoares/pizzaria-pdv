package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Tamanho;
import br.com.pizzariapdv.repository.TamanhoRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tamanhos")
public class TamanhoController {

    private final TamanhoRepository repository;

    public TamanhoController(TamanhoRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Tamanho> listar(@RequestParam(required = false) Long empresaId) {
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Tamanho> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Tamanho tamanho) {
        if (tamanho.getEmpresaId() == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe o empresaId."));
        }
        if (repository.existsByEmpresaIdAndNome(tamanho.getEmpresaId(), tamanho.getNome())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Ja existe um tamanho com esse nome nesta empresa."));
        }
        if (tamanho.getMultiplicador() != null && tamanho.getMultiplicador().compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest().body(Map.of("erro", "O multiplicador deve ser maior que zero."));
        }
        tamanho.setId(null);
        return ResponseEntity.ok(repository.save(tamanho));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Tamanho> atualizar(@PathVariable Long id, @RequestBody Tamanho dados) {
        return repository.findById(id).map(tamanho -> {
            tamanho.setEmpresaId(dados.getEmpresaId());
            tamanho.setNome(dados.getNome());
            tamanho.setFatias(dados.getFatias());
            tamanho.setMultiplicador(dados.getMultiplicador());
            if (dados.getAtivo() != null) tamanho.setAtivo(dados.getAtivo());
            return ResponseEntity.ok(repository.save(tamanho));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        return repository.findById(id).map(tamanho -> {
            tamanho.setAtivo(false);
            repository.save(tamanho);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
