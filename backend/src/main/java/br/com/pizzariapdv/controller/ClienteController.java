package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Cliente;
import br.com.pizzariapdv.repository.ClienteRepository;
import br.com.pizzariapdv.security.EmpresaAtual;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/clientes")
public class ClienteController {

    private final ClienteRepository repository;
    private final EmpresaAtual empresaAtual;

    public ClienteController(
            ClienteRepository repository,
            EmpresaAtual empresaAtual
    ) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    // Listagem exclusiva da empresa autenticada
    @GetMapping
    public List<Cliente> listar(
            @RequestParam(required = false) String nome
    ) {
        Long empresaId = empresaAtual.idObrigatorio();

        if (nome != null && !nome.isBlank()) {
            return repository
                    .findByEmpresaIdAndNomeContainingIgnoreCaseOrderByNomeAsc(
                            empresaId,
                            nome.trim(),
                            PageRequest.of(0, 50)
                    );
        }

        return repository.findByEmpresaIdOrderByNomeAsc(empresaId);
    }

    // Pesquisa rápida para o PDV
    @GetMapping("/pesquisa")
    public List<Cliente> pesquisar(
            @RequestParam(defaultValue = "") String termo
    ) {
        Long empresaId = empresaAtual.idObrigatorio();

        String pesquisa = termo.trim();

        if (pesquisa.length() < 2) {
            return List.of();
        }

        if (pesquisa.length() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Termo de pesquisa muito longo."
            );
        }

        return repository
                .findByEmpresaIdAndNomeContainingIgnoreCaseOrEmpresaIdAndTelefoneContainingOrderByNomeAsc(
                        empresaId,
                        pesquisa,
                        empresaId,
                        pesquisa,
                        PageRequest.of(0, 20)
                );
    }

    // Consulta segura por ID
    @GetMapping("/{id}")
    public ResponseEntity<Cliente> buscar(
            @PathVariable Long id
    ) {
        Long empresaId = empresaAtual.idObrigatorio();

        return repository.findByIdAndEmpresaId(id, empresaId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Consulta por telefone
    @GetMapping("/telefone")
    public List<Cliente> porTelefone(
            @RequestParam String telefone
    ) {
        Long empresaId = empresaAtual.idObrigatorio();

        if (telefone.isBlank()) {
            return List.of();
        }

        return repository.findByEmpresaIdAndTelefone(
                empresaId,
                telefone.trim()
        );
    }

    // Cadastro seguro
    @PostMapping
    public ResponseEntity<Cliente> criar(
            @RequestBody Cliente dados
    ) {
        Long empresaId = empresaAtual.idObrigatorio();

        validar(dados);

        Cliente cliente = new Cliente();

        cliente.setEmpresaId(empresaId);

        copiarDados(cliente, dados);

        Cliente salvo = repository.save(cliente);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(salvo);
    }

    // Atualização segura
    @PutMapping("/{id}")
    public ResponseEntity<Cliente> atualizar(
            @PathVariable Long id,
            @RequestBody Cliente dados
    ) {
        Long empresaId = empresaAtual.idObrigatorio();

        return repository.findByIdAndEmpresaId(id, empresaId)
                .map(cliente -> {

                    validar(dados);

                    copiarDados(cliente, dados);

                    return ResponseEntity.ok(
                            repository.save(cliente)
                    );

                })
                .orElse(ResponseEntity.notFound().build());
    }

    // Exclusão exclusiva da empresa autenticada
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> apagar(
            @PathVariable Long id
    ) {
        Long empresaId = empresaAtual.idObrigatorio();

        Cliente cliente = repository
                .findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Cliente não encontrado."
                ));

        repository.delete(cliente);

        return ResponseEntity.noContent().build();
    }

    // Validação dos dados obrigatórios
    private void validar(Cliente dados) {

        if (dados.getNome() == null ||
                dados.getNome().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o nome do cliente."
            );
        }
    }

    // Atualiza somente os campos permitidos
    private void copiarDados(
            Cliente cliente,
            Cliente dados
    ) {
        cliente.setNome(dados.getNome().trim());
        cliente.setTelefone(limpar(dados.getTelefone()));
        cliente.setEndereco(limpar(dados.getEndereco()));
        cliente.setComplemento(limpar(dados.getComplemento()));
        cliente.setBairro(limpar(dados.getBairro()));
    }

    private String limpar(String valor) {
        return valor == null ? null : valor.trim();
    }
}