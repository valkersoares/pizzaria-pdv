package br.com.pizzariapdv.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record ClienteRequest(String nome, String telefone, String endereco,
                             String complemento, String bairro) {}
