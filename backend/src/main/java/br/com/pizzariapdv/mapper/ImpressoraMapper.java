package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.ImpressoraResposta;
import br.com.pizzariapdv.model.ConfiguracaoImpressao;

public final class ImpressoraMapper {
    private ImpressoraMapper() {}

    public static ImpressoraResposta resposta(ConfiguracaoImpressao item) {
        return new ImpressoraResposta(
                item.getId(),
                item.getEmpresaId(),
                item.getSetor(),
                item.getDescricao(),
                item.getModo(),
                item.getNomeImpressora(),
                item.getIp(),
                item.getPorta(),
                item.getLarguraBobina(),
                item.getQuantidadeVias(),
                item.getImpressaoAutomatica(),
                item.getCorteAutomatico(),
                item.getAtivo(),
                item.getCriadoEm(),
                item.getAtualizadoEm(),
                item.getLarguraCaracteres());
    }
}
