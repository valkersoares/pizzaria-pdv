package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Tamanho;
import br.com.pizzariapdv.repository.TamanhoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;

import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Locale;

@RestController
@RequestMapping("/api/tamanhos")
public class TamanhoController {

    private final TamanhoRepository repository;
    private final EmpresaAtual empresaAtual;

    public TamanhoController(
            TamanhoRepository repository,
            EmpresaAtual empresaAtual
    ) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // LISTAGEM E FILTROS
    // =====================================================

    @GetMapping
    public List<Tamanho> listar(
            @RequestParam(required = false) Long empresaId,
            @RequestParam(required = false) Boolean ativo,
            @RequestParam(required = false) String busca
    ) {
        Long idEmpresa = empresaAtual.id();

        String termo = busca == null
                ? ""
                : busca.trim().toLowerCase(Locale.ROOT);

        return repository
                .findByEmpresaIdOrderByOrdemExibicaoAscNomeAsc(idEmpresa)
                .stream()
                .filter(t -> ativo == null || ativo.equals(t.getAtivo()))
                .filter(t -> termo.isEmpty()
                        || t.getNome().toLowerCase(Locale.ROOT).contains(termo))
                .toList();
    }

    // =====================================================
    // TAMANHOS DISPONÍVEIS PARA O PDV
    // =====================================================

    @GetMapping("/ativos")
    public List<Tamanho> listarAtivos() {

        return repository
                .findByEmpresaIdAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
                        empresaAtual.id()
                );
    }

    // =====================================================
    // INDICADORES ADMINISTRATIVOS
    // =====================================================

    @GetMapping("/resumo")
    public Map<String, Long> resumo() {

        Long empresaId = empresaAtual.id();

        return Map.of(
                "total", repository.countByEmpresaId(empresaId),
                "ativos", repository.countByEmpresaIdAndAtivoTrue(empresaId),
                "inativos", repository.countByEmpresaIdAndAtivoFalse(empresaId)
        );
    }

    // =====================================================
    // CONSULTAR TAMANHO
    // =====================================================

    @GetMapping("/{id}")
    public ResponseEntity<Tamanho> buscar(@PathVariable Long id) {

        return repository
                .findByIdAndEmpresaId(id, empresaAtual.id())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // =====================================================
    // CADASTRAR TAMANHO
    // =====================================================

    @PostMapping
    @Transactional
    public ResponseEntity<?> criar(@RequestBody DadosTamanho dados) {

        Long empresaId = empresaAtual.id();

        Tamanho tamanho = new Tamanho();

        tamanho.setEmpresaId(empresaId);

        aplicarDados(tamanho, dados);

        String erro = validar(tamanho);

        if (erro != null) {
            return respostaErro(erro);
        }

        if (repository.existsByEmpresaIdAndNomeIgnoreCase(
                empresaId,
                tamanho.getNome()
        )) {
            return respostaErro(
                    "Já existe um tamanho com esse nome nesta empresa."
            );
        }

        return ResponseEntity.ok(repository.save(tamanho));
    }

    // =====================================================
    // ATUALIZAR TAMANHO
    // =====================================================

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> atualizar(
            @PathVariable Long id,
            @RequestBody DadosTamanho dados
    ) {
        Long empresaId = empresaAtual.id();

        Tamanho tamanho = repository
                .findByIdAndEmpresaId(id, empresaId)
                .orElse(null);

        if (tamanho == null) {
            return ResponseEntity.notFound().build();
        }

        // Valida uma cópia antes de modificar a entidade persistida.
        Tamanho atualizado = new Tamanho();

        atualizado.setEmpresaId(empresaId);
        atualizado.setNome(tamanho.getNome());
        atualizado.setDescricao(tamanho.getDescricao());
        atualizado.setDiametroCm(tamanho.getDiametroCm());
        atualizado.setFatias(tamanho.getFatias());
        atualizado.setMaxSabores(tamanho.getMaxSabores());
        atualizado.setMultiplicador(tamanho.getMultiplicador());
        atualizado.setOrdemExibicao(tamanho.getOrdemExibicao());
        atualizado.setAtivo(tamanho.getAtivo());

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
                    "Já existe outro tamanho com esse nome."
            );
        }

        tamanho.setNome(atualizado.getNome());
        tamanho.setDescricao(atualizado.getDescricao());
        tamanho.setDiametroCm(atualizado.getDiametroCm());
        tamanho.setFatias(atualizado.getFatias());
        tamanho.setMaxSabores(atualizado.getMaxSabores());
        tamanho.setMultiplicador(atualizado.getMultiplicador());
        tamanho.setOrdemExibicao(atualizado.getOrdemExibicao());
        tamanho.setAtivo(atualizado.getAtivo());

        return ResponseEntity.ok(repository.save(tamanho));
    }

    // =====================================================
    // ALTERAR DISPONIBILIDADE
    // =====================================================

    @PatchMapping("/{id}/status")
    @Transactional
    public ResponseEntity<?> alterarStatus(
            @PathVariable Long id,
            @RequestBody DadosStatus dados
    ) {
        if (dados.ativo() == null) {
            return respostaErro("Informe o status do tamanho.");
        }

        Tamanho tamanho = repository
                .findByIdAndEmpresaId(id, empresaAtual.id())
                .orElse(null);

        if (tamanho == null) {
            return ResponseEntity.notFound().build();
        }

        tamanho.setAtivo(dados.ativo());

        return ResponseEntity.ok(repository.save(tamanho));
    }

    // =====================================================
    // DESATIVAR SEM EXCLUIR O HISTÓRICO
    // =====================================================

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> desativar(@PathVariable Long id) {

        Tamanho tamanho = repository
                .findByIdAndEmpresaId(id, empresaAtual.id())
                .orElse(null);

        if (tamanho == null) {
            return ResponseEntity.notFound().build();
        }

        tamanho.setAtivo(false);

        repository.save(tamanho);

        return ResponseEntity.noContent().build();
    }

    // =====================================================
    // APLICAR DADOS
    // =====================================================

    private void aplicarDados(
            Tamanho tamanho,
            DadosTamanho dados
    ) {
        if (dados.nome() != null) {
            tamanho.setNome(dados.nome().trim());
        }

        if (dados.descricao() != null) {

            String descricao = dados.descricao().trim();

            tamanho.setDescricao(
                    descricao.isEmpty() ? null : descricao
            );
        }

        if (dados.diametroCm() != null) {
            tamanho.setDiametroCm(dados.diametroCm());
        }

        if (dados.fatias() != null) {
            tamanho.setFatias(dados.fatias());
        }

        if (dados.maxSabores() != null) {
            tamanho.setMaxSabores(dados.maxSabores());
        }

        if (dados.multiplicador() != null) {
            tamanho.setMultiplicador(dados.multiplicador());
        }

        if (dados.ordemExibicao() != null) {
            tamanho.setOrdemExibicao(dados.ordemExibicao());
        }

        if (dados.ativo() != null) {
            tamanho.setAtivo(dados.ativo());
        }
    }

    // =====================================================
    // VALIDAÇÕES
    // =====================================================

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

        if (tamanho.getMaxSabores() < 1
                || tamanho.getMaxSabores() > tamanho.getFatias()) {

            return "A quantidade de sabores deve estar entre 1 e o número de fatias.";
        }

        BigDecimal multiplicador = tamanho.getMultiplicador();

        if (multiplicador == null
                || multiplicador.compareTo(BigDecimal.ZERO) <= 0
                || multiplicador.compareTo(new BigDecimal("999.999")) > 0
                || multiplicador.stripTrailingZeros().scale() > 3) {

            return "Informe um multiplicador positivo, com até três casas decimais.";
        }

        if (tamanho.getOrdemExibicao() < 0
                || tamanho.getOrdemExibicao() > 9999) {

            return "A ordem de exibição deve estar entre 0 e 9999.";
        }

        return null;
    }

    // =====================================================
    // RESPOSTA PADRONIZADA
    // =====================================================

    private ResponseEntity<Map<String, String>> respostaErro(
            String mensagem
    ) {
        return ResponseEntity.badRequest().body(
                Map.of("erro", mensagem)
        );
    }

    // =====================================================
    // DTOs
    // =====================================================

    public record DadosTamanho(
            String nome,
            String descricao,
            BigDecimal diametroCm,
            Integer fatias,
            Integer maxSabores,
            BigDecimal multiplicador,
            Integer ordemExibicao,
            Boolean ativo
    ) {}

    public record DadosStatus(
            Boolean ativo
    ) {}
}