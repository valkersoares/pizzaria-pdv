package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.FilaImpressao;
import br.com.pizzariapdv.repository.FilaImpressaoRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import java.util.Set;
import java.util.UUID;

@Service
public class GerenciamentoImpressaoService {

    private static final List<String> STATUS_VALIDOS = List.of(
            "PENDENTE",
            "PROCESSANDO",
            "ENVIADO",
            "FALHA",
            "INCERTO",
            "CANCELADO"
    );

    private final FilaImpressaoRepository repository;

    @PersistenceContext
    private EntityManager entityManager;

    public GerenciamentoImpressaoService(
            FilaImpressaoRepository repository) {

        this.repository = repository;
    }

    // =====================================================
    // HISTORICO DE IMPRESSOES
    // =====================================================

    @Transactional(readOnly = true)
    public Page<FilaImpressao> consultar(Long empresa, String status, String setor,
            Long pedido, Long documento, int pagina, int tamanho) {
        validarEmpresa(empresa);
        if (status != null && !STATUS_VALIDOS.contains(status))
            throw erro("Situação inválida.");
        if (setor != null && !Set.of("GERAL","CAIXA","COZINHA","DELIVERY").contains(setor))
            throw erro("Setor inválido.");
        if (pedido != null) validarId(pedido);
        if (documento != null) validarId(documento);
        if (pagina < 0 || tamanho < 1 || tamanho > 100 || (long)pagina*tamanho > Integer.MAX_VALUE)
            throw erro("Paginação inválida.");
        return repository.consultarFila(empresa,status,setor,pedido,documento,PageRequest.of(pagina,tamanho));
    }

    @Transactional(readOnly = true)
    public Page<FilaImpressao> listar(
            Long empresaId,
            String status,
            int pagina,
            int tamanho) {

        validarEmpresa(empresaId);

        PageRequest paginacao = PageRequest.of(
                Math.max(0, pagina),
                Math.max(1, Math.min(tamanho, 100))
        );

        if (status == null
                || status.isBlank()
                || "TODOS".equalsIgnoreCase(status)) {

            return repository
                    .findByEmpresaIdOrderByCriadoEmDesc(
                            empresaId,
                            paginacao);
        }

        String statusFinal = status.trim()
                .toUpperCase(Locale.ROOT);

        if (!STATUS_VALIDOS.contains(statusFinal)) {
            throw erro("Status de impressao invalido.");
        }

        return repository
                .findByEmpresaIdAndStatusOrderByCriadoEmDesc(
                        empresaId,
                        statusFinal,
                        paginacao);
    }

    // =====================================================
    // BUSCAR IMPRESSAO
    // =====================================================

    @Transactional(readOnly = true)
    public FilaImpressao buscar(
            Long empresaId,
            Long impressaoId) {

        validarEmpresa(empresaId);
        validarId(impressaoId);

        return repository
                .findByIdAndEmpresaId(impressaoId, empresaId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Impressao nao encontrada."));
    }

    // =====================================================
    // IMPRESSOES POR PEDIDO
    // =====================================================

    @Transactional(readOnly = true)
    public List<FilaImpressao> listarPorPedido(
            Long empresaId,
            Long pedidoId) {

        validarEmpresa(empresaId);
        validarId(pedidoId);

        return repository
                .findByEmpresaIdAndPedidoIdOrderByCriadoEmDesc(
                        empresaId,
                        pedidoId);
    }

    // =====================================================
    // INDICADORES DA FILA
    // =====================================================

    @Transactional(readOnly = true)
    public Map<String, Object> resumo(Long empresaId) {

        validarEmpresa(empresaId);

        Map<String, Object> resultado = new LinkedHashMap<>();

        long total = 0;

        Map<String, Long> contagens = new LinkedHashMap<>();
        for (Object[] linha : repository.contarPorStatus(empresaId)) {
            contagens.put((String) linha[0], ((Number) linha[1]).longValue());
        }
        for (String status : STATUS_VALIDOS) {
            long quantidade = contagens.getOrDefault(status, 0L);
            resultado.put(
                    status.toLowerCase(Locale.ROOT),
                    quantidade);

            total += quantidade;
        }

        resultado.put("total", total);

        return resultado;
    }

    // =====================================================
    // REIMPRESSAO
    // =====================================================

    @Transactional
    public FilaImpressao reimprimir(Long empresaId, Long impressaoId) {
        return reimprimir(empresaId, impressaoId, null);
    }

    @Transactional
    public FilaImpressao reimprimir(
            Long empresaId, Long impressaoId, String chaveOperacao) {

        FilaImpressao original = buscarParaAlteracao(empresaId, impressaoId);
        String chave = null;
        if (chaveOperacao != null) {
            try {
                UUID uuid = UUID.fromString(chaveOperacao);
                if (!uuid.toString().equalsIgnoreCase(chaveOperacao)) {
                    throw new IllegalArgumentException();
                }
                chave = "REIMPRESSAO:" + impressaoId + ":" + uuid;
            } catch (IllegalArgumentException e) {
                throw erro("Chave de operacao invalida. Informe um UUID.");
            }
            var existente = repository.findByEmpresaIdAndChaveIdempotencia(
                    empresaId, chave);
            if (existente.isPresent()) {
                return existente.get();
            }
        }

        if (!"ENVIADO".equals(original.getStatus())) {
            throw conflito("Somente impressoes enviadas podem ser reimpressas.");
        }

        boolean copiaEmAberto = repository
                .findByEmpresaIdAndImpressaoOrigemIdOrderByCriadoEmDesc(
                        empresaId, impressaoId)
                .stream().anyMatch(copia -> Set.of(
                        "PENDENTE", "PROCESSANDO", "INCERTO", "FALHA")
                        .contains(copia.getStatus()));
        if (copiaEmAberto) {
            throw conflito("Ja existe uma reimpressao em aberto. Consulte a fila.");
        }

        return criarCopia(original, chave);
    }

    // =====================================================
    // NOVA TENTATIVA APOS FALHA
    // =====================================================

    @Transactional
    public FilaImpressao tentarNovamente(
            Long empresaId,
            Long impressaoId) {

        FilaImpressao impressao =
                buscarParaAlteracao(empresaId, impressaoId);

        if (!"FALHA".equals(impressao.getStatus())) {

            throw conflito(
                    "Somente impressoes com falha "
                    + "podem ser reenviadas automaticamente.");
        }

        impressao.setStatus("PENDENTE");
        impressao.setTentativas(0);
        impressao.setUltimoErro(null);
        impressao.setProcessamentoIniciadoEm(null);
        impressao.setProximaTentativaEm(LocalDateTime.now());
        impressao.setAtualizadoEm(LocalDateTime.now());

        return repository.saveAndFlush(impressao);
    }

    // =====================================================
    // RECUPERACAO DE IMPRESSAO INCERTA
    // =====================================================

    @Transactional
    public FilaImpressao recuperarIncerta(
            Long empresaId,
            Long impressaoId,
            boolean confirmouNaoImpressao) {

        FilaImpressao original =
                buscarParaAlteracao(empresaId, impressaoId);

        if (!"INCERTO".equals(original.getStatus())) {

            throw conflito(
                    "A impressao nao possui status incerto.");
        }

        if (!confirmouNaoImpressao) {

            throw erro(
                    "Confirme fisicamente que o documento "
                    + "nao foi impresso antes de reenviar.");
        }

        if (!repository
                .findByEmpresaIdAndImpressaoOrigemIdOrderByCriadoEmDesc(
                        empresaId,
                        impressaoId)
                .isEmpty()) {

            throw conflito(
                    "Ja existe uma recuperacao para esta impressao.");
        }

        return criarCopia(original);
    }

    // =====================================================
    // CANCELAR IMPRESSAO PENDENTE
    // =====================================================

    @Transactional
    public FilaImpressao cancelar(
            Long empresaId,
            Long impressaoId) {

        FilaImpressao impressao =
                buscarParaAlteracao(empresaId, impressaoId);

        if (!"PENDENTE".equals(impressao.getStatus())
                && !"FALHA".equals(impressao.getStatus())) {

            throw conflito(
                    "Somente impressoes pendentes ou "
                    + "com falha podem ser canceladas.");
        }

        LocalDateTime agora = LocalDateTime.now();

        impressao.setStatus("CANCELADO");
        impressao.setCanceladoEm(agora);
        impressao.setAtualizadoEm(agora);
        impressao.setProximaTentativaEm(null);
        impressao.setProcessamentoIniciadoEm(null);

        return repository.saveAndFlush(impressao);
    }

    // =====================================================
    // HISTORICO DE REIMPRESSOES
    // =====================================================

    @Transactional(readOnly = true)
    public List<FilaImpressao> listarReimpressoes(
            Long empresaId,
            Long impressaoId) {

        buscar(empresaId, impressaoId);

        return repository
                .findByEmpresaIdAndImpressaoOrigemIdOrderByCriadoEmDesc(
                        empresaId,
                        impressaoId);
    }

    // =====================================================
    // CRIAR COPIA DO DOCUMENTO
    // =====================================================

    private FilaImpressao criarCopia(FilaImpressao original) {
        return criarCopia(original, null);
    }

    private FilaImpressao criarCopia(FilaImpressao original, String chave) {

        LocalDateTime agora = LocalDateTime.now();

        FilaImpressao copia = new FilaImpressao();

        copia.setEmpresaId(original.getEmpresaId());
        copia.setPedidoId(original.getPedidoId());
        copia.setTipoDocumento(original.getTipoDocumento());
        copia.setSetor(original.getSetor());

        copia.setChaveIdempotencia(
                chave != null ? chave : "REIMPRESSAO:"
                + original.getId()
                + ":"
                + UUID.randomUUID());

        copia.setConteudo(
                "******** REIMPRESSAO ********\n"
                + "DOCUMENTO ORIGINAL: "
                + original.getId()
                + "\n\n"
                + original.getConteudo());

        copia.setStatus("PENDENTE");
        copia.setTentativas(0);
        copia.setMaximoTentativas(3);
        copia.setPrioridade(original.getPrioridade());
        copia.setQuantidadeVias(original.getQuantidadeVias());

        copia.setReimpressao(true);
        copia.setImpressaoOrigemId(original.getId());

        copia.setCriadoEm(agora);
        copia.setAtualizadoEm(agora);
        copia.setProximaTentativaEm(agora);

        return repository.saveAndFlush(copia);
    }

    // =====================================================
    // BLOQUEIO PARA ALTERACOES CONCORRENTES
    // =====================================================

    private FilaImpressao buscarParaAlteracao(
            Long empresaId,
            Long impressaoId) {

        validarEmpresa(empresaId);
        validarId(impressaoId);

        return entityManager.createQuery(
                """
                SELECT f FROM FilaImpressao f
                WHERE f.id = :id
                AND f.empresaId = :empresaId
                """,
                FilaImpressao.class)

                .setParameter("id", impressaoId)
                .setParameter("empresaId", empresaId)
                .setLockMode(LockModeType.PESSIMISTIC_WRITE)
                .getResultList()
                .stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Impressao nao encontrada."));
    }

    // =====================================================
    // VALIDACOES
    // =====================================================

    private void validarEmpresa(Long empresaId) {

        if (empresaId == null || empresaId <= 0) {
            throw erro("Empresa invalida.");
        }
    }

    private void validarId(Long id) {

        if (id == null || id <= 0) {
            throw erro("Identificador invalido.");
        }
    }

    private ResponseStatusException erro(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                mensagem);
    }

    private ResponseStatusException conflito(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                mensagem);
    }
}