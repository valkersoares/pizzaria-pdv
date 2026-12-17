package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Os campos originais seguem o recebimento. Finalizadas usa a data de fechamento da venda. */
public record DashboardResponse(
        BigDecimal faturamentoBrutoHoje,
        BigDecimal faturamentoLiquidoHoje,
        BigDecimal totalEstornosHoje,
        long quantidadePedidosEstornadosHoje,
        BigDecimal faturamentoBrutoMes,
        BigDecimal faturamentoLiquidoMes,
        BigDecimal totalEstornosMes,
        long quantidadePedidosEstornadosMes,
        BigDecimal faturamentoBrutoPeriodo,
        BigDecimal faturamentoLiquidoPeriodo,
        BigDecimal totalEstornosPeriodo,
        long quantidadePedidosEstornadosPeriodo,
        String data,
        String dataInicial,
        String dataFinal,
        long quantidadeDias,
        BigDecimal faturamentoHoje,
        BigDecimal faturamentoMes,
        long vendasHoje,
        long vendasMes,
        BigDecimal ticketMedioHoje,
        BigDecimal ticketMedioMes,
        BigDecimal faturamentoPeriodo,
        long vendasPeriodo,
        BigDecimal ticketMedioPeriodo,
        BigDecimal mediaDiaria,
        boolean caixaAberto,
        Map<String, Object> mesas,
        List<Map<String, Object>> evolucaoVendas,
        Map<String, BigDecimal> porFormaPagamento,
        Map<String, BigDecimal> porModalidade,
        List<Map<String, Object>> pedidosRecentes,
        List<Map<String, Object>> maisVendidos,
        long quantidadeVendasFinalizadasPeriodo,
        BigDecimal valorVendasFinalizadasPeriodo,
        BigDecimal ticketMedioFinalizadasPeriodo) {}
