package br.com.pizzariapdv.dto;

public record MesaResponse(Long id, Long empresaId, Integer numero, Integer capacidade, String status) {}
