package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.CaixaRequest;
import br.com.pizzariapdv.dto.CaixaResponse;
import br.com.pizzariapdv.mapper.CaixaMapper;
import com.fasterxml.jackson.databind.JsonNode;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.CaixaService;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.server.ResponseStatusException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/caixa")
public class CaixaController {

    private static final Logger LOG = LoggerFactory.getLogger(CaixaController.class);

    private final CaixaService caixaService;
    private final EmpresaAtual empresaAtual;

    public CaixaController(CaixaService caixaService, EmpresaAtual empresaAtual) {
        this.caixaService = caixaService;
        this.empresaAtual = empresaAtual;
    }

    @GetMapping("/turno")
    public Map<String, Object> turno() {
        return CaixaMapper.turno(caixaService.turnoAberto(empresaAtual.idObrigatorio()));
    }

    @GetMapping
    public List<CaixaResponse> listar() {
        return caixaService.listarMovimentacoes();
    }

    @PostMapping("/abrir")
    public CaixaResponse.Registro abrir(@RequestBody JsonNode corpo) {
        CaixaRequest dados = CaixaMapper.ler(corpo, "valor");
        return CaixaMapper.registro(caixaService.abrir(empresaAtual.idObrigatorio(),
                empresaAtual.usuarioId(), dados.valor(), dados.descricao()), "Caixa aberto com sucesso");
    }

    @PostMapping("/sangria")
    public CaixaResponse.Registro sangria(@RequestBody JsonNode corpo) {
        CaixaRequest dados = CaixaMapper.ler(corpo, "valor");
        return CaixaMapper.registro(caixaService.sangria(empresaAtual.idObrigatorio(),
                empresaAtual.usuarioId(), dados.valor(), dados.descricao()), "Sangria registrada");
    }

    @PostMapping("/suprimento")
    public CaixaResponse.Registro suprimento(@RequestBody JsonNode corpo) {
        CaixaRequest dados = CaixaMapper.ler(corpo, "valor");
        return CaixaMapper.registro(caixaService.suprimento(empresaAtual.idObrigatorio(),
                empresaAtual.usuarioId(), dados.valor(), dados.descricao()), "Suprimento registrado");
    }

    @PostMapping("/fechar")
    public Map<String, Object> fechar(@RequestBody JsonNode corpo) {
        CaixaRequest dados = CaixaMapper.ler(corpo, "valorInformado");
        return caixaService.fechar(empresaAtual.idObrigatorio(), empresaAtual.usuarioId(),
                dados.valor(), dados.descricao());
    }

    @GetMapping("/saldo")
    public Map<String, Object> saldo() {
        return caixaService.composicaoGaveta(empresaAtual.idObrigatorio());
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<?> tratarErroOperacional(ResponseStatusException e) {
        if (e.getStatusCode().is5xxServerError()) {
            return tratarErroInterno(e);
        }
        return ResponseEntity.status(e.getStatusCode()).body(Map.of(
                "erro", e.getReason() == null ? "Operacao nao permitida." : e.getReason()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<?> tratarCorpoInvalido(HttpMessageNotReadableException e) {
        return ResponseEntity.badRequest().body(Map.of("erro", "Corpo da requisicao invalido."));
    }

    @ExceptionHandler(org.springframework.security.access.AccessDeniedException.class)
    public ResponseEntity<?> tratarAcessoNegado() {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("erro", "Acesso negado."));
    }

    @ExceptionHandler(org.springframework.security.core.AuthenticationException.class)
    public ResponseEntity<?> tratarAutenticacao() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("erro", "Autenticacao necessaria."));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<?> tratarErroInterno(RuntimeException e) {
        LOG.error("Falha interna na operacao de caixa", e);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("erro", "Nao foi possivel concluir a operacao de caixa."));
    }
}
