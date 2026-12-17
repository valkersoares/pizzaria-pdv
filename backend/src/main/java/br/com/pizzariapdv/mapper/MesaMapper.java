package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.MesaRequest;
import br.com.pizzariapdv.dto.MesaResponse;
import br.com.pizzariapdv.model.Mesa;

public final class MesaMapper {
    private MesaMapper() {}

    public static void aplicar(Mesa mesa, MesaRequest dados, String statusValidado) {
        mesa.setNumero(dados.getNumero());
        mesa.setCapacidade(dados.getCapacidade());
        mesa.setStatus(statusValidado);
    }

    public static MesaResponse resposta(Mesa mesa) {
        return new MesaResponse(mesa.getId(), mesa.getEmpresaId(), mesa.getNumero(),
                mesa.getCapacidade(), mesa.getStatus());
    }
}
