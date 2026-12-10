package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.FilaImpressao;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.GerenciamentoImpressaoService;

import org.springframework.data.domain.Page;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/impressora/fila")
@PreAuthorize("hasAnyRole('ADMIN', 'GERENTE', 'ATENDENTE')")
public class FilaImpressaoController {

    private final GerenciamentoImpressaoService service;
    private final EmpresaAtual empresaAtual;

    public FilaImpressaoController(
            GerenciamentoImpressaoService service,
            EmpresaAtual empresaAtual) {

        this.service = service;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // LISTAGEM E HISTORICO
    // =====================================================

    @GetMapping
    public Page<FilaImpressao> listar(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "30") int tamanho) {

        return service.listar(
                empresaAtual.idObrigatorio(),
                status,
                pagina,
                tamanho);
    }

    // =====================================================
    // INDICADORES
    // =====================================================

    @GetMapping("/resumo")
    public Map<String, Object> resumo() {

        return service.resumo(
                empresaAtual.idObrigatorio());
    }

    // =====================================================
    // CONSULTAR DOCUMENTO
    // =====================================================

    @GetMapping("/{id}")
    public FilaImpressao buscar(
            @PathVariable Long id) {

        return service.buscar(
                empresaAtual.idObrigatorio(),
                id);
    }

    // =====================================================
    // DOCUMENTOS DE UM PEDIDO
    // =====================================================

    @GetMapping("/pedido/{pedidoId}")
    public List<FilaImpressao> listarPorPedido(
            @PathVariable Long pedidoId) {

        return service.listarPorPedido(
                empresaAtual.idObrigatorio(),
                pedidoId);
    }

    // =====================================================
    // HISTORICO DE REIMPRESSOES
    // =====================================================

    @GetMapping("/{id}/reimpressoes")
    public List<FilaImpressao> listarReimpressoes(
            @PathVariable Long id) {

        return service.listarReimpressoes(
                empresaAtual.idObrigatorio(),
                id);
    }

    // =====================================================
    // REIMPRIMIR DOCUMENTO
    // =====================================================

    @PostMapping("/{id}/reimprimir")
    public FilaImpressao reimprimir(
            @PathVariable Long id,
            @RequestHeader("Idempotency-Key") String chaveOperacao) {

        return service.reimprimir(
                empresaAtual.idObrigatorio(),
                id,
                chaveOperacao);
    }

    // =====================================================
    // NOVA TENTATIVA
    // =====================================================

    @PostMapping("/{id}/tentar-novamente")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public FilaImpressao tentarNovamente(
            @PathVariable Long id) {

        return service.tentarNovamente(
                empresaAtual.idObrigatorio(),
                id);
    }

    // =====================================================
    // RECUPERAR IMPRESSAO INCERTA
    // =====================================================

    public record DadosRecuperacao(
            boolean confirmouNaoImpressao) {
    }

    @PostMapping("/{id}/recuperar")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public FilaImpressao recuperar(
            @PathVariable Long id,
            @RequestBody DadosRecuperacao dados) {

        return service.recuperarIncerta(
                empresaAtual.idObrigatorio(),
                id,
                dados.confirmouNaoImpressao());
    }

    // =====================================================
    // CANCELAR IMPRESSAO
    // =====================================================

    @PostMapping("/{id}/cancelar")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public FilaImpressao cancelar(
            @PathVariable Long id) {

        return service.cancelar(
                empresaAtual.idObrigatorio(),
                id);
    }
}