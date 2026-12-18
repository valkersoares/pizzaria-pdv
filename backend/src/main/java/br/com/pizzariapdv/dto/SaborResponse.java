package br.com.pizzariapdv.dto;

import br.com.pizzariapdv.model.Sabor;

public record SaborResponse(Long id, Long empresaId, String nome, String descricao, Boolean ativo) {
    public static SaborResponse de(Sabor s) {
        return new SaborResponse(s.getId(), s.getEmpresaId(), s.getNome(), s.getDescricao(), s.getAtivo());
    }
}
