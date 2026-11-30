package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.CaixaService;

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

    private final CaixaService caixaService;
    private final EmpresaAtual empresaAtual;

    public RelatorioController(
            CaixaService caixaService,
            EmpresaAtual empresaAtual) {

        this.caixaService = caixaService;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // RELATORIO FINANCEIRO DE VENDAS
    // =====================================================

    @GetMapping("/vendas")
    public Map<String, Object> vendas(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {

        Long empresaId =
                empresaAtual.idObrigatorio();

        LocalDate dia =
                validarData(data, true);

        return caixaService.relatorioDoDia(
                empresaId,
                dia);
    }

    // =====================================================
    // TICKET MEDIO
    // =====================================================

    @GetMapping("/ticket-medio")
    public Map<String, Object> ticketMedio(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {

        Long empresaId =
                empresaAtual.idObrigatorio();

        LocalDate dia =
                validarData(data, true);

        Map<String, Object> relatorio =
                caixaService.relatorioDoDia(
                        empresaId,
                        dia);

        Map<String, Object> resultado =
                new LinkedHashMap<>();

        resultado.put(
                "data",
                relatorio.get("data"));

        resultado.put(
                "ticketMedio",
                relatorio.get("ticketMedio"));

        resultado.put(
                "quantidadeVendas",
                relatorio.get("quantidadeVendas"));

        resultado.put(
                "faturamentoBruto",
                relatorio.get("faturamentoBruto"));

        resultado.put(
                "faturamentoLiquido",
                relatorio.get("faturamentoLiquido"));

        resultado.put(
                "totalEstornos",
                relatorio.get("totalEstornos"));

        resultado.put(
                "quantidadePedidosEstornados",
                relatorio.get("quantidadePedidosEstornados"));

        resultado.put(
                "criterio",
                "Faturamento bruto dividido pela "
                + "quantidade de pedidos com recebimentos.");

        return resultado;
    }

    // =====================================================
    // RANKING DE PRODUTOS MAIS VENDIDOS
    // =====================================================

    @GetMapping("/mais-vendidos")
    public List<Map<String, Object>> maisVendidos(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {

        Long empresaId =
                empresaAtual.idObrigatorio();

        LocalDate dia =
                validarData(data, false);

        return caixaService.maisVendidos(
                empresaId,
                dia);
    }

    // =====================================================
    // RESUMO FINANCEIRO CONSOLIDADO DO DIA
    // =====================================================

    @GetMapping("/resumo")
    public Map<String, Object> resumo(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {

        Long empresaId =
                empresaAtual.idObrigatorio();

        LocalDate dia =
                validarData(data, true);

        Map<String, Object> relatorio =
                caixaService.relatorioDoDia(
                        empresaId,
                        dia);

        Map<String, Object> resultado =
                new LinkedHashMap<>(relatorio);

        resultado.put(
                "maisVendidos",
                caixaService.maisVendidos(
                        empresaId,
                        dia));

        resultado.put(
                "regimeFinanceiro",
                "CAIXA");

        return resultado;
    }

    // =====================================================
    // VALIDACAO DE DATA
    // =====================================================

    private LocalDate validarData(
            LocalDate data,
            boolean usarHojeComoPadrao) {

        if (data == null) {

            return usarHojeComoPadrao
                    ? LocalDate.now()
                    : null;
        }

        if (data.isAfter(LocalDate.now())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Nao e permitido consultar datas futuras.");
        }

        return data;
    }

    // =====================================================
    // TRATAMENTO DE ERROS OPERACIONAIS
    // =====================================================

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