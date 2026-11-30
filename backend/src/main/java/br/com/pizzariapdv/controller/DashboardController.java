package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.DashboardService;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.Map;

// =====================================================
// PIZZARIA PDV PRO - DASHBOARD GERENCIAL
// =====================================================

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;
    private final EmpresaAtual empresaAtual;

    public DashboardController(
            DashboardService dashboardService,
            EmpresaAtual empresaAtual) {

        this.dashboardService = dashboardService;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // CONSULTA DO DASHBOARD POR PERIODO
    // =====================================================

    @GetMapping
    public Map<String, Object> dashboard(

            @RequestParam(required = false)
            @DateTimeFormat(
                    iso = DateTimeFormat.ISO.DATE)
            LocalDate dataInicial,

            @RequestParam(required = false)
            @DateTimeFormat(
                    iso = DateTimeFormat.ISO.DATE)
            LocalDate dataFinal) {

        // Identifica a empresa do usuario autenticado.

        Long empresaId = empresaAtual.idObrigatorio();

        // Consulta padrao quando nenhuma data for informada.

        if (dataInicial == null && dataFinal == null) {

            return dashboardService.dashboard(empresaId);
        }

        // Consulta personalizada por intervalo de datas.

        return dashboardService.dashboard(
                empresaId,
                dataInicial,
                dataFinal);
    }
}