package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.CaixaService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/relatorios")
public class RelatorioController {

    private final CaixaService caixaService;
    private final EmpresaAtual empresaAtual;

    public RelatorioController(CaixaService caixaService, EmpresaAtual empresaAtual) {
        this.caixaService = caixaService;
        this.empresaAtual = empresaAtual;
    }

    /** GET /api/relatorios/vendas?data=2026-11-17 — sem data, usa o dia de hoje. */
    @GetMapping("/vendas")
    public Map<String, Object> vendas(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        return caixaService.relatorioDoDia(empresaAtual.idObrigatorio(), data);
    }

    /** GET /api/relatorios/ticket-medio */
    @GetMapping("/ticket-medio")
    public Map<String, Object> ticketMedio(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        Map<String, Object> r = caixaService.relatorioDoDia(empresaAtual.idObrigatorio(), data);
        return Map.of("data", r.get("data"), "ticketMedio", r.get("ticketMedio"),
                "quantidadeVendas", r.get("quantidadeVendas"));
    }

    /** GET /api/relatorios/mais-vendidos?data=2026-11-17 */
    @GetMapping("/mais-vendidos")
    public List<Map<String, Object>> maisVendidos(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        return caixaService.maisVendidos(empresaAtual.idObrigatorio(), data);
    }
}
