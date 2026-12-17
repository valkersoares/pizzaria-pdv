package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.PedidoResponse;
import br.com.pizzariapdv.model.*;
import java.util.List;
import java.util.function.Function;

public final class PedidoMapper {
    private PedidoMapper() {}

    private static <T,R> List<R> listar(List<T> itens, Function<T,R> converter) {
        return itens == null ? null : itens.stream().map(converter).toList();
    }

    public static PedidoResponse resposta(Pedido p) {
        return new PedidoResponse(
                p.getSubtotalBruto(),
                p.getDescontoItens(),
                p.getDescontoTotal(),
                p.getId(),
                p.getEmpresaId(),
                p.getClienteId(),
                p.getClienteNome(),
                p.getClienteTelefone(),
                p.getEnderecoEntrega(),
                p.getMesaId(),
                p.getEntregadorId(),
                p.getTipo(),
                p.getStatus(),
                p.getQuantidadePessoas(),
                p.getTaxaServicoPercentual(),
                p.getTaxaServicoValor(),
                p.getSubtotal(),
                p.getTaxaEntrega(),
                p.getDesconto(),
                p.getTotal(),
                p.getObservacao(),
                p.getCriadoEm(),
                p.getFinalizadoEm(),
                p.getAguardandoEnvioDesde(),
                p.getDespachadoEm(),
                p.getEntregueEm(),
                listar(p.getItens(), PedidoMapper::resposta),
                listar(p.getPagamentos(), PedidoMapper::resposta));
    }

    private static PedidoResponse.ItemPedidoDTO resposta(ItemPedido p) {
        return new PedidoResponse.ItemPedidoDTO(
                p.getValorBruto(),
                p.getId(),
                p.getProdutoId(),
                p.getTamanhoId(),
                p.getQuantidade(),
                p.getPrecoUnitario(),
                p.getDescontoValor(),
                p.getDescontoPercentual(),
                p.getTotal(),
                p.getObservacao(),
                listar(p.getSabores(), PedidoMapper::resposta),
                listar(p.getAdicionais(), PedidoMapper::resposta));
    }

    private static PedidoResponse.ItemSaborDTO resposta(ItemSabor p) {
        return new PedidoResponse.ItemSaborDTO(
                p.getId(),
                p.getSaborId(),
                p.getFracao());
    }

    private static PedidoResponse.ItemAdicionalDTO resposta(ItemAdicional p) {
        return new PedidoResponse.ItemAdicionalDTO(
                p.getId(),
                p.getAdicionalId(),
                p.getQuantidade(),
                p.getPreco());
    }

    private static PedidoResponse.PagamentoDTO resposta(Pagamento p) {
        return new PedidoResponse.PagamentoDTO(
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
