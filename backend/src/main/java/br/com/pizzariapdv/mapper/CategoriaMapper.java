package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.CategoriaRequest;
import br.com.pizzariapdv.dto.CategoriaResponse;
import br.com.pizzariapdv.model.Categoria;
import java.util.List;

public final class CategoriaMapper {
    private CategoriaMapper() {}

    public static void aplicar(Categoria categoria, CategoriaRequest dados) {
        categoria.setNome(dados.nome().trim());
        categoria.setDescricao(dados.descricao());
        if (dados.temTamanho() != null) categoria.setTemTamanho(dados.temTamanho());
        if (dados.ativo() != null) categoria.setAtivo(dados.ativo());
    }

    public static CategoriaResponse resposta(Categoria c) {
        // O CRUD não carrega produtos. Mantém a lista vazia do contrato anterior.
        return new CategoriaResponse(c.getId(), c.getEmpresaId(), c.getNome(),
                c.getDescricao(), c.getTemTamanho(), c.getAtivo(), List.of());
    }
}
