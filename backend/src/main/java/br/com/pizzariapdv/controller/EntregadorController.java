package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.EntregadorEntrada;
import br.com.pizzariapdv.dto.EntregadorResposta;
import br.com.pizzariapdv.service.EntregadorService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/entregadores")
public class EntregadorController {
    private final EntregadorService service;

    public EntregadorController(EntregadorService service) {
        this.service = service;
    }

    @GetMapping
    public List<EntregadorResposta> listar(@RequestParam(name = "somenteAtivos", defaultValue = "false") boolean somenteAtivos) {
        return service.listar(somenteAtivos);
    }

    @GetMapping("/{id}")
    public ResponseEntity<EntregadorResposta> buscar(@PathVariable("id") Long id) {
        return ResponseEntity.ok(service.buscar(id));
    }

    @PostMapping
    public EntregadorResposta criar(@RequestBody EntregadorEntrada dados) {
        return service.criar(dados);
    }

    @PutMapping("/{id}")
    public ResponseEntity<EntregadorResposta> atualizar(@PathVariable("id") Long id, @RequestBody EntregadorEntrada dados) {
        return ResponseEntity.ok(service.atualizar(id, dados));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable("id") Long id) {
        service.desativar(id);
        return ResponseEntity.noContent().build();
    }
}
