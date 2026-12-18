package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Sabor;
import br.com.pizzariapdv.repository.SaborRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/sabores")
public class SaborController {

    private final SaborRepository repository;

    private final EmpresaAtual empresa;

    public SaborController(SaborRepository repository, EmpresaAtual empresa) {
        this.empresa = empresa;
        this.repository = repository;
    }

    @GetMapping
    public List<Sabor> listar(@RequestParam(required = false) Long empresaId) {
        return repository.findByEmpresaId(empresa.idObrigatorio());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Sabor> buscar(@PathVariable Long id) {
        return repository.findByIdAndEmpresaId(id, empresa.idObrigatorio())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Sabor sabor) {
        sabor.setEmpresaId(empresa.idObrigatorio());
        if (repository.existsByEmpresaIdAndNome(sabor.getEmpresaId(), sabor.getNome())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Ja existe um sabor com esse nome nesta empresa."));
        }
        sabor.setId(null);
        return ResponseEntity.ok(repository.save(sabor));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Sabor> atualizar(@PathVariable Long id, @RequestBody Sabor dados) {
        return repository.findByIdAndEmpresaId(id, empresa.idObrigatorio()).map(sabor -> {
            sabor.setNome(dados.getNome());
            sabor.setDescricao(dados.getDescricao());
            if (dados.getAtivo() != null) sabor.setAtivo(dados.getAtivo());
            return ResponseEntity.ok(repository.save(sabor));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> desativar(@PathVariable Long id) {
        return repository.findByIdAndEmpresaId(id, empresa.idObrigatorio()).map(sabor -> {
            sabor.setAtivo(false);
            repository.save(sabor);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
