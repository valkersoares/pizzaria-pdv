package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.MovimentacaoCaixa;
import br.com.pizzariapdv.repository.MovimentacaoCaixaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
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
        return repository.findByEmpresaId(empresaAtual.idObrigatorio());
    }

    /** POST /api/caixa/abrir  { "valor": 200.00, "descricao": "Turno da manha" } */
    @PostMapping("/abrir")
    public ResponseEntity<?> abrir(@RequestBody Map<String, Object> corpo) {
        try {
            Long empresa = empresaAtual.idObrigatorio();
            Long usuario = empresaAtual.usuarioId();
            BigDecimal valor = decimal(corpo, "valor", BigDecimal.ZERO);
            String descricao = texto(corpo, "descricao");
            MovimentacaoCaixa m = caixaService.abrir(empresa, usuario, valor, descricao);
            return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                    "valor", m.getValor(), "mensagem", "Caixa aberto com sucesso"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    /** POST /api/caixa/sangria  { "valor": 50.00, "descricao": "Retirada" } */
    @PostMapping("/sangria")
    public ResponseEntity<?> sangria(@RequestBody Map<String, Object> corpo) {
        try {
            MovimentacaoCaixa m = caixaService.sangria(
                    empresaAtual.idObrigatorio(), empresaAtual.usuarioId(),
                    decimal(corpo, "valor", null), texto(corpo, "descricao"));
            return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                    "valor", m.getValor(), "mensagem", "Sangria registrada"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    /** POST /api/caixa/suprimento  { "valor": 100.00, "descricao": "Troco extra" } */
    @PostMapping("/suprimento")
    public ResponseEntity<?> suprimento(@RequestBody Map<String, Object> corpo) {
        try {
            MovimentacaoCaixa m = caixaService.suprimento(
                    empresaAtual.idObrigatorio(), empresaAtual.usuarioId(),
                    decimal(corpo, "valor", null), texto(corpo, "descricao"));
            return ResponseEntity.ok(Map.of("id", m.getId(), "tipo", m.getTipo(),
                    "valor", m.getValor(), "mensagem", "Suprimento registrado"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    /** POST /api/caixa/fechar  { "valorInformado": 430.00 } */
    @PostMapping("/fechar")
    public ResponseEntity<?> fechar(@RequestBody Map<String, Object> corpo) {
        try {
            Map<String, Object> r = caixaService.fechar(
                    empresaAtual.idObrigatorio(), empresaAtual.usuarioId(),
                    decimal(corpo, "valorInformado", null), texto(corpo, "descricao"));
            return ResponseEntity.ok(r);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    // -----------------------------------------------------------------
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
