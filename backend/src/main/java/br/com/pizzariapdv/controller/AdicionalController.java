package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Adicional;
import br.com.pizzariapdv.repository.AdicionalRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/adicionais")
public class AdicionalController {

    private static final Set<String> TIPOS_VALIDOS = Set.of("BORDA", "COMPLEMENTO");

    private final AdicionalRepository repository;

    public AdicionalController(AdicionalRepository repository) {
        this.repository = repository;
    }

    // GET /api/adicionais
    // GET /api/adicionais?empresaId=1&tipo=BORDA
    @GetMapping
    public List<Adicional> listar(@RequestParam(required = false) Long empresaId,
                                  @RequestParam(required = false) String tipo) {
        if (empresaId != null && tipo != null) {
            return repository.findByEmpresaIdAndTipo(empresaId, tipo.toUpperCase());
        }
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Adicional> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Adicional adicional) {
        if (adicional.getEmpresaId() == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe o empresaId."));
        }
        if (!tipoValido(adicional.getTipo())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Tipo invalido. Use BORDA ou COMPLEMENTO."));
        }
        if (repository.existsByEmpresaIdAndNome(adicional.getEmpresaId(), adicional.getNome())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Ja existe um adicional com esse nome nesta empresa."));
        }
        adicional.setId(null);
        adicional.setTipo(adicional.getTipo().toUpperCase());
        return ResponseEntity.ok(repository.save(adicional));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> atualizar(@PathVariable Long id, @RequestBody Adicional dados) {
        if (!tipoValido(dados.getTipo())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Tipo invalido. Use BORDA ou COMPLEMENTO."));
        }
        return repository.findById(id).map(adicional -> {
            adicional.setEmpresaId(dados.getEmpresaId());
            adicional.setNome(dados.getNome());
            adicional.setTipo(dados.getTipo().toUpperCase());
            adicional.setPreco(dados.getPreco());
            if (dados.getAtivo() != null) adicional.setAtivo(dados.getAtivo());
            return ResponseEntity.ok(repository.save(adicional));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        return repository.findById(id).map(adicional -> {
            adicional.setAtivo(false);
            repository.save(adicional);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    private boolean tipoValido(String tipo) {
        return tipo != null && TIPOS_VALIDOS.contains(tipo.toUpperCase());
    }
}
