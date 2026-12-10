package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.FilaImpressao;
import br.com.pizzariapdv.repository.FilaImpressaoRepository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import java.util.Locale;
import java.util.Set;

@Service
public class FilaImpressaoService {

    private static final Set<String> SETORES = Set.of(
            "GERAL",
            "CAIXA",
            "COZINHA",
            "DELIVERY"
    );

    private static final Set<String> DOCUMENTOS = Set.of(
            "COMANDA_COZINHA",
            "COMPROVANTE_PEDIDO",
            "COMPROVANTE_PAGAMENTO",
            "COMPROVANTE_PARCIAL",
            "COMPROVANTE_ESTORNO",
            "VIA_ENTREGA",
            "CANCELAMENTO_ITEM",
            "CANCELAMENTO_PEDIDO",
            "TRANSFERENCIA_MESA",
            "TESTE"
    );

    private final FilaImpressaoRepository repository;
    private final JdbcTemplate jdbcTemplate;

    public FilaImpressaoService(
            FilaImpressaoRepository repository,
            JdbcTemplate jdbcTemplate) {

        this.repository = repository;
        this.jdbcTemplate = jdbcTemplate;
    }

    // =====================================================
    // REGISTRAR SOLICITACAO DE IMPRESSAO
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public FilaImpressao registrar(
            Long empresaId,
            Long pedidoId,
            String tipoDocumento,
            String setor,
            String chaveIdempotencia,
            String conteudo,
            Integer prioridade,
            Integer quantidadeVias) {

        validarEmpresa(empresaId);

        if (pedidoId != null && pedidoId <= 0) {
            throw new IllegalArgumentException(
                    "Pedido invalido.");
        }

        String documento = normalizar(tipoDocumento);
        String setorFinal = normalizar(setor);

        if (!DOCUMENTOS.contains(documento)) {
            throw new IllegalArgumentException(
                    "Tipo de documento invalido.");
        }

        if (!SETORES.contains(setorFinal)) {
            throw new IllegalArgumentException(
                    "Setor de impressao invalido.");
        }

        if (chaveIdempotencia == null
                || chaveIdempotencia.isBlank()
                || chaveIdempotencia.trim().length() > 180) {

            throw new IllegalArgumentException(
                    "Chave de impressao invalida.");
        }

        if (conteudo == null || conteudo.isBlank()) {
            throw new IllegalArgumentException(
                    "O documento de impressao esta vazio.");
        }

        int prioridadeFinal =
                prioridade == null ? 5 : prioridade;

        int vias =
                quantidadeVias == null ? 1 : quantidadeVias;

        if (prioridadeFinal < 1 || prioridadeFinal > 10) {
            throw new IllegalArgumentException(
                    "Prioridade de impressao invalida.");
        }

        if (vias < 1 || vias > 5) {
            throw new IllegalArgumentException(
                    "Quantidade de vias invalida.");
        }

        String chave = chaveIdempotencia.trim();

        // =================================================
        // VALIDAR PEDIDO DA EMPRESA
        // =================================================

        if (pedidoId != null) {

            Boolean existe = jdbcTemplate.queryForObject(
                    """
                    SELECT EXISTS (
                        SELECT 1
                        FROM pedidos
                        WHERE id = ?
                          AND empresa_id = ?
                    )
                    """,
                    Boolean.class,
                    pedidoId,
                    empresaId
            );

            if (!Boolean.TRUE.equals(existe)) {
                throw new IllegalArgumentException(
                        "Pedido nao encontrado na empresa.");
            }
        }

        // =================================================
        // INSERCAO ATOMICA SEM DUPLICIDADE
        // =================================================

        jdbcTemplate.update(
                """
                INSERT INTO fila_impressao (
                    empresa_id,
                    pedido_id,
                    tipo_documento,
                    setor,
                    chave_idempotencia,
                    conteudo,
                    status,
                    tentativas,
                    maximo_tentativas,
                    prioridade,
                    quantidade_vias,
                    reimpressao,
                    criado_em,
                    atualizado_em,
                    proxima_tentativa_em
                )
                VALUES (
                    ?, ?, ?, ?, ?, ?,
                    'PENDENTE',
                    0,
                    3,
                    ?, ?,
                    FALSE,
                    CURRENT_TIMESTAMP,
                    CURRENT_TIMESTAMP,
                    CURRENT_TIMESTAMP
                )
                ON CONFLICT (
                    empresa_id,
                    chave_idempotencia
                )
                DO NOTHING
                """,
                empresaId,
                pedidoId,
                documento,
                setorFinal,
                chave,
                conteudo,
                prioridadeFinal,
                vias
        );

        FilaImpressao registro = repository
                .findByEmpresaIdAndChaveIdempotencia(
                        empresaId,
                        chave)
                .orElseThrow(() ->
                        new IllegalStateException(
                                "Nao foi possivel registrar a impressao."));

        // Impede reutilizacao da mesma chave
        // para documentos diferentes.

        if (!java.util.Objects.equals(
                    registro.getPedidoId(), pedidoId)
                || !documento.equals(
                    registro.getTipoDocumento())
                || !setorFinal.equals(
                    registro.getSetor())
                || !conteudo.equals(
                    registro.getConteudo())
                || !java.util.Objects.equals(
                    registro.getPrioridade(), prioridadeFinal)
                || !java.util.Objects.equals(
                    registro.getQuantidadeVias(), vias)) {

            throw new IllegalStateException(
                    "Chave de impressao ja utilizada "
                    + "para outro documento.");
        }

        return registro;
    }

    // =====================================================
    // VALIDACOES
    // =====================================================

    private void validarEmpresa(Long empresaId) {

        if (empresaId == null || empresaId <= 0) {
            throw new IllegalArgumentException(
                    "Empresa invalida.");
        }
    }

    private String normalizar(String valor) {

        return valor == null
                ? ""
                : valor.trim().toUpperCase(Locale.ROOT);
    }
}