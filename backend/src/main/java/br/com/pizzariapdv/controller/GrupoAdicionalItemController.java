package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.GrupoAdicionalItem;
import br.com.pizzariapdv.service.GrupoAdicionalItemService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/grupos-adicionais-itens")
public class GrupoAdicionalItemController {

    private final GrupoAdicionalItemService service;

    public GrupoAdicionalItemController(
            GrupoAdicionalItemService service
    ) {
        this.service = service;
    }

    // =====================================================
    // LISTAR TODOS OS VÍNCULOS
    // =====================================================

    @GetMapping
    public List<GrupoAdicionalItem> listar() {

        return service.listar();
    }

    // =====================================================
    // BUSCAR VÍNCULO POR ID
    // =====================================================

    @GetMapping("/{id}")
    public ResponseEntity<GrupoAdicionalItem> buscar(
            @PathVariable("id") Long id
    ) {

        return ResponseEntity.ok(
                service.buscar(id)
        );
    }

    // =====================================================
    // LISTAR ADICIONAIS DE UM GRUPO
    // =====================================================

    @GetMapping("/grupo/{grupoId}")
    public List<GrupoAdicionalItem> listarPorGrupo(
            @PathVariable("grupoId") Long grupoId
    ) {

        return service.listarPorGrupo(grupoId);
    }

    // =====================================================
    // LISTAR ADICIONAIS ATIVOS E DISPONÍVEIS
    // =====================================================

    @GetMapping("/grupo/{grupoId}/ativos")
    public List<GrupoAdicionalItem> listarAtivosPorGrupo(
            @PathVariable("grupoId") Long grupoId
    ) {

        return service.listarAtivosPorGrupo(grupoId);
    }

    // =====================================================
    // LISTAR GRUPOS DE UM ADICIONAL
    // =====================================================

    @GetMapping("/adicional/{adicionalId}")
    public List<GrupoAdicionalItem> listarPorAdicional(
            @PathVariable("adicionalId") Long adicionalId
    ) {

        return service.listarPorAdicional(adicionalId);
    }

    // =====================================================
    // VINCULAR ADICIONAL AO GRUPO
    // =====================================================

    @PostMapping
    public ResponseEntity<GrupoAdicionalItem> vincular(
            @RequestBody DadosVinculo dados
    ) {

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados do vínculo."
            );
        }

        GrupoAdicionalItem item = service.vincular(
                dados.grupoId(),
                dados.adicionalId(),
                dados.ordemExibicao()
        );

        return ResponseEntity.ok(item);
    }

    // =====================================================
    // ATUALIZAR ORDEM DE EXIBIÇÃO
    // =====================================================

    @PutMapping("/{id}")
    public ResponseEntity<GrupoAdicionalItem> atualizar(
            @PathVariable("id") Long id,
            @RequestBody DadosAtualizacao dados
    ) {

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados da atualização."
            );
        }

        return ResponseEntity.ok(
                service.atualizarOrdem(
                        id,
                        dados.ordemExibicao()
                )
        );
    }

    // =====================================================
    // ATIVAR OU DESATIVAR VÍNCULO
    // =====================================================

    @PatchMapping("/{id}/status")
    public ResponseEntity<GrupoAdicionalItem> alterarStatus(
            @PathVariable("id") Long id,
            @RequestBody DadosStatus dados
    ) {

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe a situação do vínculo."
            );
        }

        return ResponseEntity.ok(
                service.alterarStatus(
                        id,
                        dados.ativo()
                )
        );
    }

    // =====================================================
    // DESVINCULAÇÃO LÓGICA
    // =====================================================

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desvincular(
            @PathVariable("id") Long id
    ) {

        service.desvincular(id);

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

    public record DadosVinculo(
            Long grupoId,
            Long adicionalId,
            Integer ordemExibicao
    ) {}

    public record DadosAtualizacao(
            Integer ordemExibicao
    ) {}

    public record DadosStatus(
            Boolean ativo
    ) {}
}