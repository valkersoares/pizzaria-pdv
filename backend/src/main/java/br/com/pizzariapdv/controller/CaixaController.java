package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.MovimentacaoCaixa;
import br.com.pizzariapdv.repository.MovimentacaoCaixaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.CaixaService;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.server.ResponseStatusException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/caixa")
public class CaixaController {

    private static final Logger LOG = LoggerFactory.getLogger(CaixaController.class);

    private final CaixaService caixaService;
    private final MovimentacaoCaixaRepository repository;
    private final EmpresaAtual empresaAtual;

    public CaixaController(CaixaService caixaService,
                           MovimentacaoCaixaRepository repository,
                           EmpresaAtual empresaAtual) {
        this.caixaService = caixaService;
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    /** GET /api/caixa/turno — mostra o turno em aberto da empresa do usuario. */
    @GetMapping("/turno")
    public ResponseEntity<?> turno() {
        MovimentacaoCaixa abertura = caixaService.turnoAberto(empresaAtual.idObrigatorio());
        if (abertura == null) {
            return ResponseEntity.ok(Map.of("turnoAberto", false,
                    "mensagem", "Nenhum turno aberto."));
        }
        return ResponseEntity.ok(Map.of(
                "turnoAberto", true,
                "idAbertura", abertura.getId(),
                "inicio", abertura.getCriadoEm(),
                "valorAbertura", abertura.getValor(),
                "usuarioId", abertura.getUsuarioId() == null ? 0 : abertura.getUsuarioId()
        ));
    }

    /** GET /api/caixa — movimentacoes da empresa do usuario. */
    @GetMapping
    public List<MovimentacaoCaixa> listar() {
        return repository.findByEmpresaIdOrderByCriadoEmDesc(empresaAtual.idObrigatorio());
    }

    /** POST /api/caixa/abrir  { "valor": 200.00, "descricao": "Turno da manha" } */
    @PostMapping("/abrir")
    public ResponseEntity<?> abrir(@RequestBody Map<String, Object> corpo) {
        Long empresa = empresaAtual.idObrigatorio();
        Long usuario = empresaAtual.usuarioId();
        BigDecimal valor = decimal(corpo, "valor", BigDecimal.ZERO);
        String descricao = texto(corpo, "descricao");
        MovimentacaoCaixa m = caixaService.abrir(empresa, usuario, valor, descricao);
        return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                "valor", m.getValor(), "mensagem", "Caixa aberto com sucesso"));
    }

    /** POST /api/caixa/sangria  { "valor": 50.00, "descricao": "Retirada" } */
    @PostMapping("/sangria")
    public ResponseEntity<?> sangria(@RequestBody Map<String, Object> corpo) {
        MovimentacaoCaixa m = caixaService.sangria(
                empresaAtual.idObrigatorio(), empresaAtual.usuarioId(),
                decimal(corpo, "valor", null), texto(corpo, "descricao"));
        return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                "valor", m.getValor(), "mensagem", "Sangria registrada"));
    }

    /** POST /api/caixa/suprimento  { "valor": 100.00, "descricao": "Troco extra" } */
    @PostMapping("/suprimento")
    public ResponseEntity<?> suprimento(@RequestBody Map<String, Object> corpo) {
        MovimentacaoCaixa m = caixaService.suprimento(
                empresaAtual.idObrigatorio(), empresaAtual.usuarioId(),
                decimal(corpo, "valor", null), texto(corpo, "descricao"));
        return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                "valor", m.getValor(), "mensagem", "Suprimento registrado"));
    }

    /** POST /api/caixa/fechar  { "valorInformado": 430.00 } */
    @PostMapping("/fechar")
    public ResponseEntity<?> fechar(@RequestBody Map<String, Object> corpo) {
        Map<String, Object> r = caixaService.fechar(
                empresaAtual.idObrigatorio(), empresaAtual.usuarioId(),
                decimal(corpo, "valorInformado", null), texto(corpo, "descricao"));
        return ResponseEntity.ok(r);
    }

    @GetMapping("/saldo")
    public ResponseEntity<?> saldo() {
        BigDecimal saldo = caixaService.saldoGaveta(empresaAtual.idObrigatorio());
        return ResponseEntity.ok(Map.of("saldoGaveta", saldo));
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

    // -----------------------------------------------------------------
    private BigDecimal decimal(Map<String, Object> c, String chave, BigDecimal padrao) {
        Object v = c.get(chave);
        if (v == null) return padrao;
        try {
            return new BigDecimal(String.valueOf(v));
        } catch (NumberFormatException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Valor monetario invalido: " + chave);
        }
    }

    private String texto(Map<String, Object> c, String chave) {
        Object v = c.get(chave);
        if (v == null) return null;
        if (!(v instanceof String descricao)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Descricao invalida.");
        }
        if (descricao.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Descricao deve possuir no maximo 500 caracteres.");
        }
        return descricao;
    }
}
