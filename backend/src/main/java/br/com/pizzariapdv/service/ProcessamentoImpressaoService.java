package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.FilaImpressao;
import br.com.pizzariapdv.repository.FilaImpressaoRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Service
public class ProcessamentoImpressaoService {

    private final FilaImpressaoRepository repository;

    public ProcessamentoImpressaoService(
            FilaImpressaoRepository repository) {

        this.repository = repository;
    }

    // =====================================================
    // RESERVAR PROXIMA IMPRESSAO
    // =====================================================

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Optional<FilaImpressao> reservarProxima() {

        return repository.buscarProximaParaProcessamento()
                .map(impressao -> {

                    impressao.setStatus("PROCESSANDO");

                    impressao.setTentativas(
                            impressao.getTentativas() + 1);

                    impressao.setProcessamentoIniciadoEm(
                            LocalDateTime.now());

                    impressao.setProximaTentativaEm(null);

                    return repository.saveAndFlush(impressao);
                });
    }

    // =====================================================
    // REGISTRAR ENVIO COM SUCESSO
    // =====================================================

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean registrarEnviado(
            Long id,
            Long empresaId,
            Integer tentativa,
            String destino) {

        FilaImpressao impressao =
                buscarEmProcessamento(id, empresaId, tentativa);

        if (impressao == null) {
            return false;
        }

        impressao.setStatus("ENVIADO");
        impressao.setEnviadoEm(LocalDateTime.now());
        impressao.setImpressoraDestino(limitar(destino, 250));
        impressao.setUltimoErro(null);
        impressao.setProximaTentativaEm(null);
        impressao.setProcessamentoIniciadoEm(null);

        repository.saveAndFlush(impressao);

        return true;
    }

    // =====================================================
    // REGISTRAR FALHA COM REENVIO SEGURO
    // =====================================================

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean registrarFalha(
            Long id,
            Long empresaId,
            Integer tentativa,
            String erro) {

        FilaImpressao impressao =
                buscarEmProcessamento(id, empresaId, tentativa);

        if (impressao == null) {
            return false;
        }

        impressao.setUltimoErro(limitar(erro, 2000));
        impressao.setProcessamentoIniciadoEm(null);

        if (impressao.getTentativas()
                >= impressao.getMaximoTentativas()) {

            impressao.setStatus("FALHA");
            impressao.setProximaTentativaEm(null);

        } else {

            long segundos = Math.min(
                    300L,
                    15L * impressao.getTentativas());

            impressao.setStatus("PENDENTE");

            impressao.setProximaTentativaEm(
                    LocalDateTime.now().plusSeconds(segundos));
        }

        repository.saveAndFlush(impressao);

        return true;
    }

    // =====================================================
    // REGISTRAR RESULTADO INCERTO
    // =====================================================

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean registrarIncerto(
            Long id,
            Long empresaId,
            Integer tentativa,
            String motivo) {

        FilaImpressao impressao =
                buscarEmProcessamento(id, empresaId, tentativa);

        if (impressao == null) {
            return false;
        }

        marcarIncerto(impressao, motivo);

        repository.saveAndFlush(impressao);

        return true;
    }

    // =====================================================
    // RECUPERAR PROCESSAMENTOS INTERROMPIDOS
    // =====================================================

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int recuperarInterrompidos() {

        LocalDateTime limite =
                LocalDateTime.now().minusMinutes(10);

        List<FilaImpressao> registros =
                repository.buscarProcessamentosInterrompidos(
                        limite);

        for (FilaImpressao impressao : registros) {

            marcarIncerto(
                    impressao,
                    "Processamento interrompido sem "
                    + "confirmacao do envio.");
        }

        repository.saveAllAndFlush(registros);

        return registros.size();
    }

    // =====================================================
    // CONTROLE TRANSACIONAL
    // =====================================================

    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;

    private FilaImpressao buscarEmProcessamento(
            Long id,
            Long empresaId,
            Integer tentativa) {

        FilaImpressao impressao = entityManager.find(
                FilaImpressao.class,
                id,
                jakarta.persistence.LockModeType.PESSIMISTIC_WRITE
        );

        if (impressao == null
                || !Objects.equals(
                        impressao.getEmpresaId(), empresaId)
                || !"PROCESSANDO".equals(
                        impressao.getStatus())
                || !Objects.equals(
                        impressao.getTentativas(), tentativa)) {

            return null;
        }

        return impressao;
    }

    // =====================================================
    // METODOS AUXILIARES
    // =====================================================

    private void marcarIncerto(
            FilaImpressao impressao,
            String motivo) {

        impressao.setStatus("INCERTO");
        impressao.setUltimoErro(limitar(motivo, 2000));
        impressao.setProximaTentativaEm(null);
        impressao.setProcessamentoIniciadoEm(null);
    }

    private String limitar(String texto, int tamanho) {

        if (texto == null) {
            return null;
        }

        return texto.length() <= tamanho
                ? texto
                : texto.substring(0, tamanho);
    }
}