package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.HistoricoAuditoria;
import br.com.pizzariapdv.dto.FiltroAuditoria;
import br.com.pizzariapdv.service.HistoricoAuditoriaService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auditoria")
public class HistoricoAuditoriaController {
    private final HistoricoAuditoriaService service;

    public HistoricoAuditoriaController(HistoricoAuditoriaService service) {
        this.service = service;
    }

    @GetMapping("/{tipo}")
    public ResponseEntity<HistoricoAuditoria<?>> consultar(@PathVariable("tipo") String tipo, @ModelAttribute FiltroAuditoria filtro,
            @RequestParam(name = "pagina", defaultValue = "0") int pagina,
            @RequestParam(name = "tamanho", defaultValue = "30") int tamanho) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(service.consultar(tipo, pagina, tamanho, filtro));
    }
}
