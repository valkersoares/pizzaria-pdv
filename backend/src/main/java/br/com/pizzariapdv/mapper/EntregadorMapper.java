package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.EntregadorResposta;
import br.com.pizzariapdv.model.Entregador;

public final class EntregadorMapper {
    private EntregadorMapper() {}

    public static EntregadorResposta resposta(Entregador e) {
        return new EntregadorResposta(e.getId(), e.getEmpresaId(), e.getNome(),
                e.getTelefone(), e.getVeiculo(), e.getAtivo(), e.getCriadoEm());
    }
}
