package br.com.pizzariapdv.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record PedidoRequest(String tipo, Long clienteId, String clienteNome,
        String clienteTelefone, String enderecoEntrega, Long entregadorId,
        String observacao, BigDecimal desconto, BigDecimal taxaEntrega, Long mesaId,
        List<Item> itens) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Item(Long produtoId, Integer quantidade, Long tamanhoId, String observacao,
            BigDecimal descontoValor, BigDecimal descontoPercentual,
            List<SaborEntrada> sabores, List<AdicionalEntrada> adicionais) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record SaborEntrada(Long saborId, BigDecimal fracao) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record AdicionalEntrada(Long adicionalId, Integer quantidade) {}

    public record DadosAtualizacao(
            BigDecimal desconto,
            BigDecimal taxaEntrega,
            String clienteNome,
            Long clienteId,
            String observacao,
            String clienteTelefone,
            String enderecoEntrega) {
    }

    public record DadosDescontoItem(
            String tipo,
            BigDecimal valor) {
    }

    public record DadosDespacho(Long entregadorId) {}
}
