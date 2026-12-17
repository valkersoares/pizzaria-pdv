package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.AdicionalRequest;
import br.com.pizzariapdv.dto.AdicionalResponse;
import br.com.pizzariapdv.service.AdicionalService;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/adicionais")
public class AdicionalController {
    private final AdicionalService service;

    public AdicionalController(AdicionalService service) {
        this.service = service;
    }

    @GetMapping
    public List<AdicionalResponse> listar(@RequestParam(name = "tipo", required = false) String tipo,
                                         @RequestParam(name = "ativo", required = false) Boolean ativo,
                                         @RequestParam(name = "busca", required = false) String busca) {
        return service.listar(tipo, ativo, busca);
    }

    @GetMapping("/ativos")
    public List<AdicionalResponse> listarAtivos(@RequestParam(name = "tipo", required = false) String tipo) {
        return service.listarAtivos(tipo);
    }

    @GetMapping("/resumo")
    public Map<String, Long> resumo() { return service.resumo(); }

    @GetMapping("/{id}")
    public ResponseEntity<AdicionalResponse> buscar(@PathVariable("id") Long id) {
        return ResponseEntity.of(service.buscar(id));
    }

    @PostMapping
    public AdicionalResponse criar(@RequestBody AdicionalRequest dados) {
        return service.criar(dados);
    }

    @PutMapping("/{id}")
    public ResponseEntity<AdicionalResponse> atualizar(@PathVariable("id") Long id, @RequestBody AdicionalRequest dados) {
        return ResponseEntity.of(service.atualizar(id, dados));
    }

    public record DadosStatus(Boolean ativo) {}

    @PatchMapping("/{id}/status")
    public ResponseEntity<AdicionalResponse> alterarStatus(@PathVariable("id") Long id, @RequestBody DadosStatus dados) {
        return ResponseEntity.of(service.alterarStatus(id, dados.ativo()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable("id") Long id) {
        if (!service.desativar(id)) return ResponseEntity.notFound().build();
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(AdicionalService.DadosInvalidos.class)
    public ResponseEntity<Map<String, String>> erro(AdicionalService.DadosInvalidos e) {
        return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
    }
}
