package br.com.pizzariapdv.dto;

import java.time.LocalDateTime;

public record ImpressaoResposta(
        Long id,
        Long empresaId,
        Long pedidoId,
        String tipoDocumento,
        String setor,
        String chaveIdempotencia,
        String conteudo,
        String status,
        Integer tentativas,
        Integer maximoTentativas,
        Integer prioridade,
        Integer quantidadeVias,
        Boolean reimpressao,
        Long impressaoOrigemId,
        String impressoraDestino,
        String ultimoErro,
        LocalDateTime criadoEm,
        LocalDateTime atualizadoEm,
        LocalDateTime proximaTentativaEm,
        LocalDateTime processamentoIniciadoEm,
        LocalDateTime enviadoEm,
        LocalDateTime canceladoEm) {}
