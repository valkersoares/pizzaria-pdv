package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.service.PublicoService;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/publico")
public class PublicoController {
    private final PublicoService service;
    public PublicoController(PublicoService service) { this.service = service; }
    @GetMapping("/empresa")
    public Map<String, Object> empresa() { return service.empresa(); }
}
