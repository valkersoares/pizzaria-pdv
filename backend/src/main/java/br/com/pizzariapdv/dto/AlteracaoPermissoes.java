package br.com.pizzariapdv.dto;

import br.com.pizzariapdv.model.NivelPermissao;
import br.com.pizzariapdv.model.OperacaoPermissao;
import java.util.List;

public record AlteracaoPermissoes(String perfil, List<Item> alteracoes) {
    public record Item(OperacaoPermissao operacao, NivelPermissao anterior, NivelPermissao novo) {}
}
