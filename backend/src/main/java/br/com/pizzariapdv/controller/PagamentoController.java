package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.PagamentoRequest.*;
import br.com.pizzariapdv.dto.PagamentoResponse;
import br.com.pizzariapdv.service.RecebimentoService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/pagamentos")
public class PagamentoController {

    private static final Logger log =
            LoggerFactory.getLogger(PagamentoController.class);

    private final RecebimentoService service;

    public PagamentoController(RecebimentoService service) {
        this.service = service;
    }

    @GetMapping
    public List<PagamentoResponse> listar(
            @RequestParam(name = "pedidoId", required = false) Long pedidoId) {
        return service.listar(pedidoId);
    }

    @PostMapping
    public Map<String, Object> registrar(
            @RequestBody RequisicaoPagamento dados) {
        return service.registrar(dados);
    }

    @PostMapping("/combinado")
    public Map<String, Object> registrarCombinado(
            @RequestBody RequisicaoPagamentoCombinado dados) {
        return service.registrarCombinado(dados);
    }

    @PostMapping("/{pedidoId}/estornar")
    public Map<String, Object> estornar(

            @PathVariable("pedidoId") Long pedidoId,

            @RequestBody(required = false)
            RequisicaoEstorno dados,

            Authentication authentication) {
        return service.estornar(pedidoId, dados, authentication);
    }

    @GetMapping("/pedido/{pedidoId}/resumo")
    public Map<String, Object> resumo(@PathVariable("pedidoId") Long pedidoId) {
        return service.resumo(pedidoId);
    }

    @PostMapping("/parcial")
    public Map<String, Object> registrarParcial(
            @RequestBody RequisicaoRecebimento dados) {
        return service.registrarParcial(dados);
    }

    @PostMapping("/quitacao")
    public Map<String, Object> quitar(
            @RequestBody RequisicaoRecebimento dados) {
        return service.quitar(dados);
    }

    @PostMapping("/estorno/parcial")
    public Map<String, Object> estornarParcial(
            @RequestBody RequisicaoEstornoParcial dados,
            Authentication authentication) {
        return service.estornarParcial(dados, authentication);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> tratarErro(
            ResponseStatusException exception) {

        boolean erroInterno =
                exception.getStatusCode().is5xxServerError();

        if (erroInterno) {

            log.error(
                    "Falha interna no modulo de pagamentos.",
                    exception);
        }

        String mensagem = erroInterno
                ? "Nao foi possivel concluir a operacao financeira."
                : exception.getReason();

        if (mensagem == null || mensagem.isBlank()) {

            mensagem =
                    "Nao foi possivel concluir a operacao.";
        }

        return ResponseEntity
                .status(exception.getStatusCode())
                .body(Map.of(
                        "erro", mensagem,
                        "status", exception.getStatusCode().value()));
    }

    // =====================================================
    // TRATAMENTO DE JSON INVALIDO
    // =====================================================

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> tratarJsonInvalido(
            HttpMessageNotReadableException exception) {

        return ResponseEntity
                .badRequest()
                .body(Map.of(
                        "erro", "Dados de pagamento invalidos.",
                        "status", 400));
    }

    // =====================================================
    // TRATAMENTO DE PARAMETROS INVALIDOS
    // =====================================================

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Map<String, Object>> tratarParametroInvalido(
            MethodArgumentTypeMismatchException exception) {

        return ResponseEntity
                .badRequest()
                .body(Map.of(
                        "erro", "Parametro informado invalido.",
                        "status", 400));
    }
}
