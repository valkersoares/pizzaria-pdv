package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Mesa;
import br.com.pizzariapdv.repository.MesaRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/mesas")
public class MesaController {

    private static final Set<String> STATUS_VALIDOS = Set.of("LIVRE", "OCUPADA", "RESERVADA");

    private final MesaRepository repository;

    public MesaController(MesaRepository repository) {
        this.repository = repository;
    }

    // GET /api/mesas
    // GET /api/mesas?empresaId=1
    // GET /api/mesas?empresaId=1&status=LIVRE
    @GetMapping
    public List<Mesa> listar(@RequestParam(required = false) Long empresaId,
                             @RequestParam(required = false) String status) {
        if (empresaId != null && status != null) {
            return repository.findByEmpresaIdAndStatus(empresaId, status.toUpperCase());
        }
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Mesa> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Mesa mesa) {
        if (!statusValido(mesa.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Status inválido. Use LIVRE, OCUPADA ou RESERVADA."));
        }
        // Numero de mesa é único por empresa (regra do banco).
        boolean duplicada = repository.findByEmpresaIdAndNumero(mesa.getEmpresaId(), mesa.getNumero())
                .stream().anyMatch(m -> true);
        if (duplicada) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Já existe uma mesa com esse número nesta empresa."));
        }
        mesa.setId(null);
        return ResponseEntity.ok(repository.save(mesa));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> atualizar(@PathVariable Long id, @RequestBody Mesa dados) {
        if (!statusValido(dados.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Status inválido. Use LIVRE, OCUPADA ou RESERVADA."));
        }
        return repository.findById(id).map(mesa -> {
            mesa.setEmpresaId(dados.getEmpresaId());
            mesa.setNumero(dados.getNumero());
            mesa.setCapacidade(dados.getCapacidade());
            mesa.setStatus(dados.getStatus().toUpperCase());
            return ResponseEntity.ok(repository.save(mesa));
        }).orElse(ResponseEntity.notFound().build());
    }

    // Atalho para o PDV: muda só o status da mesa.
    @PatchMapping("/{id}/status")
    public ResponseEntity<?> mudarStatus(@PathVariable Long id, @RequestBody Map<String, String> corpo) {
        String novo = corpo.get("status");
        if (!statusValido(novo)) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Status inválido. Use LIVRE, OCUPADA ou RESERVADA."));
        }
        return repository.findById(id).map(mesa -> {
            mesa.setStatus(novo.toUpperCase());
            return ResponseEntity.ok(repository.save(mesa));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> apagar(@PathVariable Long id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private boolean statusValido(String status) {
        return status != null && STATUS_VALIDOS.contains(status.toUpperCase());
    }
}
