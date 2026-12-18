package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.service.SenhaService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/usuarios")
public class SenhaController {
    private final SenhaService service;
    public SenhaController(SenhaService service) { this.service = service; }
    @PostMapping("/{id}/senha")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> definirSenha(@PathVariable("id") Long id, @RequestBody Map<String, String> corpo) {
        try {
            return ResponseEntity.of(service.definirSenha(id, corpo.get("senha")));
        } catch (SenhaService.SenhaInvalida e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }
}
