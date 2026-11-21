package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Empresa;
import br.com.pizzariapdv.repository.EmpresaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/empresas")
public class EmpresaController {

    private final EmpresaRepository empresaRepository;
    private final EmpresaAtual empresaAtual;

    public EmpresaController(EmpresaRepository empresaRepository, EmpresaAtual empresaAtual) {
        this.empresaRepository = empresaRepository;
        this.empresaAtual = empresaAtual;
    }

    /**
     * Lista apenas a empresa do usuario logado.
     * Antes, qualquer um via todas as empresas cadastradas.
     */
    @GetMapping
    public List<Empresa> listar() {
        Long empresa = empresaAtual.id();
        if (empresa == null) {
            return List.of();
        }
        return empresaRepository.findById(empresa)
                .map(List::of)
                .orElse(List.of());
    }

    /** Devolve a empresa do usuario logado (nome, endereco, telefone). */
    @GetMapping("/atual")
    public ResponseEntity<?> atual() {
        Long empresa = empresaAtual.id();
        if (empresa == null) {
            return ResponseEntity.notFound().build();
        }
        return empresaRepository.findById(empresa)
                .map(e -> ResponseEntity.ok((Object) e))
                .orElse(ResponseEntity.notFound().build());
    }

    /** Edita a propria empresa (nome, telefone, endereco). */
    @PutMapping("/atual")
    public ResponseEntity<?> atualizar(@Valid @RequestBody EmpresaRequest request) {
        Long empresa = empresaAtual.idObrigatorio();
        return empresaRepository.findById(empresa).map(e -> {
            e.setNome(request.nome());
            e.setCnpj(request.cnpj());
            e.setTelefone(request.telefone());
            e.setEndereco(request.endereco());
            return ResponseEntity.ok((Object) empresaRepository.save(e));
        }).orElse(ResponseEntity.notFound().build());
    }

    /**
     * Cria uma empresa nova.
     * Este continua aberto: e o cadastro do cliente novo, feito na
     * configuracao inicial, antes de existir qualquer login.
     */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Empresa cadastrar(@Valid @RequestBody EmpresaRequest request) {
        Empresa empresa = new Empresa();
        empresa.setNome(request.nome());
        empresa.setCnpj(request.cnpj());
        empresa.setTelefone(request.telefone());
        empresa.setEndereco(request.endereco());
        return empresaRepository.save(empresa);
    }

    public record EmpresaRequest(
        @NotBlank(message = "O nome da empresa e obrigatorio.") @Size(max = 150) String nome,
        @Size(max = 18) String cnpj,
        @Size(max = 20) String telefone,
        String endereco
    ) {}
}
