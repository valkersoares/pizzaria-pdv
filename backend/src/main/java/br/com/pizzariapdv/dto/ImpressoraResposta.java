package br.com.pizzariapdv.dto;

import java.time.LocalDateTime;

public record ImpressoraResposta(
        Long id,
        Long empresaId,
        String setor,
        String descricao,
        String modo,
        String nomeImpressora,
        String ip,
        Integer porta,
        Integer larguraBobina,
        Integer quantidadeVias,
        Boolean impressaoAutomatica,
        Boolean corteAutomatico,
        Boolean ativo,
        LocalDateTime criadoEm,
        LocalDateTime atualizadoEm,
        int larguraCaracteres) {}
