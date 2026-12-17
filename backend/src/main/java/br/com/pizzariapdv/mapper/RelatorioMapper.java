package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.ResumoPedidoResponse;
import br.com.pizzariapdv.dto.TicketMedioResponse;
import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public final class RelatorioMapper {
    private RelatorioMapper() {}

    public static TicketMedioResponse ticket(Map<String, Object> dados) {
        return new TicketMedioResponse((String) dados.get("data"),
                (BigDecimal) dados.get("ticketMedio"),
                ((Number) dados.get("quantidadeVendas")).longValue(),
                (BigDecimal) dados.get("faturamentoBruto"),
                (BigDecimal) dados.get("faturamentoLiquido"),
                (BigDecimal) dados.get("totalEstornos"),
                ((Number) dados.get("quantidadePedidosEstornados")).longValue(),
                "Valor total das vendas finalizadas dividido pela quantidade de vendas finalizadas no dia.");
    }

    public static ResumoPedidoResponse pedido(Pedido p) {
        List<String> formas = p.getPagamentos() == null ? List.of() : p.getPagamentos().stream()
                .filter(pg -> pg.getForma() != null && pg.getValor() != null && pg.getValor().signum() > 0)
                .map(Pagamento::getForma).distinct().toList();
        return new ResumoPedidoResponse(p.getId(), p.getTipo(), p.getStatus(), p.getMesaId(),
                p.getClienteNome(), p.getTotal(), p.getCriadoEm(), p.getFinalizadoEm(),
                p.getEntregueEm(), p.getEntregueEm() != null, formas,
                p.getItens() == null ? 0 : p.getItens().size());
    }
}
