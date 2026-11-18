package br.com.pizzariapdv.controller;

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

    public RelatorioController(CaixaService caixaService) {
        this.caixaService = caixaService;
    }

    /**
     * GET /api/relatorios/vendas?empresaId=1&data=2026-11-17
     * Sem o parametro "data", usa o dia de hoje.
     */
    @GetMapping("/vendas")
    public Map<String, Object> vendas(@RequestParam Long empresaId,
                                      @RequestParam(required = false)
                                      @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        return caixaService.relatorioDoDia(empresaId, data);
    }

    /** GET /api/relatorios/ticket-medio?empresaId=1 */
    @GetMapping("/ticket-medio")
    public Map<String, Object> ticketMedio(@RequestParam Long empresaId,
                                           @RequestParam(required = false)
                                           @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        Map<String, Object> r = caixaService.relatorioDoDia(empresaId, data);
        return Map.of("data", r.get("data"), "ticketMedio", r.get("ticketMedio"),
                "quantidadeVendas", r.get("quantidadeVendas"));
    }

    /**
     * GET /api/relatorios/mais-vendidos?empresaId=1&data=2026-11-17
     *
     * Com "data": ranking daquele dia.
     * Sem "data": ranking de todas as vendas (geral).
     */
    @GetMapping("/mais-vendidos")
    public List<Map<String, Object>> maisVendidos(@RequestParam Long empresaId,
                                                  @RequestParam(required = false)
                                                  @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        return caixaService.maisVendidos(empresaId, data);
    }
}
