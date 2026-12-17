package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.PagamentoResponse;
import br.com.pizzariapdv.dto.PagamentoRequest.ItemPagamento;
import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.service.PagamentoService.DadosPagamento;

public final class PagamentoMapper {
    private PagamentoMapper() {}

    public static DadosPagamento converter(ItemPagamento item) {
        return new DadosPagamento(item.forma(), item.valor(), item.valorRecebido());
    }

    public static PagamentoResponse resposta(Pagamento p) {
        return new PagamentoResponse(
                p.getId(),
                p.getEmpresaId(),
                p.getUsuarioId(),
                p.getTurnoCaixaId(),
                p.getForma(),
                p.getValor(),
                p.getTroco(),
                p.getPagoEm(),
                p.getPagamentoOriginalId(),
                p.getMotivoEstorno(),
                p.getChaveIdempotencia(),
                p.getSequenciaOperacao());
    }
}
