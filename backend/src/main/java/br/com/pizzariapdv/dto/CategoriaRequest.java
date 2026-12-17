package br.com.pizzariapdv.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record CategoriaRequest(String nome, String descricao, Boolean temTamanho, Boolean ativo) {}
