package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.MovimentacaoCaixa;
import br.com.pizzariapdv.repository.MovimentacaoCaixaRepository;
import br.com.pizzariapdv.service.CaixaService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/caixa")
public class CaixaController {

    private final CaixaService caixaService;
    private final MovimentacaoCaixaRepository repository;

    public CaixaController(CaixaService caixaService, MovimentacaoCaixaRepository repository) {
        this.caixaService = caixaService;
        this.repository = repository;
    }

    /** GET /api/caixa/turno?empresaId=1 — mostra o turno em aberto, se houver. */
    @GetMapping("/turno")
    public ResponseEntity<?> turno(@RequestParam Long empresaId) {
        MovimentacaoCaixa abertura = caixaService.turnoAberto(empresaId);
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

    /** GET /api/caixa?empresaId=1 — todas as movimentacoes. */
    @GetMapping
    public List<MovimentacaoCaixa> listar(@RequestParam(required = false) Long empresaId) {
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    /**
     * POST /api/caixa/abrir
     * Corpo: { "empresaId": 1, "usuarioId": 1, "valor": 200.00, "descricao": "Turno da manha" }
     */
    @PostMapping("/abrir")
    public ResponseEntity<?> abrir(@RequestBody Map<String, Object> corpo) {
        try {
            Long empresaId = obrigatorio(corpo, "empresaId");
            Long usuarioId = opcional(corpo, "usuarioId");
            BigDecimal valor = decimal(corpo, "valor", BigDecimal.ZERO);
            String descricao = texto(corpo, "descricao");
            MovimentacaoCaixa m = caixaService.abrir(empresaId, usuarioId, valor, descricao);
            return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                    "valor", m.getValor(), "mensagem", "Caixa aberto com sucesso"));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    /**
     * POST /api/caixa/sangria
     * Corpo: { "empresaId": 1, "usuarioId": 1, "valor": 50.00, "descricao": "Retirada para o banco" }
     */
    @PostMapping("/sangria")
    public ResponseEntity<?> sangria(@RequestBody Map<String, Object> corpo) {
        try {
            MovimentacaoCaixa m = caixaService.sangria(
                    obrigatorio(corpo, "empresaId"), opcional(corpo, "usuarioId"),
                    decimal(corpo, "valor", null), texto(corpo, "descricao"));
            return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                    "valor", m.getValor(), "mensagem", "Sangria registrada"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    /**
     * POST /api/caixa/suprimento
     * Corpo: { "empresaId": 1, "usuarioId": 1, "valor": 100.00, "descricao": "Troco extra" }
     */
    @PostMapping("/suprimento")
    public ResponseEntity<?> suprimento(@RequestBody Map<String, Object> corpo) {
        try {
            MovimentacaoCaixa m = caixaService.suprimento(
                    obrigatorio(corpo, "empresaId"), opcional(corpo, "usuarioId"),
                    decimal(corpo, "valor", null), texto(corpo, "descricao"));
            return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                    "valor", m.getValor(), "mensagem", "Suprimento registrado"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    /**
     * POST /api/caixa/fechar
     * Corpo: { "empresaId": 1, "usuarioId": 1, "valorInformado": 430.00 }
     * Devolve a conferencia completa do turno.
     */
    @PostMapping("/fechar")
    public ResponseEntity<?> fechar(@RequestBody Map<String, Object> corpo) {
        try {
            Map<String, Object> r = caixaService.fechar(
                    obrigatorio(corpo, "empresaId"), opcional(corpo, "usuarioId"),
                    decimal(corpo, "valorInformado", null), texto(corpo, "descricao"));
            return ResponseEntity.ok(r);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    // -----------------------------------------------------------------
    private Long obrigatorio(Map<String, Object> c, String chave) {
        Object v = c.get(chave);
        if (v == null) throw new IllegalArgumentException("Informe o " + chave + ".");
        return Long.valueOf(String.valueOf(v));
    }

    private Long opcional(Map<String, Object> c, String chave) {
        Object v = c.get(chave);
        return v == null ? null : Long.valueOf(String.valueOf(v));
    }

    private BigDecimal decimal(Map<String, Object> c, String chave, BigDecimal padrao) {
        Object v = c.get(chave);
        if (v == null) return padrao;
        return new BigDecimal(String.valueOf(v));
    }

    private String texto(Map<String, Object> c, String chave) {
        Object v = c.get(chave);
        return v == null ? null : String.valueOf(v);
    }
}
