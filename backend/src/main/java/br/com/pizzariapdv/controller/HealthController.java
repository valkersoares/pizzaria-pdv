package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.service.ProntidaoService;
import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {
    private final ProntidaoService prontidao;

    public HealthController(ProntidaoService prontidao) {
        this.prontidao = prontidao;
    }

    @GetMapping("/api/health")
    public Map<String, String> health() {
        return Map.of("sistema", "PIZZARIA PDV PRO", "status", "online");
    }

    @GetMapping("/api/health/ready")
    public ResponseEntity<Map<String, String>> ready() {
        boolean pronto = prontidao.bancoDisponivel();
        return ResponseEntity.status(pronto ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
                .cacheControl(CacheControl.noStore())
                .body(Map.of("status", pronto ? "pronto" : "indisponivel"));
    }
}
