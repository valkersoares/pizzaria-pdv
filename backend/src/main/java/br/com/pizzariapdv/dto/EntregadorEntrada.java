package br.com.pizzariapdv.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record EntregadorEntrada(String nome, String telefone, String veiculo, Boolean ativo) {}
