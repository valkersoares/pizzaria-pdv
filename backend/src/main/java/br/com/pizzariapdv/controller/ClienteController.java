package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.ClienteRequest;
import br.com.pizzariapdv.dto.ClienteResponse;
import br.com.pizzariapdv.service.ClienteService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/clientes")
public class ClienteController {
    private final ClienteService service;

    public ClienteController(ClienteService service) {
        this.service = service;
    }

    @GetMapping
    public List<ClienteResponse> listar(@RequestParam(name = "nome", required = false) String nome) {
        return service.listar(nome);
    }

    @GetMapping("/pesquisa")
    public List<ClienteResponse> pesquisar(@RequestParam(name = "termo", defaultValue = "") String termo) {
        return service.pesquisar(termo);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ClienteResponse> buscar(@PathVariable("id") Long id) {
        return ResponseEntity.of(service.buscar(id));
    }

    @GetMapping("/telefone")
    public List<ClienteResponse> porTelefone(@RequestParam("telefone") String telefone) {
        return service.porTelefone(telefone);
    }

    @PostMapping
    public ResponseEntity<ClienteResponse> criar(@RequestBody ClienteRequest dados) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criar(dados));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ClienteResponse> atualizar(@PathVariable("id") Long id,
                                                     @RequestBody ClienteRequest dados) {
        return ResponseEntity.of(service.atualizar(id, dados));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> apagar(@PathVariable("id") Long id) {
        service.apagar(id);
        return ResponseEntity.noContent().build();
    }
}
