package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Mesa;
import br.com.pizzariapdv.repository.MesaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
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
    private final EmpresaAtual empresaAtual;

    public MesaController(MesaRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    // A empresa vem do login; o status continua opcional.
    @GetMapping
    public List<Mesa> listar(@RequestParam(required = false) String status) {
        Long empresa = empresaAtual.idObrigatorio();
        if (status != null) {
            return repository.findByEmpresaIdAndStatus(empresa, status.toUpperCase());
        }
        return repository.findByEmpresaId(empresa);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Mesa> buscar(@PathVariable Long id) {
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(m -> empresa.equals(m.getEmpresaId()))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Mesa mesa) {
        if (!statusValido(mesa.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Status inválido. Use LIVRE, OCUPADA ou RESERVADA."));
        }
        Long empresa = empresaAtual.idObrigatorio();
        mesa.setEmpresaId(empresa);

        boolean duplicada = !repository.findByEmpresaIdAndNumero(empresa, mesa.getNumero()).isEmpty();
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
        Long empresa = empresaAtual.idObrigatorio();

        // Se mudou o numero, confere se nao ficou duplicado.
        boolean numeroMudou = dados.getNumero() != null && !dados.getNumero().equals(
                repository.findById(id).map(Mesa::getNumero).orElse(null));
        if (numeroMudou) {
            boolean duplicada = repository.findByEmpresaIdAndNumero(empresa, dados.getNumero())
                    .stream().anyMatch(m -> !m.getId().equals(id));
            if (duplicada) {
                return ResponseEntity.badRequest()
                        .body(Map.of("erro", "Já existe uma mesa com esse número nesta empresa."));
            }
        }

        return repository.findById(id)
                .filter(m -> empresa.equals(m.getEmpresaId()))
                .map(mesa -> {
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
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(m -> empresa.equals(m.getEmpresaId()))
                .map(mesa -> {
                    mesa.setStatus(novo.toUpperCase());
                    return ResponseEntity.ok(repository.save(mesa));
                }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> apagar(@PathVariable Long id) {
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(m -> empresa.equals(m.getEmpresaId()))
                .map(mesa -> {
                    repository.deleteById(id);
                    return ResponseEntity.noContent().<Void>build();
                }).orElse(ResponseEntity.notFound().build());
    }

    private boolean statusValido(String status) {
        return status != null && STATUS_VALIDOS.contains(status.toUpperCase());
    }
}
