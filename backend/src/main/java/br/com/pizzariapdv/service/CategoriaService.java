package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.CategoriaRequest;
import br.com.pizzariapdv.dto.CategoriaResponse;
import br.com.pizzariapdv.mapper.CategoriaMapper;
import br.com.pizzariapdv.model.Categoria;
import br.com.pizzariapdv.repository.CategoriaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class CategoriaService {
    private final CategoriaRepository repository;
    private final EmpresaAtual empresaAtual;

    public CategoriaService(CategoriaRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    public List<CategoriaResponse> listar() {
        return repository.findByEmpresaId(empresaAtual.idObrigatorio()).stream()
                .map(CategoriaMapper::resposta).toList();
    }

    private Optional<Categoria> localizar(Long id) {
        return repository.findByIdAndEmpresaId(id, empresaAtual.idObrigatorio());
    }

    public Optional<CategoriaResponse> buscar(Long id) {
        return localizar(id).map(CategoriaMapper::resposta);
    }

    @Transactional
    public CategoriaResponse criar(CategoriaRequest dados) {
        Categoria categoria = new Categoria();
        categoria.setEmpresaId(empresaAtual.idObrigatorio());
        return salvar(categoria, dados);
    }

    @Transactional
    public Optional<CategoriaResponse> atualizar(Long id, CategoriaRequest dados) {
        return localizar(id).map(categoria -> salvar(categoria, dados));
    }

    private CategoriaResponse salvar(Categoria categoria, CategoriaRequest dados) {
        if (dados == null || dados.nome() == null || dados.nome().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe o nome da categoria.");
        }
        String nome = dados.nome().trim();
        if (nome.codePointCount(0, nome.length()) > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "O nome da categoria deve ter até 100 caracteres.");
        }
        CategoriaMapper.aplicar(categoria, dados);
        return CategoriaMapper.resposta(repository.save(categoria));
    }

    @Transactional
    public boolean desativar(Long id) {
        return localizar(id).map(categoria -> {
            categoria.setAtivo(false);
            repository.save(categoria);
            return true;
        }).orElse(false);
    }
}
