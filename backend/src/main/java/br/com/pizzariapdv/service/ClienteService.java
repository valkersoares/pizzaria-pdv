package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.ClienteRequest;
import br.com.pizzariapdv.dto.ClienteResponse;
import br.com.pizzariapdv.mapper.ClienteMapper;
import br.com.pizzariapdv.model.Cliente;
import br.com.pizzariapdv.repository.ClienteRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class ClienteService {
    private final ClienteRepository repository;
    private final EmpresaAtual empresaAtual;

    public ClienteService(ClienteRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    private List<ClienteResponse> respostas(List<Cliente> clientes) {
        return clientes.stream().map(ClienteMapper::resposta).toList();
    }

    public List<ClienteResponse> listar(String nome) {
        Long empresa = empresaAtual.idObrigatorio();
        if (nome == null || nome.isBlank()) {
            return respostas(repository.findByEmpresaIdOrderByNomeAsc(empresa));
        }
        return respostas(repository.findByEmpresaIdAndNomeContainingIgnoreCaseOrderByNomeAsc(
                empresa, nome.trim(), PageRequest.of(0, 50)));
    }

    public List<ClienteResponse> pesquisar(String termo) {
        Long empresa = empresaAtual.idObrigatorio();
        String busca = termo == null ? "" : termo.trim();
        if (busca.length() < 2) return List.of();
        if (busca.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Termo de pesquisa muito longo.");
        }
        return respostas(repository
                .findByEmpresaIdAndNomeContainingIgnoreCaseOrEmpresaIdAndTelefoneContainingOrderByNomeAsc(
                        empresa, busca, empresa, busca, PageRequest.of(0, 20)));
    }

    public List<ClienteResponse> porTelefone(String telefone) {
        Long empresa = empresaAtual.idObrigatorio();
        if (telefone == null || telefone.isBlank()) return List.of();
        return respostas(repository.findByEmpresaIdAndTelefone(empresa, telefone.trim()));
    }

    private Optional<Cliente> localizar(Long id) {
        return repository.findByIdAndEmpresaId(id, empresaAtual.idObrigatorio());
    }

    public Optional<ClienteResponse> buscar(Long id) {
        return localizar(id).map(ClienteMapper::resposta);
    }

    @Transactional
    public ClienteResponse criar(ClienteRequest dados) {
        Cliente cliente = new Cliente();
        cliente.setEmpresaId(empresaAtual.idObrigatorio());
        return salvar(cliente, dados);
    }

    @Transactional
    public Optional<ClienteResponse> atualizar(Long id, ClienteRequest dados) {
        return localizar(id).map(cliente -> salvar(cliente, dados));
    }

    private ClienteResponse salvar(Cliente cliente, ClienteRequest dados) {
        ValidacaoTexto.obrigatorio(dados == null ? null : dados.nome(), "Informe o nome do cliente.");
        ValidacaoTexto.limite(dados.nome(), 150, "O nome do cliente deve ter até 150 caracteres.");
        ValidacaoTexto.limite(dados.telefone(), 20, "O telefone deve ter até 20 caracteres.");
        ValidacaoTexto.limite(dados.complemento(), 150, "O complemento deve ter até 150 caracteres.");
        ValidacaoTexto.limite(dados.bairro(), 100, "O bairro deve ter até 100 caracteres.");
        ClienteMapper.aplicar(cliente, dados);
        return ClienteMapper.resposta(repository.save(cliente));
    }

    @Transactional
    public void apagar(Long id) {
        Cliente cliente = localizar(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Cliente não encontrado."));
        repository.delete(cliente);
    }
}
