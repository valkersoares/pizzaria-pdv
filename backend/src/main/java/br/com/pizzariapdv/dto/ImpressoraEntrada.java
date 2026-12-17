package br.com.pizzariapdv.dto;

@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public record ImpressoraEntrada(
        String descricao,
        String modo,
        String nomeImpressora,
        String ip,
        Integer porta,
        Integer larguraBobina,
        Integer quantidadeVias,
        Boolean impressaoAutomatica,
        Boolean corteAutomatico,
        Boolean ativo) {}
