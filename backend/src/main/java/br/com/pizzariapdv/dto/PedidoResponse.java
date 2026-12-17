package br.com.pizzariapdv.dto;

import java.util.List;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PedidoResponse(
            BigDecimal subtotalBruto,
            BigDecimal descontoItens,
            BigDecimal descontoTotal,
            Long id,
            Long empresaId,
            Long clienteId,
            String clienteNome,
            String clienteTelefone,
            String enderecoEntrega,
            Long mesaId,
            Long entregadorId,
            String tipo,
            String status,
            Integer quantidadePessoas,
            BigDecimal taxaServicoPercentual,
            BigDecimal taxaServicoValor,
            BigDecimal subtotal,
            BigDecimal taxaEntrega,
            BigDecimal desconto,
            BigDecimal total,
            String observacao,
            LocalDateTime criadoEm,
            LocalDateTime finalizadoEm,
            LocalDateTime aguardandoEnvioDesde,
            LocalDateTime despachadoEm,
            LocalDateTime entregueEm,
            List<ItemPedidoDTO> itens,
            List<PagamentoDTO> pagamentos) {

    public record ItemPedidoDTO(
            BigDecimal valorBruto,
            Long id,
            Long produtoId,
            Long tamanhoId,
            Integer quantidade,
            BigDecimal precoUnitario,
            BigDecimal descontoValor,
            BigDecimal descontoPercentual,
            BigDecimal total,
            String observacao,
            List<ItemSaborDTO> sabores,
            List<ItemAdicionalDTO> adicionais) {}

    public record ItemSaborDTO(
            Long id,
            Long saborId,
            BigDecimal fracao) {}

    public record ItemAdicionalDTO(
            Long id,
            Long adicionalId,
            Integer quantidade,
            BigDecimal preco) {}

    public record PagamentoDTO(
            Long id,
            Long empresaId,
            Long usuarioId,
            Long turnoCaixaId,
            String forma,
            BigDecimal valor,
            BigDecimal troco,
            LocalDateTime pagoEm,
            Long pagamentoOriginalId,
            String motivoEstorno,
            String chaveIdempotencia,
            Integer sequenciaOperacao) {}

}
