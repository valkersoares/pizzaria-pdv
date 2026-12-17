package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.RelatorioPeriodo;
import br.com.pizzariapdv.service.RelatorioPeriodoService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.format.annotation.DateTimeFormat;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/relatorios/periodo")
public class RelatorioPeriodoController {
    private final RelatorioPeriodoService service;
    public RelatorioPeriodoController(RelatorioPeriodoService service) { this.service=service; }

    @GetMapping
    public ResponseEntity<RelatorioPeriodo> consultar(
            @RequestParam("inicio") @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam("fim") @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate fim) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.consultar(inicio,fim));
    }
}
