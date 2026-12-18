package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.EntregadorEntrada;
import br.com.pizzariapdv.dto.EntregadorResposta;
import br.com.pizzariapdv.mapper.EntregadorMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.pizzariapdv.model.Entregador;
import br.com.pizzariapdv.repository.EntregadorRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.HttpStatus;


import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class EntregadorService {

    private final EntregadorRepository repository;
    private final EmpresaAtual empresaAtual;

    public EntregadorService(EntregadorRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    public List<EntregadorResposta> listar(boolean somenteAtivos) {
        Long empresa = empresaAtual.idObrigatorio();
        List<Entregador> lista = somenteAtivos ? repository.findByEmpresaIdAndAtivoTrue(empresa)
                : repository.findByEmpresaId(empresa);
        return lista.stream().map(EntregadorMapper::resposta).toList();
    }

    public EntregadorResposta buscar(Long id) {
        return EntregadorMapper.resposta(buscarDaEmpresa(id, false));
    }

    @Transactional
    public EntregadorResposta criar(EntregadorEntrada dados) {
        Entregador e = new Entregador();
        e.setEmpresaId(empresaAtual.idObrigatorio());
        aplicarDados(e, dados);
        return EntregadorMapper.resposta(repository.saveAndFlush(e));
    }

    @Transactional
    public EntregadorResposta atualizar(Long id, EntregadorEntrada dados) {
        Entregador e = buscarDaEmpresa(id, true);
        aplicarDados(e, dados);
        return EntregadorMapper.resposta(repository.saveAndFlush(e));
    }

    @Transactional
    public void desativar(Long id) {
        Entregador e = buscarDaEmpresa(id, true);
        if (Boolean.TRUE.equals(e.getAtivo())) {
            e.setAtivo(false);
            repository.saveAndFlush(e);
        }
    }

    private Entregador buscarDaEmpresa(Long id, boolean bloquear) {
        Long empresa = empresaAtual.idObrigatorio();
        return (bloquear ? repository.buscarParaAtualizacao(id, empresa)
                : repository.findByIdAndEmpresaId(id, empresa))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Entregador nao encontrado."));
    }

    private void aplicarDados(Entregador entregador, EntregadorEntrada dados) {
        ValidacaoTexto.obrigatorio(dados == null ? null : dados.nome(), "Informe o nome do entregador.");
        String nome = ValidacaoTexto.opcional(dados.nome(), 150, "Nome");
        entregador.setNome(nome);
        entregador.setTelefone(ValidacaoTexto.opcional(dados.telefone(), 20, "Telefone"));
        entregador.setVeiculo(ValidacaoTexto.opcional(dados.veiculo(), 50, "Veiculo"));
        if (dados.ativo() != null) {
            entregador.setAtivo(dados.ativo());
        }
    }

}
