package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.DashboardService;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import br.com.pizzariapdv.dto.DashboardResponse;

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
    public DashboardResponse dashboard(

            @RequestParam(name = "dataInicial", required = false)
            @DateTimeFormat(
                    iso = DateTimeFormat.ISO.DATE)
            LocalDate dataInicial,

            @RequestParam(name = "dataFinal", required = false)
            @DateTimeFormat(
                    iso = DateTimeFormat.ISO.DATE)
            LocalDate dataFinal) {

        return dashboardService.dashboard(empresaAtual.idObrigatorio(), dataInicial, dataFinal);
    }
}
