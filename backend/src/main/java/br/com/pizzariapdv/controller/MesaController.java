package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.MesaRequest;
import br.com.pizzariapdv.dto.MesaResponse;
import br.com.pizzariapdv.service.MesaService;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/mesas")
public class MesaController {
    private final MesaService service;

    public MesaController(MesaService service) {
        this.service = service;
    }

    @GetMapping
    public List<MesaResponse> listar(@RequestParam(name = "status", required = false) String status) {
        return service.listar(status);
    }

    @GetMapping("/{id}")
    public MesaResponse buscar(@PathVariable("id") Long id) {
        return service.buscar(id);
    }

    @PostMapping
    public MesaResponse criar(@RequestBody MesaRequest dados) {
        return service.criar(dados);
    }

    @PutMapping("/{id}")
    public MesaResponse atualizar(@PathVariable("id") Long id, @RequestBody MesaRequest dados) {
        return service.atualizar(id, dados);
    }

    public record DadosStatus(String status) {}

    @PatchMapping("/{id}/status")
    public MesaResponse mudarStatus(@PathVariable("id") Long id, @RequestBody DadosStatus dados) {
        return service.mudarStatus(id, dados.status());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> apagar(@PathVariable("id") Long id) {
        service.apagar(id);
        return ResponseEntity.noContent().build();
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
                        "status",
                        exception.getStatusCode().value()));
    }
}
