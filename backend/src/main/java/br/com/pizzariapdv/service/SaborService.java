package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Sabor;
import br.com.pizzariapdv.repository.SaborRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class SaborService {
    private final SaborRepository repository;
    private final EmpresaAtual empresa;
    public SaborService(SaborRepository repository, EmpresaAtual empresa) {
        this.repository = repository;
        this.empresa = empresa;
    }
    public List<Sabor> listar() { return repository.findByEmpresaId(empresa.idObrigatorio()); }
    public Optional<Sabor> buscar(Long id) { return repository.findByIdAndEmpresaId(id, empresa.idObrigatorio()); }
    @Transactional
    public Optional<Sabor> criar(Sabor sabor) {
        sabor.setEmpresaId(empresa.idObrigatorio());
        if (repository.existsByEmpresaIdAndNome(sabor.getEmpresaId(), sabor.getNome())) return Optional.empty();
        sabor.setId(null);
        return Optional.of(repository.save(sabor));
    }
    @Transactional
    public Optional<Sabor> atualizar(Long id, Sabor dados) {
        return buscar(id).map(sabor -> {
            sabor.setNome(dados.getNome());
            sabor.setDescricao(dados.getDescricao());
            if (dados.getAtivo() != null) sabor.setAtivo(dados.getAtivo());
            return repository.save(sabor);
        });
    }
    @Transactional
    public boolean desativar(Long id) {
        return buscar(id).map(sabor -> {
            sabor.setAtivo(false);
            repository.save(sabor);
            return true;
        }).orElse(false);
    }
}
