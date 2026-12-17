package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.TamanhoRequest;
import br.com.pizzariapdv.dto.TamanhoResponse;
import br.com.pizzariapdv.mapper.TamanhoMapper;
import br.com.pizzariapdv.model.Tamanho;
import br.com.pizzariapdv.repository.TamanhoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class TamanhoService {
    private final TamanhoRepository repository;
    private final EmpresaAtual empresaAtual;

    public TamanhoService(TamanhoRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    public static class DadosInvalidos extends RuntimeException {
        public DadosInvalidos(String mensagem) { super(mensagem); }
    }

    public List<TamanhoResponse> listar(Boolean ativo, String busca) {
        String termo = busca == null ? "" : busca.trim().toLowerCase(Locale.ROOT);
        return repository.findByEmpresaIdOrderByOrdemExibicaoAscNomeAsc(empresaAtual.idObrigatorio())
                .stream()
                .filter(t -> ativo == null || ativo.equals(t.getAtivo()))
                .filter(t -> t.getNome().toLowerCase(Locale.ROOT).contains(termo))
                .map(TamanhoMapper::resposta).toList();
    }

    public List<TamanhoResponse> listarAtivos() {
        return repository.findByEmpresaIdAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
                empresaAtual.idObrigatorio()).stream().map(TamanhoMapper::resposta).toList();
    }

    public Map<String, Long> resumo() {
        Long id = empresaAtual.idObrigatorio();
        return Map.of("total", repository.countByEmpresaId(id),
                "ativos", repository.countByEmpresaIdAndAtivoTrue(id),
                "inativos", repository.countByEmpresaIdAndAtivoFalse(id));
    }

    private Optional<Tamanho> localizar(Long id) {
        return repository.findByIdAndEmpresaId(id, empresaAtual.idObrigatorio());
    }

    public Optional<TamanhoResponse> buscar(Long id) {
        return localizar(id).map(TamanhoMapper::resposta);
    }

    @Transactional
    public TamanhoResponse criar(TamanhoRequest dados) {
        Tamanho t = new Tamanho();
        t.setEmpresaId(empresaAtual.idObrigatorio());
        return salvar(t, dados);
    }

    @Transactional
    public Optional<TamanhoResponse> atualizar(Long id, TamanhoRequest dados) {
        return localizar(id).map(t -> salvar(t, dados));
    }

    private TamanhoResponse salvar(Tamanho t, TamanhoRequest dados) {
        Tamanho candidato = new Tamanho();
        if (t.getId() != null) {
            TamanhoMapper.aplicarDados(candidato, new TamanhoRequest(t.getNome(), t.getDescricao(),
                    t.getDiametroCm(), t.getFatias(), t.getMaxSabores(), t.getMultiplicador(),
                    t.getOrdemExibicao(), t.getAtivo()));
        }
        TamanhoMapper.aplicarDados(candidato, dados);
        String erro = validar(candidato);
        // A exceção interrompe a transação antes de qualquer consulta de duplicidade.
        if (erro != null) throw new DadosInvalidos(erro);
        boolean novo = t.getId() == null;
        boolean repetido = novo
                ? repository.existsByEmpresaIdAndNomeIgnoreCase(t.getEmpresaId(), candidato.getNome())
                : repository.existsByEmpresaIdAndNomeIgnoreCaseAndIdNot(t.getEmpresaId(), candidato.getNome(), t.getId());
        if (repetido) throw new DadosInvalidos(novo
                ? "Já existe um tamanho com esse nome nesta empresa."
                : "Já existe outro tamanho com esse nome.");
        TamanhoMapper.aplicarDados(t, dados);
        return TamanhoMapper.resposta(repository.saveAndFlush(t));
    }

    @Transactional
    public Optional<TamanhoResponse> alterarStatus(Long id, Boolean ativo) {
        if (ativo == null) throw new DadosInvalidos("Informe o status do tamanho.");
        return localizar(id).map(t -> {
            t.setAtivo(ativo);
            return TamanhoMapper.resposta(repository.saveAndFlush(t));
        });
    }

    @Transactional
    public boolean desativar(Long id) {
        return alterarStatus(id, false).isPresent();
    }

    private String validar(Tamanho tamanho) {

        if (tamanho.getNome() == null
                || tamanho.getNome().isBlank()) {

            return "Informe o nome do tamanho.";
        }

        if (tamanho.getNome().length() > 50) {

            return "O nome deve possuir até 50 caracteres.";
        }

        if (tamanho.getDescricao() != null
                && tamanho.getDescricao().length() > 250) {

            return "A descrição deve possuir até 250 caracteres.";
        }

        BigDecimal diametro = tamanho.getDiametroCm();

        if (diametro != null) {

            if (diametro.compareTo(BigDecimal.ZERO) <= 0
                    || diametro.compareTo(new BigDecimal("999.99")) > 0
                    || diametro.stripTrailingZeros().scale() > 2) {

                return "Informe um diâmetro positivo, com até duas casas decimais.";
            }
        }

        if (tamanho.getFatias() == null
                || tamanho.getFatias() < 1
                || tamanho.getFatias() > 100) {

            return "A quantidade de fatias deve estar entre 1 e 100.";
        }

        if (tamanho.getMaxSabores() != null && (tamanho.getMaxSabores() < 1
                || tamanho.getMaxSabores() > tamanho.getFatias())) {

            return "A quantidade de sabores deve estar entre 1 e o número de fatias.";
        }

        BigDecimal multiplicador = tamanho.getMultiplicador();

        if (multiplicador == null
                || multiplicador.compareTo(BigDecimal.ZERO) <= 0
                || multiplicador.compareTo(new BigDecimal("999.999")) > 0
                || multiplicador.stripTrailingZeros().scale() > 3) {

            return "Informe um multiplicador positivo, com até três casas decimais.";
        }

        if (tamanho.getOrdemExibicao() != null && (tamanho.getOrdemExibicao() < 0
                || tamanho.getOrdemExibicao() > 9999)) {

            return "A ordem de exibição deve estar entre 0 e 9999.";
        }

        return null;
    }
}
