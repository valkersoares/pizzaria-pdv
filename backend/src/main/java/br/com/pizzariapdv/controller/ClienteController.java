package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Cliente;
import br.com.pizzariapdv.repository.ClienteRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/clientes")
public class ClienteController {

    private final ClienteRepository repository;

    public ClienteController(ClienteRepository repository) {
        this.repository = repository;
    }

    // GET /api/clientes
    // GET /api/clientes?empresaId=1
    // GET /api/clientes?empresaId=1&nome=maria
    @GetMapping
    public List<Cliente> listar(@RequestParam(required = false) Long empresaId,
                                @RequestParam(required = false) String nome) {
        if (empresaId != null && nome != null && !nome.isBlank()) {
            return repository.findByEmpresaIdAndNomeContainingIgnoreCase(empresaId, nome);
        }
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Cliente> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/telefone")
    public List<Cliente> porTelefone(@RequestParam Long empresaId, @RequestParam String telefone) {
        return repository.findByEmpresaIdAndTelefone(empresaId, telefone);
    }

    @PostMapping
    public Cliente criar(@RequestBody Cliente cliente) {
        cliente.setId(null);
        return repository.save(cliente);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Cliente> atualizar(@PathVariable Long id, @RequestBody Cliente dados) {
        return repository.findById(id).map(cliente -> {
            cliente.setEmpresaId(dados.getEmpresaId());
            cliente.setNome(dados.getNome());
            cliente.setTelefone(dados.getTelefone());
            cliente.setEndereco(dados.getEndereco());
            cliente.setComplemento(dados.getComplemento());
            cliente.setBairro(dados.getBairro());
            return ResponseEntity.ok(repository.save(cliente));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> apagar(@PathVariable Long id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
