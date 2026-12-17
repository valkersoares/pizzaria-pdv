package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.EmpresaRequest;
import br.com.pizzariapdv.dto.EmpresaResposta;
import br.com.pizzariapdv.mapper.EmpresaMapper;
import br.com.pizzariapdv.model.Empresa;
import br.com.pizzariapdv.repository.EmpresaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class EmpresaService {
    private final EmpresaRepository repository;
    private final EmpresaAtual sessao;

    public EmpresaService(EmpresaRepository repository, EmpresaAtual sessao) {
        this.repository = repository;
        this.sessao = sessao;
    }

    public Optional<EmpresaResposta> atual() {
        return Optional.ofNullable(sessao.id())
                .flatMap(repository::findById)
                .map(EmpresaMapper::resposta);
    }

    @Transactional
    public Optional<EmpresaResposta> atualizar(EmpresaRequest dados) {
        return repository.buscarParaAtualizacao(sessao.idObrigatorio())
                .map(empresa -> salvar(empresa, dados));
    }

    @Transactional
    public EmpresaResposta cadastrar(EmpresaRequest dados) {
        return salvar(new Empresa(), dados);
    }

    private EmpresaResposta salvar(Empresa empresa, EmpresaRequest dados) {
        EmpresaMapper.aplicar(empresa, dados);
        return EmpresaMapper.resposta(repository.saveAndFlush(empresa));
    }
}
