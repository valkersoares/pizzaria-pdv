package br.com.pizzariapdv.dto;

import java.math.BigDecimal;

public record TicketMedioResponse(String data, BigDecimal ticketMedio, long quantidadeVendas,
        BigDecimal faturamentoBruto, BigDecimal faturamentoLiquido, BigDecimal totalEstornos,
        long quantidadePedidosEstornados, String criterio) {}
