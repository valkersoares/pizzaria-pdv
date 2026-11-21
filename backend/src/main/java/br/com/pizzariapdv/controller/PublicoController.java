package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.repository.EmpresaRepository;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/publico")
public class PublicoController {

    private final EmpresaRepository empresaRepository;

    public PublicoController(EmpresaRepository empresaRepository) {
        this.empresaRepository = empresaRepository;
    }

    @GetMapping("/empresa")
    public Map<String, Object> empresa() {
        return empresaRepository.findAll().stream()
                .findFirst()
                .<Map<String, Object>>map(e -> Map.of("nome", e.getNome()))
                .orElse(Map.of("nome", "Pizzaria PDV Pro"));
    }
}

