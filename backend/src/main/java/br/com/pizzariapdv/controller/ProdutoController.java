package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.repository.ProdutoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/produtos")
public class ProdutoController {

    private final ProdutoRepository repository;
    private final EmpresaAtual empresaAtual;

    public ProdutoController(ProdutoRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    // A empresa vem do login. O categoriaId continua opcional, para o filtro do PDV.
    @GetMapping
    public List<Produto> listar(@RequestParam(required = false) Long categoriaId) {
        Long empresa = empresaAtual.idObrigatorio();
        if (categoriaId != null) {
            return repository.findByEmpresaIdAndCategoriaId(empresa, categoriaId);
        }
        return repository.findByEmpresaId(empresa);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Produto> buscar(@PathVariable Long id) {
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public Produto criar(@RequestBody Produto produto) {
        produto.setId(null);
        produto.setEmpresaId(empresaAtual.idObrigatorio());
        return repository.save(produto);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Produto> atualizar(@PathVariable Long id, @RequestBody Produto dados) {
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(produto -> {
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
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(produto -> {
                    produto.setAtivo(false);
                    repository.save(produto);
                    return ResponseEntity.noContent().<Void>build();
                }).orElse(ResponseEntity.notFound().build());
    }
}
