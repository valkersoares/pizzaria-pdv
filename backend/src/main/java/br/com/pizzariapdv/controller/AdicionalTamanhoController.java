package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.AdicionalTamanho;
import br.com.pizzariapdv.service.AdicionalTamanhoService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/adicionais-tamanhos")
public class AdicionalTamanhoController {

    private final AdicionalTamanhoService service;

    public AdicionalTamanhoController(
            AdicionalTamanhoService service
    ) {
        this.service = service;
    }

    // =====================================================
    // LISTAR TODAS AS CONFIGURAÇÕES
    // =====================================================

    @GetMapping
    public List<AdicionalTamanho> listar() {

        return service.listar();
    }

    // =====================================================
    // BUSCAR CONFIGURAÇÃO POR ID
    // =====================================================

    @GetMapping("/{id}")
    public ResponseEntity<AdicionalTamanho> buscar(
            @PathVariable("id") Long id
    ) {

        return ResponseEntity.ok(
                service.buscar(id)
        );
    }

    // =====================================================
    // LISTAR PREÇOS POR ADICIONAL
    // =====================================================

    @GetMapping("/adicional/{adicionalId}")
    public List<AdicionalTamanho> listarPorAdicional(
            @PathVariable("adicionalId") Long adicionalId
    ) {

        return service.listarPorAdicional(adicionalId);
    }

    // =====================================================
    // LISTAR PREÇOS POR TAMANHO
    // =====================================================

    @GetMapping("/tamanho/{tamanhoId}")
    public List<AdicionalTamanho> listarPorTamanho(
            @PathVariable("tamanhoId") Long tamanhoId
    ) {

        return service.listarPorTamanho(tamanhoId);
    }

    // =====================================================
    // CONSULTAR PREÇO EFETIVO
    // =====================================================

    @GetMapping("/preco")
    public ResponseEntity<PrecoEfetivo> consultarPreco(
            @RequestParam(name = "adicionalId") Long adicionalId,
            @RequestParam(name = "tamanhoId", required = false) Long tamanhoId
    ) {

        BigDecimal preco = service.obterPreco(
                adicionalId,
                tamanhoId
        );

        return ResponseEntity.ok(
                new PrecoEfetivo(
                        adicionalId,
                        tamanhoId,
                        preco
                )
        );
    }

    // =====================================================
    // CADASTRAR OU ATUALIZAR PREÇO
    // =====================================================

    @PostMapping
    public ResponseEntity<AdicionalTamanho> salvar(
            @RequestBody DadosPreco dados
    ) {

        AdicionalTamanho configuracao = service.salvar(
                dados.adicionalId(),
                dados.tamanhoId(),
                dados.preco(),
                dados.ativo()
        );

        return ResponseEntity.ok(configuracao);
    }

    // =====================================================
    // EDITAR PREÇO EXISTENTE
    // =====================================================

    @PutMapping("/{id}")
    public ResponseEntity<AdicionalTamanho> atualizar(
            @PathVariable("id") Long id,
            @RequestBody DadosAtualizacao dados
    ) {

        AdicionalTamanho existente = service.buscar(id);

        AdicionalTamanho atualizado = service.salvar(
                existente.getAdicionalId(),
                existente.getTamanhoId(),
                dados.preco(),
                dados.ativo()
        );

        return ResponseEntity.ok(atualizado);
    }

    // =====================================================
    // ATIVAR OU DESATIVAR CONFIGURAÇÃO
    // =====================================================

    @PatchMapping("/{id}/status")
    public ResponseEntity<AdicionalTamanho> alterarStatus(
            @PathVariable("id") Long id,
            @RequestBody DadosStatus dados
    ) {

        return ResponseEntity.ok(
                service.alterarStatus(
                        id,
                        dados.ativo()
                )
        );
    }

    // =====================================================
    // DESATIVAÇÃO LÓGICA
    // =====================================================

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(
            @PathVariable("id") Long id
    ) {

        service.desativar(id);

        return ResponseEntity.noContent().build();
    }

    // =====================================================
    // TRATAMENTO DE ERROS
    // =====================================================

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> tratarErro(
            ResponseStatusException erro
    ) {

        String mensagem = erro.getReason() == null
                ? "Não foi possível concluir a operação."
                : erro.getReason();

        return ResponseEntity
                .status(erro.getStatusCode())
                .body(Map.of("erro", mensagem));
    }

    // =====================================================
    // DTOs
    // =====================================================

    public record DadosPreco(
            Long adicionalId,
            Long tamanhoId,
            BigDecimal preco,
            Boolean ativo
    ) {}

    public record DadosAtualizacao(
            BigDecimal preco,
            Boolean ativo
    ) {}

    public record DadosStatus(
            Boolean ativo
    ) {}

    public record PrecoEfetivo(
            Long adicionalId,
            Long tamanhoId,
            BigDecimal preco
    ) {}
}