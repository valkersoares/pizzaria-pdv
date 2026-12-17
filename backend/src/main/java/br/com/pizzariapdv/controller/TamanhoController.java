package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.TamanhoRequest;
import br.com.pizzariapdv.dto.TamanhoResponse;
import br.com.pizzariapdv.service.TamanhoService;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tamanhos")
public class TamanhoController {
    private final TamanhoService service;

    public TamanhoController(TamanhoService service) {
        this.service = service;
    }

    @GetMapping
    public List<TamanhoResponse> listar(@RequestParam(name = "ativo", required = false) Boolean ativo,
                                         @RequestParam(name = "busca", required = false) String busca) {
        return service.listar(ativo, busca);
    }

    @GetMapping("/ativos")
    public List<TamanhoResponse> listarAtivos() { return service.listarAtivos(); }

    @GetMapping("/resumo")
    public Map<String, Long> resumo() { return service.resumo(); }

    @GetMapping("/{id}")
    public ResponseEntity<TamanhoResponse> buscar(@PathVariable("id") Long id) {
        return ResponseEntity.of(service.buscar(id));
    }

    @PostMapping
    public TamanhoResponse criar(@RequestBody TamanhoRequest dados) {
        return service.criar(dados);
    }

    @PutMapping("/{id}")
    public ResponseEntity<TamanhoResponse> atualizar(@PathVariable("id") Long id, @RequestBody TamanhoRequest dados) {
        return ResponseEntity.of(service.atualizar(id, dados));
    }

    public record DadosStatus(Boolean ativo) {}

    @PatchMapping("/{id}/status")
    public ResponseEntity<TamanhoResponse> alterarStatus(@PathVariable("id") Long id, @RequestBody DadosStatus dados) {
        return ResponseEntity.of(service.alterarStatus(id, dados.ativo()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable("id") Long id) {
        if (!service.desativar(id)) return ResponseEntity.notFound().build();
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(TamanhoService.DadosInvalidos.class)
    public ResponseEntity<Map<String, String>> erro(TamanhoService.DadosInvalidos e) {
        return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
    }
}
