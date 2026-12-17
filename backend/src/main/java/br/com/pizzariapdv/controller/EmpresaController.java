package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.EmpresaRequest;
import br.com.pizzariapdv.dto.EmpresaResposta;
import br.com.pizzariapdv.service.EmpresaService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/empresas")
public class EmpresaController {
    private final EmpresaService service;

    public EmpresaController(EmpresaService service) {
        this.service = service;
    }

    @GetMapping
    public List<EmpresaResposta> listar() {
        return service.atual().stream().toList();
    }

    @GetMapping("/atual")
    public ResponseEntity<EmpresaResposta> atual() {
        return ResponseEntity.of(service.atual());
    }

    @PutMapping("/atual")
    public ResponseEntity<EmpresaResposta> atualizar(@Valid @RequestBody EmpresaRequest dados) {
        return ResponseEntity.of(service.atualizar(dados));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EmpresaResposta cadastrar(@Valid @RequestBody EmpresaRequest dados) {
        return service.cadastrar(dados);
    }
}
