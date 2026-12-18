package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.GrupoAdicional;
import br.com.pizzariapdv.service.GrupoAdicionalService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/grupos-adicionais")
public class GrupoAdicionalController {

    private final GrupoAdicionalService service;

    public GrupoAdicionalController(
            GrupoAdicionalService service
    ) {
        this.service = service;
    }

    // =====================================================
    // LISTAR TODOS OS GRUPOS
    // =====================================================

    @GetMapping
    public List<GrupoAdicional> listar() {

        return service.listar();
    }

    // =====================================================
    // LISTAR GRUPOS ATIVOS
    // =====================================================

    @GetMapping("/ativos")
    public List<GrupoAdicional> listarAtivos() {

        return service.listarAtivos();
    }

    // =====================================================
    // LISTAR GRUPOS INATIVOS
    // =====================================================

    @GetMapping("/inativos")
    public List<GrupoAdicional> listarInativos() {

        return service.listarInativos();
    }

    // =====================================================
    // PESQUISAR GRUPOS POR NOME
    // =====================================================

    @GetMapping("/pesquisa")
    public List<GrupoAdicional> pesquisar(
            @RequestParam(name = "nome", required = false) String nome
    ) {

        return service.pesquisar(nome);
    }

    // =====================================================
    // INDICADORES ADMINISTRATIVOS
    // =====================================================

    @GetMapping("/resumo")
    public ResponseEntity<Map<String, Long>> resumo() {

        return ResponseEntity.ok(
                service.resumo()
        );
    }

    // =====================================================
    // BUSCAR GRUPO POR ID
    // =====================================================

    @GetMapping("/{id}")
    public ResponseEntity<GrupoAdicional> buscar(
            @PathVariable("id") Long id
    ) {

        return ResponseEntity.ok(
                service.buscar(id)
        );
    }

    // =====================================================
    // CADASTRAR GRUPO
    // =====================================================

    @PostMapping
    public ResponseEntity<GrupoAdicional> cadastrar(
            @RequestBody DadosGrupo dados
    ) {

        GrupoAdicional grupo = converterDados(dados);

        GrupoAdicional cadastrado = service.cadastrar(grupo);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(cadastrado);
    }

    // =====================================================
    // ATUALIZAR GRUPO
    // =====================================================

    @PutMapping("/{id}")
    public ResponseEntity<GrupoAdicional> atualizar(
            @PathVariable("id") Long id,
            @RequestBody DadosGrupo dados
    ) {

        GrupoAdicional grupo = converterDados(dados);

        return ResponseEntity.ok(
                service.atualizar(id, grupo)
        );
    }

    // =====================================================
    // ATIVAR OU DESATIVAR GRUPO
    // =====================================================

    @PatchMapping("/{id}/status")
    public ResponseEntity<GrupoAdicional> alterarStatus(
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
    // CONVERTER DTO PARA ENTIDADE
    // =====================================================

    private GrupoAdicional converterDados(
            DadosGrupo dados
    ) {

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados do grupo."
            );
        }

        GrupoAdicional grupo = new GrupoAdicional();

        grupo.setNome(dados.nome());

        grupo.setDescricao(dados.descricao());

        grupo.setObrigatorio(
                Boolean.TRUE.equals(dados.obrigatorio())
        );

        grupo.setQuantidadeMinima(
                dados.quantidadeMinima()
        );

        grupo.setQuantidadeMaxima(
                dados.quantidadeMaxima()
        );

        grupo.setOrdemExibicao(
                dados.ordemExibicao()
        );

        grupo.setAtivo(
                dados.ativo()
        );

        return grupo;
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

    public record DadosGrupo(
            String nome,
            String descricao,
            Boolean obrigatorio,
            Integer quantidadeMinima,
            Integer quantidadeMaxima,
            Integer ordemExibicao,
            Boolean ativo
    ) {}

    public record DadosStatus(
            Boolean ativo
    ) {}
}