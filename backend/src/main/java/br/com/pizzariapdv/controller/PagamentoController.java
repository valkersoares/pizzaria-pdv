package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.PagamentoService;
import br.com.pizzariapdv.service.EstornoService;

import com.fasterxml.jackson.annotation.JsonAlias;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.Authentication;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/pagamentos")
public class PagamentoController {

    private static final Logger log =
            LoggerFactory.getLogger(PagamentoController.class);

    private final PagamentoService pagamentoService;
    private final EstornoService estornoService;
    private final EmpresaAtual empresaAtual;

    public PagamentoController(
            PagamentoService pagamentoService,
            EstornoService estornoService,
            EmpresaAtual empresaAtual) {

        this.pagamentoService = pagamentoService;
        this.estornoService = estornoService;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // DTOs DE ENTRADA
    // =====================================================

    public record RequisicaoPagamento(

            Long pedidoId,

            String forma,

            BigDecimal valor,

            @JsonAlias("recebido")
            BigDecimal valorRecebido) {
    }

    public record ItemPagamento(

            String forma,

            BigDecimal valor,

            @JsonAlias("recebido")
            BigDecimal valorRecebido) {
    }

    public record RequisicaoPagamentoCombinado(

            Long pedidoId,

            List<ItemPagamento> pagamentos) {
    }

    public record RequisicaoEstorno(

            String motivo) {
    }

    // =====================================================
    // LISTAGEM DE PAGAMENTOS
    // GET /api/pagamentos
    // =====================================================

    @GetMapping
    public List<Pagamento> listar(
            @RequestParam(required = false) Long pedidoId) {

        Long empresaId = empresaAtual.idObrigatorio();

        if (pedidoId != null) {
            validarPedidoId(pedidoId);
        }

        return pagamentoService.listar(
                empresaId,
                pedidoId);
    }

    // =====================================================
    // PAGAMENTO UNICO
    // POST /api/pagamentos
    // =====================================================

    @PostMapping
    public ResponseEntity<Map<String, Object>> registrar(
            @RequestBody RequisicaoPagamento dados) {

        Long empresaId = empresaAtual.idObrigatorio();

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados do pagamento.");
        }

        validarPedidoId(dados.pedidoId());

        validarForma(dados.forma());

        Map<String, Object> resultado =
                pagamentoService.registrarPagamento(
                        empresaId,
                        dados.pedidoId(),
                        dados.forma(),
                        dados.valor(),
                        dados.valorRecebido());

        return ResponseEntity.ok(resultado);
    }

    // =====================================================
    // PAGAMENTO COMBINADO
    // POST /api/pagamentos/combinado
    // =====================================================

    @PostMapping("/combinado")
    public ResponseEntity<Map<String, Object>> registrarCombinado(
            @RequestBody RequisicaoPagamentoCombinado dados) {

        Long empresaId = empresaAtual.idObrigatorio();

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados do pagamento.");
        }

        validarPedidoId(dados.pedidoId());

        if (dados.pagamentos() == null
                || dados.pagamentos().isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os pagamentos.");
        }

        List<PagamentoService.DadosPagamento> pagamentos =
                new ArrayList<>();

        for (ItemPagamento item : dados.pagamentos()) {

            if (item == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Existe um pagamento invalido na lista.");
            }

            validarForma(item.forma());

            if (item.valor() == null
                    || item.valor().signum() <= 0) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Informe um valor positivo para cada pagamento.");
            }

            pagamentos.add(
                    new PagamentoService.DadosPagamento(
                            item.forma(),
                            item.valor(),
                            item.valorRecebido()));
        }

        Map<String, Object> resultado =
                pagamentoService.registrarPagamentoCombinado(
                        empresaId,
                        dados.pedidoId(),
                        pagamentos);

        return ResponseEntity.ok(resultado);
    }

    // =====================================================
    // ESTORNO FINANCEIRO
    // POST /api/pagamentos/{pedidoId}/estornar
    // =====================================================

    @PostMapping("/{pedidoId}/estornar")
    public ResponseEntity<Map<String, Object>> estornar(

            @PathVariable Long pedidoId,

            @RequestBody(required = false)
            RequisicaoEstorno dados,

            Authentication authentication) {

        validarPermissaoEstorno(authentication);

        Long empresaId = empresaAtual.idObrigatorio();

        validarPedidoId(pedidoId);

        if (dados == null
                || dados.motivo() == null
                || dados.motivo().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o motivo do estorno.");
        }

        String motivo = dados.motivo().trim();

        if (motivo.length() > 500) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O motivo deve possuir no maximo 500 caracteres.");
        }

        Map<String, Object> resultado =
                estornoService.estornarPedido(
                        empresaId,
                        pedidoId,
                        motivo);

        return ResponseEntity.ok(resultado);
    }

    // =====================================================
    // VALIDACAO DO PEDIDO
    // =====================================================

    private void validarPedidoId(Long pedidoId) {

        if (pedidoId == null || pedidoId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe um pedidoId valido.");
        }
    }

    // =====================================================
    // VALIDACAO DA FORMA DE PAGAMENTO
    // =====================================================

    private void validarForma(String forma) {

        if (forma == null || forma.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe a forma de pagamento.");
        }
    }

    // =====================================================
    // CONTROLE DE PERMISSAO PARA ESTORNOS
    // =====================================================

    private void validarPermissaoEstorno(
            Authentication authentication) {

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Usuario nao autenticado.");
        }

        boolean autorizado =
                authentication.getAuthorities()
                        .stream()
                        .anyMatch(authority ->
                                "ROLE_ADMIN".equals(
                                        authority.getAuthority())

                                || "ROLE_GERENTE".equals(
                                        authority.getAuthority()));

        if (!autorizado) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Somente administradores e gerentes "
                    + "podem realizar estornos.");
        }
    }

    // =====================================================
    // TRATAMENTO DE ERROS OPERACIONAIS
    // =====================================================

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