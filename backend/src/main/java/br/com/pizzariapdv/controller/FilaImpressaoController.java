package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.ImpressaoResposta;
import br.com.pizzariapdv.mapper.FilaImpressaoMapper;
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
    public Page<ImpressaoResposta> listar(
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "pagina", defaultValue = "0") int pagina,
            @RequestParam(name = "tamanho", defaultValue = "30") int tamanho) {

        return service.listar(
                empresaAtual.idObrigatorio(),
                status,
                pagina,
                tamanho).map(FilaImpressaoMapper::resposta);
    }

    // =====================================================
    // INDICADORES
    // =====================================================

    @org.springframework.beans.factory.annotation.Value("${impressao.fila.habilitada:false}")
    private boolean processamentoHabilitado;

    @GetMapping("/consulta")
    @PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
    public Map<String,Object> consultar(
            @RequestParam(name = "status", required=false) String status,
            @RequestParam(name = "setor", required=false) String setor,
            @RequestParam(name = "pedido", required=false) Long pedido,
            @RequestParam(name = "documento", required=false) Long documento,
            @RequestParam(name = "pagina", defaultValue="0") int pagina,
            @RequestParam(name = "tamanho", defaultValue="20") int tamanho) {
        Long empresa = empresaAtual.idObrigatorio();
        var resultado = service.consultar(empresa,status,setor,pedido,documento,pagina,tamanho);
        return Map.of("content", resultado.getContent().stream()
                .map(br.com.pizzariapdv.dto.DocumentoFila::resumo).toList(),
                "totalElements", resultado.getTotalElements(), "totalPages", resultado.getTotalPages(),
                "processamentoHabilitado", processamentoHabilitado, "resumo", service.resumo(empresa));
    }

    @GetMapping("/resumo")
    public Map<String, Object> resumo() {

        return service.resumo(
                empresaAtual.idObrigatorio());
    }

    // =====================================================
    // CONSULTAR DOCUMENTO
    // =====================================================

    @GetMapping("/{id}")
    public ImpressaoResposta buscar(
            @PathVariable("id") Long id) {

        return FilaImpressaoMapper.resposta(service.buscar(
                empresaAtual.idObrigatorio(),
                id));
    }

    // =====================================================
    // DOCUMENTOS DE UM PEDIDO
    // =====================================================

    @GetMapping("/pedido/{pedidoId}")
    public List<ImpressaoResposta> listarPorPedido(
            @PathVariable("pedidoId") Long pedidoId) {

        return service.listarPorPedido(
                empresaAtual.idObrigatorio(),
                pedidoId).stream().map(FilaImpressaoMapper::resposta).toList();
    }

    // =====================================================
    // HISTORICO DE REIMPRESSOES
    // =====================================================

    @GetMapping("/{id}/reimpressoes")
    public List<ImpressaoResposta> listarReimpressoes(
            @PathVariable("id") Long id) {

        return service.listarReimpressoes(
                empresaAtual.idObrigatorio(),
                id).stream().map(FilaImpressaoMapper::resposta).toList();
    }

    // =====================================================
    // REIMPRIMIR DOCUMENTO
    // =====================================================

    @PostMapping("/{id}/reimprimir")
    public ImpressaoResposta reimprimir(
            @PathVariable("id") Long id,
            @RequestHeader("Idempotency-Key") String chaveOperacao) {

        return FilaImpressaoMapper.resposta(service.reimprimir(
                empresaAtual.idObrigatorio(),
                id,
                chaveOperacao));
    }

    // =====================================================
    // NOVA TENTATIVA
    // =====================================================

    @PostMapping("/{id}/tentar-novamente")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ImpressaoResposta tentarNovamente(
            @PathVariable("id") Long id) {

        return FilaImpressaoMapper.resposta(service.tentarNovamente(
                empresaAtual.idObrigatorio(),
                id));
    }

    // =====================================================
    // RECUPERAR IMPRESSAO INCERTA
    // =====================================================

    public record DadosRecuperacao(
            boolean confirmouNaoImpressao) {
    }

    @PostMapping("/{id}/recuperar")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ImpressaoResposta recuperar(
            @PathVariable("id") Long id,
            @RequestBody DadosRecuperacao dados) {

        return FilaImpressaoMapper.resposta(service.recuperarIncerta(
                empresaAtual.idObrigatorio(),
                id,
                dados.confirmouNaoImpressao()));
    }

    // =====================================================
    // CANCELAR IMPRESSAO
    // =====================================================

    @PostMapping("/{id}/cancelar")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ImpressaoResposta cancelar(
            @PathVariable("id") Long id) {

        return FilaImpressaoMapper.resposta(service.cancelar(
                empresaAtual.idObrigatorio(),
                id));
    }
}