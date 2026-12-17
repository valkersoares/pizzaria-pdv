package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.AdicionalRequest;
import br.com.pizzariapdv.dto.AdicionalResponse;
import br.com.pizzariapdv.mapper.AdicionalMapper;
import br.com.pizzariapdv.model.Adicional;
import br.com.pizzariapdv.repository.AdicionalRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AdicionalService {
    private static final Set<String> TIPOS_VALIDOS =
            Set.of("BORDA", "COMPLEMENTO");

    private static final BigDecimal PRECO_MAXIMO =
            new BigDecimal("99999999.99");

    private final AdicionalRepository repository;
    private final EmpresaAtual empresaAtual;

    public AdicionalService(AdicionalRepository repository, EmpresaAtual empresaAtual) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    public static class DadosInvalidos extends RuntimeException {
        public DadosInvalidos(String mensagem) { super(mensagem); }
    }

    public List<AdicionalResponse> listar(String tipo, Boolean ativo, String busca) {

        Long idEmpresa = empresaAtual.idObrigatorio();

        String tipoFiltro = normalizarTipo(tipo);

        String texto = busca == null
                ? ""
                : busca.trim().toLowerCase(Locale.ROOT);

        return repository
                .findByEmpresaIdOrderByOrdemExibicaoAscNomeAsc(idEmpresa)
                .stream()
                .filter(a -> tipoFiltro == null
                        || tipoFiltro.equals(a.getTipo()))
                .filter(a -> ativo == null
                        || ativo.equals(a.getAtivo()))
                .filter(a -> {

                    if (texto.isEmpty()) {
                        return true;
                    }

                    String nome = a.getNome() == null
                            ? ""
                            : a.getNome().toLowerCase(Locale.ROOT);

                    String descricao = a.getDescricao() == null
                            ? ""
                            : a.getDescricao().toLowerCase(Locale.ROOT);

                    return nome.contains(texto)
                            || descricao.contains(texto);
                })
                .map(AdicionalMapper::resposta).toList();
    }

    public List<AdicionalResponse> listarAtivos(String tipo) {
        Long empresa = empresaAtual.idObrigatorio();
        String filtro = normalizarTipo(tipo);
        List<Adicional> ativos = filtro == null
                ? repository.findByEmpresaIdAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(empresa)
                : repository.findByEmpresaIdAndTipoAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(empresa, filtro);
        return ativos.stream().map(AdicionalMapper::resposta).toList();
    }

    public Map<String, Long> resumo() {

        Long empresaId = empresaAtual.idObrigatorio();

        return Map.of(
                "total",
                repository.countByEmpresaId(empresaId),

                "ativos",
                repository.countByEmpresaIdAndAtivoTrue(empresaId),

                "inativos",
                repository.countByEmpresaIdAndAtivoFalse(empresaId),

                "bordas",
                repository.countByEmpresaIdAndTipo(
                        empresaId, "BORDA"
                ),

                "complementos",
                repository.countByEmpresaIdAndTipo(
                        empresaId, "COMPLEMENTO"
                ),

                "bordasAtivas",
                repository.countByEmpresaIdAndTipoAndAtivoTrue(
                        empresaId, "BORDA"
                ),

                "complementosAtivos",
                repository.countByEmpresaIdAndTipoAndAtivoTrue(
                        empresaId, "COMPLEMENTO"
                )
        );
    }

    private Optional<Adicional> localizar(Long id) {
        return repository.findByIdAndEmpresaId(id, empresaAtual.idObrigatorio());
    }

    public Optional<AdicionalResponse> buscar(Long id) {
        return localizar(id).map(AdicionalMapper::resposta);
    }

    @Transactional
    public AdicionalResponse criar(AdicionalRequest dados) {
        Adicional t = new Adicional();
        t.setEmpresaId(empresaAtual.idObrigatorio());
        return salvar(t, dados);
    }

    @Transactional
    public Optional<AdicionalResponse> atualizar(Long id, AdicionalRequest dados) {
        return localizar(id).map(t -> salvar(t, dados));
    }

    private AdicionalResponse salvar(Adicional t, AdicionalRequest dados) {
        Adicional candidato = new Adicional();
        if (t.getId() != null) AdicionalMapper.copiar(t, candidato);
        AdicionalMapper.aplicarDados(candidato, dados);
        String erro = validar(candidato);
        // A exceção interrompe a transação antes de qualquer consulta de duplicidade.
        if (erro != null) throw new DadosInvalidos(erro);
        boolean novo = t.getId() == null;
        boolean repetido = novo
                ? repository.existsByEmpresaIdAndNomeIgnoreCase(t.getEmpresaId(), candidato.getNome())
                : repository.existsByEmpresaIdAndNomeIgnoreCaseAndIdNot(t.getEmpresaId(), candidato.getNome(), t.getId());
        if (repetido) throw new DadosInvalidos(novo
                ? "Já existe um adicional com esse nome nesta empresa."
                : "Já existe outro adicional com esse nome.");
        AdicionalMapper.copiar(candidato, t);
        return AdicionalMapper.resposta(repository.saveAndFlush(t));
    }

    @Transactional
    public Optional<AdicionalResponse> alterarStatus(Long id, Boolean ativo) {
        if (ativo == null) throw new DadosInvalidos("Informe a situação do adicional.");
        return localizar(id).map(t -> {
            t.setAtivo(ativo);
            return AdicionalMapper.resposta(repository.saveAndFlush(t));
        });
    }

    @Transactional
    public boolean desativar(Long id) {
        return alterarStatus(id, false).isPresent();
    }

    private String validar(Adicional adicional) {

        if (adicional.getNome() == null
                || adicional.getNome().isBlank()) {

            return "Informe o nome do adicional.";
        }

        if (adicional.getNome().length() > 100) {
            return "O nome deve possuir até 100 caracteres.";
        }

        if (adicional.getDescricao() != null
                && adicional.getDescricao().length() > 250) {

            return "A descrição deve possuir até 250 caracteres.";
        }

        if (adicional.getTipo() == null
                || !TIPOS_VALIDOS.contains(adicional.getTipo())) {

            return "Tipo inválido. Utilize BORDA ou COMPLEMENTO.";
        }

        BigDecimal preco = adicional.getPreco();

        if (preco == null
                || preco.compareTo(BigDecimal.ZERO) < 0) {

            return "O preço não pode ser negativo.";
        }

        if (preco.compareTo(PRECO_MAXIMO) > 0) {
            return "O preço ultrapassa o limite permitido.";
        }

        if (preco.stripTrailingZeros().scale() > 2) {
            return "O preço deve possuir até duas casas decimais.";
        }

        Integer quantidade = adicional.getQuantidadeMaxima();

        if (quantidade == null
                || quantidade < 1
                || quantidade > 100) {

            return "A quantidade máxima deve estar entre 1 e 100.";
        }

        Integer ordem = adicional.getOrdemExibicao();

        if (ordem == null
                || ordem < 0
                || ordem > 9999) {

            return "A ordem de exibição deve estar entre 0 e 9999.";
        }

        return null;
    }

    // =====================================================
    // MÉTODOS AUXILIARES
    // =====================================================

    private String normalizarTipo(String tipo) {

        if (tipo == null || tipo.isBlank()) {
            return null;
        }

        return tipo.trim().toUpperCase(Locale.ROOT);
    }
}
