package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.service.RelatorioService;
import br.com.pizzariapdv.dto.TicketMedioResponse;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/relatorios")
public class RelatorioController {

    private static final Logger log =
            LoggerFactory.getLogger(RelatorioController.class);

    private final RelatorioService service;

    public RelatorioController(RelatorioService service) {
        this.service = service;
    }

    @GetMapping("/vendas")
    public Map<String, Object> vendas(
            @RequestParam(name = "data", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {
        return service.vendas(data);
    }

    @GetMapping("/ticket-medio")
    public TicketMedioResponse ticketMedio(
            @RequestParam(name = "data", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {
        return service.ticketMedio(data);
    }

    @GetMapping("/mais-vendidos")
    public List<Map<String, Object>> maisVendidos(
            @RequestParam(name = "data", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {
        return service.maisVendidos(data);
    }

    @GetMapping("/resumo")
    public Map<String, Object> resumo(
            @RequestParam(name = "data", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {
        return service.resumo(data);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> tratarErro(
            ResponseStatusException exception) {

        Map<String, Object> resposta =
                new LinkedHashMap<>();

        boolean erroInterno =
                exception.getStatusCode().is5xxServerError();

        if (erroInterno) {

            log.error(
                    "Falha interna no modulo de relatorios.",
                    exception);
        }

        String mensagem = erroInterno
                ? "Nao foi possivel gerar o relatorio."
                : exception.getReason() == null
                        ? "Operacao nao permitida."
                        : exception.getReason();

        resposta.put("erro", mensagem);

        resposta.put(
                "status",
                exception.getStatusCode().value());

        return ResponseEntity
                .status(exception.getStatusCode())
                .body(resposta);
    }

    // =====================================================
    // TRATAMENTO DE DATAS INVALIDAS
    // =====================================================

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Map<String, Object>> tratarDataInvalida(
            MethodArgumentTypeMismatchException exception) {

        return ResponseEntity
                .badRequest()
                .body(Map.of(
                        "erro",
                        "Parametro invalido. "
                        + "Utilize datas no formato AAAA-MM-DD.",
                        "status",
                        400));
    }

}
