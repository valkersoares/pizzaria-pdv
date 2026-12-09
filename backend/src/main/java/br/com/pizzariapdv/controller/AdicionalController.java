package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Adicional;
import br.com.pizzariapdv.repository.AdicionalRepository;
import br.com.pizzariapdv.security.EmpresaAtual;

import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/adicionais")
public class AdicionalController {

    private static final Set<String> TIPOS_VALIDOS =
            Set.of("BORDA", "COMPLEMENTO");

    private static final BigDecimal PRECO_MAXIMO =
            new BigDecimal("99999999.99");

    private final AdicionalRepository repository;
    private final EmpresaAtual empresaAtual;

    public AdicionalController(
            AdicionalRepository repository,
            EmpresaAtual empresaAtual
    ) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // LISTAGEM, PESQUISA E FILTROS
    // =====================================================

    @GetMapping
    public List<Adicional> listar(
            @RequestParam(required = false) Long empresaId,
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) Boolean ativo,
            @RequestParam(required = false) String busca
    ) {

        Long idEmpresa = empresaAtual.id();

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
                .toList();
    }

    // =====================================================
    // ADICIONAIS ATIVOS
    // =====================================================

    @GetMapping("/ativos")
    public List<Adicional> listarAtivos(
            @RequestParam(required = false) String tipo
    ) {

        Long empresaId = empresaAtual.id();

        String tipoFiltro = normalizarTipo(tipo);

        if (tipoFiltro != null) {
            return repository
                    .findByEmpresaIdAndTipoAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
                            empresaId,
                            tipoFiltro
                    );
        }

        return repository
                .findByEmpresaIdAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
                        empresaId
                );
    }

    // =====================================================
    // INDICADORES ADMINISTRATIVOS
    // =====================================================

    @GetMapping("/resumo")
    public Map<String, Long> resumo() {

        Long empresaId = empresaAtual.id();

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

    // =====================================================
    // BUSCAR POR ID
    // =====================================================

    @GetMapping("/{id}")
    public ResponseEntity<Adicional> buscar(
            @PathVariable Long id
    ) {

        return repository
                .findByIdAndEmpresaId(id, empresaAtual.id())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // =====================================================
    // CADASTRAR ADICIONAL
    // =====================================================

    @PostMapping
    @Transactional
    public ResponseEntity<?> criar(
            @RequestBody DadosAdicional dados
    ) {

        Long empresaId = empresaAtual.id();

        Adicional adicional = new Adicional();

        adicional.setEmpresaId(empresaId);

        aplicarDados(adicional, dados);

        String erro = validar(adicional);

        if (erro != null) {
            return respostaErro(erro);
        }

        if (repository.existsByEmpresaIdAndNomeIgnoreCase(
                empresaId,
                adicional.getNome()
        )) {
            return respostaErro(
                    "Já existe um adicional com esse nome nesta empresa."
            );
        }

        return ResponseEntity.ok(
                repository.saveAndFlush(adicional)
        );
    }

    // =====================================================
    // ATUALIZAR ADICIONAL
    // =====================================================

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> atualizar(
            @PathVariable Long id,
            @RequestBody DadosAdicional dados
    ) {

        Long empresaId = empresaAtual.id();

        Adicional adicional = repository
                .findByIdAndEmpresaId(id, empresaId)
                .orElse(null);

        if (adicional == null) {
            return ResponseEntity.notFound().build();
        }

        // Valida em uma entidade temporária antes de
        // modificar o registro gerenciado pelo JPA.

        Adicional atualizado = new Adicional();

        atualizado.setEmpresaId(empresaId);
        atualizado.setNome(adicional.getNome());
        atualizado.setDescricao(adicional.getDescricao());
        atualizado.setTipo(adicional.getTipo());
        atualizado.setPreco(adicional.getPreco());
        atualizado.setQuantidadeMaxima(
                adicional.getQuantidadeMaxima()
        );
        atualizado.setOrdemExibicao(
                adicional.getOrdemExibicao()
        );
        atualizado.setAtivo(adicional.getAtivo());

        aplicarDados(atualizado, dados);

        String erro = validar(atualizado);

        if (erro != null) {
            return respostaErro(erro);
        }

        if (repository.existsByEmpresaIdAndNomeIgnoreCaseAndIdNot(
                empresaId,
                atualizado.getNome(),
                id
        )) {
            return respostaErro(
                    "Já existe outro adicional com esse nome."
            );
        }

        adicional.setNome(atualizado.getNome());
        adicional.setDescricao(atualizado.getDescricao());
        adicional.setTipo(atualizado.getTipo());
        adicional.setPreco(atualizado.getPreco());
        adicional.setQuantidadeMaxima(
                atualizado.getQuantidadeMaxima()
        );
        adicional.setOrdemExibicao(
                atualizado.getOrdemExibicao()
        );
        adicional.setAtivo(atualizado.getAtivo());

        return ResponseEntity.ok(
                repository.saveAndFlush(adicional)
        );
    }

    // =====================================================
    // ATIVAR OU DESATIVAR
    // =====================================================

    @PatchMapping("/{id}/status")
    @Transactional
    public ResponseEntity<?> alterarStatus(
            @PathVariable Long id,
            @RequestBody DadosStatus dados
    ) {

        if (dados.ativo() == null) {
            return respostaErro(
                    "Informe a situação do adicional."
            );
        }

        Adicional adicional = repository
                .findByIdAndEmpresaId(id, empresaAtual.id())
                .orElse(null);

        if (adicional == null) {
            return ResponseEntity.notFound().build();
        }

        adicional.setAtivo(dados.ativo());

        return ResponseEntity.ok(
                repository.saveAndFlush(adicional)
        );
    }

    // =====================================================
    // DESATIVAÇÃO LÓGICA
    // =====================================================

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> desativar(
            @PathVariable Long id
    ) {

        Adicional adicional = repository
                .findByIdAndEmpresaId(id, empresaAtual.id())
                .orElse(null);

        if (adicional == null) {
            return ResponseEntity.notFound().build();
        }

        adicional.setAtivo(false);

        repository.saveAndFlush(adicional);

        return ResponseEntity.noContent().build();
    }

    // =====================================================
    // APLICAR DADOS
    // =====================================================

    private void aplicarDados(
            Adicional adicional,
            DadosAdicional dados
    ) {

        if (dados.nome() != null) {
            adicional.setNome(dados.nome().trim());
        }

        if (dados.descricao() != null) {

            String descricao = dados.descricao().trim();

            adicional.setDescricao(
                    descricao.isEmpty() ? null : descricao
            );
        }

        if (dados.tipo() != null) {
            adicional.setTipo(
                    dados.tipo().trim().toUpperCase(Locale.ROOT)
            );
        }

        if (dados.preco() != null) {
            adicional.setPreco(dados.preco());
        }

        if (dados.quantidadeMaxima() != null) {
            adicional.setQuantidadeMaxima(
                    dados.quantidadeMaxima()
            );
        }

        if (dados.ordemExibicao() != null) {
            adicional.setOrdemExibicao(
                    dados.ordemExibicao()
            );
        }

        if (dados.ativo() != null) {
            adicional.setAtivo(dados.ativo());
        }
    }

    // =====================================================
    // VALIDAÇÕES
    // =====================================================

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

    private ResponseEntity<Map<String, String>> respostaErro(
            String mensagem
    ) {

        return ResponseEntity.badRequest()
                .body(Map.of("erro", mensagem));
    }

    // =====================================================
    // DTOs
    // =====================================================

    public record DadosAdicional(
            String nome,
            String descricao,
            String tipo,
            BigDecimal preco,
            Integer quantidadeMaxima,
            Integer ordemExibicao,
            Boolean ativo
    ) {}

    public record DadosStatus(
            Boolean ativo
    ) {}
}