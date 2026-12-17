package br.com.pizzariapdv.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import java.math.BigDecimal;
import java.util.List;

public final class PagamentoRequest {
    private PagamentoRequest() {}

    public record RequisicaoPagamento(

            Long pedidoId,

            String forma,

            BigDecimal valor,

            @JsonAlias("recebido")
            BigDecimal valorRecebido) {
    }

    public record ItemPagamento(

            String forma,

            BigDecimal valor,

            @JsonAlias("recebido")
            BigDecimal valorRecebido) {
    }

    public record RequisicaoPagamentoCombinado(

            Long pedidoId,

            List<ItemPagamento> pagamentos) {
    }

    public record RequisicaoEstorno(

            String motivo) {
    }

    public record RequisicaoRecebimento(
            Long pedidoId, List<ItemPagamento> pagamentos,
            String chaveIdempotencia) {}

    public record RequisicaoEstornoParcial(
            Long pedidoId, Long pagamentoId, BigDecimal valor,
            String motivo, String chaveIdempotencia) {}
}
