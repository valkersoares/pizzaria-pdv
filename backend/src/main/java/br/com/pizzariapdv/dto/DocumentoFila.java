package br.com.pizzariapdv.dto;

import br.com.pizzariapdv.model.FilaImpressao;
import java.time.LocalDateTime;

public record DocumentoFila(Long id, Long pedidoId, String tipoDocumento, String setor,
        String status, Integer tentativas, Integer quantidadeVias, Long impressaoOrigemId,
        String impressoraDestino, String ultimoErro, LocalDateTime criadoEm) {
    public static DocumentoFila resumo(FilaImpressao f) {
        return new DocumentoFila(f.getId(), f.getPedidoId(), f.getTipoDocumento(), f.getSetor(),
                f.getStatus(), f.getTentativas(), f.getQuantidadeVias(), f.getImpressaoOrigemId(),
                f.getImpressoraDestino(), f.getUltimoErro(), f.getCriadoEm());
    }
}
