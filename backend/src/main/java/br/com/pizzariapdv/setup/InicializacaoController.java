package br.com.pizzariapdv.setup;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/setup")
public class InicializacaoController {

    private final InicializacaoService inicializacaoService;

    public InicializacaoController(InicializacaoService inicializacaoService) {
        this.inicializacaoService = inicializacaoService;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("configurado", inicializacaoService.jaConfigurado());
        return r;
    }

    @PostMapping("/iniciar")
    public ResponseEntity<?> iniciar(@RequestBody Map<String, Object> corpo) {
        try {
            return ResponseEntity.ok(inicializacaoService.configurar(corpo));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("erro", "Nao foi possivel configurar: " + e.getMessage()));
        }
    }
}
