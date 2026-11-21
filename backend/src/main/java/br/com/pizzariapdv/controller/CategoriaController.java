package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Categoria;
import br.com.pizzariapdv.repository.CategoriaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categorias")
public class CategoriaController {

    private final CategoriaRepository repository;
    private final EmpresaAtual empresaAtual;

    public CategoriaController(CategoriaRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    // A empresa vem do login, nao mais da URL.
    @GetMapping
    public List<Categoria> listar() {
        return repository.findByEmpresaId(empresaAtual.idObrigatorio());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Categoria> buscar(@PathVariable Long id) {
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(c -> empresa.equals(c.getEmpresaId()))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public Categoria criar(@RequestBody Categoria categoria) {
        categoria.setId(null);
        categoria.setEmpresaId(empresaAtual.idObrigatorio());
        return repository.save(categoria);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Categoria> atualizar(@PathVariable Long id, @RequestBody Categoria dados) {
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(c -> empresa.equals(c.getEmpresaId()))
                .map(categoria -> {
                    categoria.setNome(dados.getNome());
                    categoria.setDescricao(dados.getDescricao());
                    if (dados.getAtivo() != null) categoria.setAtivo(dados.getAtivo());
                    return ResponseEntity.ok(repository.save(categoria));
                }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(c -> empresa.equals(c.getEmpresaId()))
                .map(categoria -> {
                    categoria.setAtivo(false);
                    repository.save(categoria);
                    return ResponseEntity.noContent().<Void>build();
                }).orElse(ResponseEntity.notFound().build());
    }
}
