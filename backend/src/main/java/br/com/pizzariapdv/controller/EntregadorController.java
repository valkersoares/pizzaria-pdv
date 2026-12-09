package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Entregador;
import br.com.pizzariapdv.repository.EntregadorRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/entregadores")
public class EntregadorController {

    private final EntregadorRepository repository;
    private final EmpresaAtual empresaAtual;

    public EntregadorController(EntregadorRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    @GetMapping
    public List<Entregador> listar() {
        return repository.findByEmpresaId(empresaAtual.idObrigatorio());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Entregador> buscar(@PathVariable Long id) {
        return ResponseEntity.ok(buscarDaEmpresa(id));
    }

    @PostMapping
    public Entregador criar(@RequestBody Entregador dados) {
        Entregador entregador = new Entregador();
        entregador.setEmpresaId(empresaAtual.idObrigatorio());
        aplicarDados(entregador, dados);
        return repository.save(entregador);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Entregador> atualizar(@PathVariable Long id, @RequestBody Entregador dados) {
        Entregador entregador = buscarDaEmpresa(id);
        aplicarDados(entregador, dados);
        return ResponseEntity.ok(repository.save(entregador));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        Entregador entregador = buscarDaEmpresa(id);
        entregador.setAtivo(false);
        repository.save(entregador);
        return ResponseEntity.noContent().build();
    }

    private Entregador buscarDaEmpresa(Long id) {
        return repository.findByIdAndEmpresaId(id, empresaAtual.idObrigatorio())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Entregador nao encontrado."));
    }

    private void aplicarDados(Entregador entregador, Entregador dados) {
        String nome = texto(dados.getNome(), 150, "Nome");
        if (nome == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe o nome do entregador.");
        }
        entregador.setNome(nome);
        entregador.setTelefone(texto(dados.getTelefone(), 20, "Telefone"));
        entregador.setVeiculo(texto(dados.getVeiculo(), 50, "Veiculo"));
        if (dados.getAtivo() != null) {
            entregador.setAtivo(dados.getAtivo());
        }
    }

    private String texto(String valor, int limite, String campo) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        String texto = valor.trim();
        if (texto.length() > limite) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, campo + " excede o limite de " + limite + " caracteres.");
        }
        return texto;
    }
}
