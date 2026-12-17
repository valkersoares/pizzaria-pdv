package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.service.ResumoService;
import br.com.pizzariapdv.dto.ResumoPedidoResponse;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/resumo")
public class ResumoController {

    private final ResumoService service;

    public ResumoController(ResumoService service) {
        this.service = service;
    }

    @GetMapping("/dia")
    public Map<String, Object> dia(
            @RequestParam(name = "data", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {
        return service.dia(data);
    }

    @GetMapping("/fechadas")
    public List<ResumoPedidoResponse> fechadas(
            @RequestParam(name = "data", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {
        return service.fechadas(data);
    }

    @GetMapping("/retirada")
    public List<ResumoPedidoResponse> retirada() {
        return service.retirada();
    }
}
