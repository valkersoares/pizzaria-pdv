package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.repository.ProdutoRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/produtos")
public class ProdutoController {

    private final ProdutoRepository repository;

    public ProdutoController(ProdutoRepository repository) {
        this.repository = repository;
    }

    // GET /api/produtos                     -> todos
    // GET /api/produtos?empresaId=1         -> por empresa
    // GET /api/produtos?empresaId=1&categoriaId=1 -> por categoria
    @GetMapping
    public List<Produto> listar(@RequestParam(required = false) Long empresaId,
                                @RequestParam(required = false) Long categoriaId) {
        if (empresaId != null && categoriaId != null) {
            return repository.findByEmpresaIdAndCategoriaId(empresaId, categoriaId);
        }
        if (empresaId != null) {
            return repository.findByEmpresaId(empresaId);
        }
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Produto> buscar(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public Produto criar(@RequestBody Produto produto) {
        produto.setId(null);
        return repository.save(produto);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Produto> atualizar(@PathVariable Long id, @RequestBody Produto dados) {
        return repository.findById(id).map(produto -> {
            produto.setEmpresaId(dados.getEmpresaId());
            produto.setCategoriaId(dados.getCategoriaId());
            produto.setNome(dados.getNome());
            produto.setDescricao(dados.getDescricao());
            produto.setPreco(dados.getPreco());
            produto.setCusto(dados.getCusto());
            produto.setControlaEstoque(dados.getControlaEstoque());
            if (dados.getAtivo() != null) produto.setAtivo(dados.getAtivo());
            return ResponseEntity.ok(repository.save(produto));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        return repository.findById(id).map(produto -> {
            produto.setAtivo(false);
            repository.save(produto);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
