package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.*;
import br.com.pizzariapdv.mapper.ProdutoMapper;
import br.com.pizzariapdv.service.ProdutoService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/produtos")
public class ProdutoController {
    private final ProdutoService service;
    private final ObjectMapper mapper;

    public ProdutoController(ProdutoService service, ObjectMapper mapper) {
        this.service = service;
        this.mapper = mapper;
    }

    @GetMapping
    public List<ProdutoResponse> listar(@RequestParam(name = "categoriaId", required = false) Long categoriaId) {
        return service.listar(categoriaId);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProdutoResponse> buscar(@PathVariable("id") Long id) {
        return ResponseEntity.of(service.buscar(id));
    }

    @GetMapping("/estoque/disponibilidade")
    public List<Map<String, Object>> listarDisponibilidade() {
        return service.listarDisponibilidade();
    }

    @GetMapping("/{id}/estoque/disponibilidade")
    public Map<String, Object> consultarDisponibilidade(@PathVariable("id") Long id) {
        return service.consultarDisponibilidade(id);
    }

    @PostMapping
    public ProdutoResponse criar(@RequestBody JsonNode corpo) {
        return service.criar(ProdutoMapper.ler(corpo, mapper));
    }

    @PutMapping("/{id}")
    public ProdutoResponse atualizar(@PathVariable("id") Long id, @RequestBody JsonNode corpo) {
        return service.atualizar(id, ProdutoMapper.ler(corpo, mapper));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable("id") Long id) {
        service.desativar(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/estoque/entrada")
    public Map<String, Object> entrada(@PathVariable("id") Long id, @RequestBody MovimentacaoProdutoRequest dados) {
        return service.movimentar(id, "ENTRADA", dados);
    }

    @PostMapping("/{id}/estoque/saida")
    public Map<String, Object> saida(@PathVariable("id") Long id, @RequestBody MovimentacaoProdutoRequest dados) {
        return service.movimentar(id, "SAIDA", dados);
    }

    @PostMapping("/{id}/estoque/ajuste")
    public Map<String, Object> ajuste(@PathVariable("id") Long id, @RequestBody MovimentacaoProdutoRequest dados) {
        return service.movimentar(id, "AJUSTE", dados);
    }

    @GetMapping("/{id}/estoque/historico")
    public List<MovimentacaoEstoqueResponse> historico(@PathVariable("id") Long id) {
        return service.historico(id);
    }

    @GetMapping("/estoque/historico")
    public List<MovimentacaoEstoqueResponse> historicoGeral() {
        return service.historicoGeral();
    }

    @GetMapping("/estoque/baixo")
    public List<ProdutoResponse> estoqueBaixo() {
        return service.estoqueBaixo();
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> tratarErro(
            ResponseStatusException exception) {

        String mensagem = exception.getReason();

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
}
