package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.ImpressaoResposta;
import br.com.pizzariapdv.model.FilaImpressao;

public final class FilaImpressaoMapper {
    private FilaImpressaoMapper() {}

    public static ImpressaoResposta resposta(FilaImpressao item) {
        return new ImpressaoResposta(
                item.getId(),
                item.getEmpresaId(),
                item.getPedidoId(),
                item.getTipoDocumento(),
                item.getSetor(),
                item.getChaveIdempotencia(),
                item.getConteudo(),
                item.getStatus(),
                item.getTentativas(),
                item.getMaximoTentativas(),
                item.getPrioridade(),
                item.getQuantidadeVias(),
                item.getReimpressao(),
                item.getImpressaoOrigemId(),
                item.getImpressoraDestino(),
                item.getUltimoErro(),
                item.getCriadoEm(),
                item.getAtualizadoEm(),
                item.getProximaTentativaEm(),
                item.getProcessamentoIniciadoEm(),
                item.getEnviadoEm(),
                item.getCanceladoEm());
    }
}
