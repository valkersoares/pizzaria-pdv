package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.ConferenciaTurno;
import br.com.pizzariapdv.service.ConferenciaTurnoService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auditoria/turnos")
public class ConferenciaTurnoController {
    private final ConferenciaTurnoService service;

    public ConferenciaTurnoController(ConferenciaTurnoService service) { this.service = service; }

    @GetMapping("/{id}")
    public ResponseEntity<ConferenciaTurno> consultar(@PathVariable("id") Long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.consultar(id));
    }
}
