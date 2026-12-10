package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.ConfiguracaoImpressao;
import br.com.pizzariapdv.model.FilaImpressao;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;

@Service
@ConditionalOnProperty(
        name = "impressao.fila.habilitada",
        havingValue = "true",
        matchIfMissing = false
)
public class ExecutorImpressaoService {

    private static final Logger log =
            LoggerFactory.getLogger(
                    ExecutorImpressaoService.class);

    private static final int LIMITE_POR_CICLO = 20;

    private final ProcessamentoImpressaoService processamento;
    private final TransporteImpressaoService transporte;
    private final ConfiguracaoImpressaoService configuracoes;

    private final AtomicBoolean executando =
            new AtomicBoolean(false);

    public ExecutorImpressaoService(
            ProcessamentoImpressaoService processamento,
            TransporteImpressaoService transporte,
            ConfiguracaoImpressaoService configuracoes) {

        this.processamento = processamento;
        this.transporte = transporte;
        this.configuracoes = configuracoes;
    }

    // =====================================================
    // PROCESSAMENTO AUTOMATICO DA FILA
    // =====================================================

    @Scheduled(
            fixedDelayString =
                    "${impressao.fila.intervalo-ms:1000}",
            initialDelayString =
                    "${impressao.fila.inicio-ms:5000}")
    public void processarFila() {

        if (!executando.compareAndSet(false, true)) {
            return;
        }

        try {

            for (int i = 0; i < LIMITE_POR_CICLO; i++) {

                Optional<FilaImpressao> proxima =
                        processamento.reservarProxima();

                if (proxima.isEmpty()) {
                    break;
                }

                processarDocumento(proxima.get());
            }

        } catch (Exception e) {

            log.error(
                    "Falha no processamento da fila de impressao.",
                    e);

        } finally {

            executando.set(false);
        }
    }

    // =====================================================
    // PROCESSAR DOCUMENTO
    // =====================================================

    private void processarDocumento(
            FilaImpressao impressao) {

        Long id = impressao.getId();
        Long empresaId = impressao.getEmpresaId();
        Integer tentativa = impressao.getTentativas();

        ConfiguracaoImpressao configuracao;

        try {

            configuracao = configuracoes.resolver(
                    empresaId,
                    impressao.getSetor());

            if (!Boolean.TRUE.equals(
                    configuracao.getAtivo())) {

                processamento.registrarFalha(
                        id,
                        empresaId,
                        tentativa,
                        "Impressora do setor desativada.");

                return;
            }

        } catch (Exception e) {

            processamento.registrarFalha(
                    id,
                    empresaId,
                    tentativa,
                    mensagemErro(e));

            return;
        }

        // =================================================
        // ENCAMINHAR DOCUMENTO PARA A IMPRESSORA
        // =================================================

        TransporteImpressaoService.ResultadoEnvio resultado;

        try {

            resultado = transporte.enviar(
                    id,
                    empresaId,
                    impressao.getConteudo(),
                    configuracao.getModo(),
                    configuracao.getNomeImpressora(),
                    configuracao.getIp(),
                    configuracao.getPorta(),
                    impressao.getQuantidadeVias(),
                    Boolean.TRUE.equals(configuracao.getCorteAutomatico()));

        } catch (Exception e) {

            processamento.registrarIncerto(
                    id,
                    empresaId,
                    tentativa,
                    mensagemErro(e));

            log.error(
                    "Resultado incerto na impressao {}.",
                    id,
                    e);

            return;
        }

        // =================================================
        // REGISTRAR RESULTADO DO PROCESSAMENTO
        // =================================================

        boolean atualizado = switch (resultado.estado()) {

            case ENVIADO ->
                    processamento.registrarEnviado(
                            id,
                            empresaId,
                            tentativa,
                            resultado.destino());

            case FALHA ->
                    processamento.registrarFalha(
                            id,
                            empresaId,
                            tentativa,
                            resultado.mensagem());

            case INCERTO ->
                    processamento.registrarIncerto(
                            id,
                            empresaId,
                            tentativa,
                            resultado.mensagem());
        };

        if (!atualizado) {

            log.warn(
                    "Estado da impressao {} alterado "
                    + "durante o processamento.",
                    id);

            return;
        }

        registrarLog(
                impressao,
                configuracao,
                resultado);
    }

    // =====================================================
    // REGISTRO OPERACIONAL
    // =====================================================

    private void registrarLog(
            FilaImpressao impressao,
            ConfiguracaoImpressao configuracao,
            TransporteImpressaoService.ResultadoEnvio resultado) {

        switch (resultado.estado()) {

            case ENVIADO -> log.info(
                    "Documento {} processado. "
                    + "Empresa: {}. "
                    + "Tipo: {}. "
                    + "Setor: {}. "
                    + "Modo: {}.",
                    impressao.getId(),
                    impressao.getEmpresaId(),
                    impressao.getTipoDocumento(),
                    impressao.getSetor(),
                    configuracao.getModo());

            case FALHA -> log.warn(
                    "Falha na impressao {}. Tentativa: {}.",
                    impressao.getId(),
                    impressao.getTentativas());

            case INCERTO -> log.warn(
                    "Impressao {} com resultado incerto. "
                    + "Necessaria verificacao manual.",
                    impressao.getId());
        }
    }

    // =====================================================
    // RECUPERAR PROCESSAMENTOS INTERROMPIDOS
    // =====================================================

    @Scheduled(
            fixedDelayString =
                    "${impressao.fila.recuperacao-ms:60000}",
            initialDelay = 15000)
    public void recuperarInterrompidos() {

        try {

            int quantidade =
                    processamento.recuperarInterrompidos();

            if (quantidade > 0) {

                log.warn(
                        "{} impressoes interrompidas "
                        + "marcadas para verificacao manual.",
                        quantidade);
            }

        } catch (Exception e) {

            log.error(
                    "Falha ao recuperar impressoes interrompidas.",
                    e);
        }
    }

    // =====================================================
    // TRATAMENTO DE ERROS
    // =====================================================

    private String mensagemErro(Exception e) {

        return e.getMessage() == null
                ? e.getClass().getSimpleName()
                : e.getMessage();
    }
}