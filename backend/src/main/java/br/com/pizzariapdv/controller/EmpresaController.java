package br.com.pizzariapdv.controller;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import br.com.pizzariapdv.model.Empresa;
import br.com.pizzariapdv.repository.EmpresaRepository;
@RestController
@RequestMapping("/api/empresas")
public class EmpresaController {
    private final EmpresaRepository empresaRepository;
    public EmpresaController(EmpresaRepository empresaRepository) {
        this.empresaRepository = empresaRepository;
    }
    @GetMapping
    public List<Empresa> listar() {
        return empresaRepository.findAll();
    }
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
        @NotBlank(message = "O nome da empresa é obrigatório.") @Size(max = 150) String nome,
        @Size(max = 18) String cnpj,
        @Size(max = 20) String telefone,
        String endereco
    ) {}
}
