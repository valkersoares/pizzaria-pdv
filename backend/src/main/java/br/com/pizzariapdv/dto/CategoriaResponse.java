package br.com.pizzariapdv.dto;

import java.util.List;

public record CategoriaResponse(Long id, Long empresaId, String nome, String descricao,
                                Boolean temTamanho, Boolean ativo, List<?> produtos) {}
