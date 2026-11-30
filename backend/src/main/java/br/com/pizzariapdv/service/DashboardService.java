package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.MesaRepository;
import br.com.pizzariapdv.repository.ProdutoRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    private final PagamentoRepository pagamentoRepository;
    private final MesaRepository mesaRepository;
    private final ProdutoRepository produtoRepository;
    private final CaixaService caixaService;

    private static final long LIMITE_DIAS = 366;

    public DashboardService(
            PagamentoRepository pagamentoRepository,
            MesaRepository mesaRepository,
            ProdutoRepository produtoRepository,
            CaixaService caixaService) {

        this.pagamentoRepository = pagamentoRepository;
        this.mesaRepository = mesaRepository;
        this.produtoRepository = produtoRepository;
        this.caixaService = caixaService;
    }

    // =====================================================
    // DASHBOARD PADRAO
    // =====================================================

    public Map<String, Object> dashboard(Long empresaId) {

        LocalDate hoje = LocalDate.now();

        return dashboard(empresaId, hoje, hoje);
    }

    // =====================================================
    // DASHBOARD POR PERIODO
    // =====================================================

    public Map<String, Object> dashboard(
            Long empresaId,
            LocalDate dataInicial,
            LocalDate dataFinal) {

        LocalDate hoje = LocalDate.now();

        if (dataInicial == null && dataFinal == null) {
            dataInicial = hoje;
            dataFinal = hoje;
        }

        validarPeriodo(dataInicial, dataFinal, hoje);

        LocalDateTime inicioPeriodo =
                dataInicial.atStartOfDay();

        LocalDateTime fimPeriodo =
                dataFinal.plusDays(1).atStartOfDay();

        LocalDateTime inicioDia =
                hoje.atStartOfDay();

        LocalDateTime fimDia =
                hoje.plusDays(1).atStartOfDay();

        LocalDateTime inicioMes =
                hoje.withDayOfMonth(1).atStartOfDay();

        List<Pagamento> pagamentosPeriodo = pagamentoRepository.buscarPorPeriodo(
                empresaId, inicioPeriodo, fimPeriodo);
        List<Pagamento> pagamentosMes = pagamentoRepository.buscarPorPeriodo(
                empresaId, inicioMes, fimDia);
        List<Pagamento> pagamentosHoje = pagamentosMes.stream()
                .filter(p -> p.getPagoEm() != null && !p.getPagoEm().isBefore(inicioDia))
                .toList();

        Totais hojeTotais = totalizar(pagamentosHoje);
        Totais mesTotais = totalizar(pagamentosMes);
        Totais periodoTotais = totalizar(pagamentosPeriodo);
        BigDecimal faturamentoHoje = hojeTotais.liquido();
        BigDecimal faturamentoMes = mesTotais.liquido();
        BigDecimal faturamentoPeriodo = periodoTotais.liquido();
        long vendasHoje = hojeTotais.vendas();
        long vendasMes = mesTotais.vendas();
        long vendasPeriodo = periodoTotais.vendas();

        long quantidadeDias =
                ChronoUnit.DAYS.between(
                        dataInicial, dataFinal) + 1;

        Map<String, Object> resultado =
                new LinkedHashMap<>();

        // =================================================
        // INFORMACOES DO PERIODO
        // =================================================

        resultado.put("faturamentoBrutoHoje", hojeTotais.bruto());
        resultado.put("faturamentoLiquidoHoje", hojeTotais.liquido());
        resultado.put("totalEstornosHoje", hojeTotais.estornos());
        resultado.put("quantidadePedidosEstornadosHoje", hojeTotais.pedidosEstornados());
        resultado.put("faturamentoBrutoMes", mesTotais.bruto());
        resultado.put("faturamentoLiquidoMes", mesTotais.liquido());
        resultado.put("totalEstornosMes", mesTotais.estornos());
        resultado.put("quantidadePedidosEstornadosMes", mesTotais.pedidosEstornados());
        resultado.put("faturamentoBrutoPeriodo", periodoTotais.bruto());
        resultado.put("faturamentoLiquidoPeriodo", periodoTotais.liquido());
        resultado.put("totalEstornosPeriodo", periodoTotais.estornos());
        resultado.put("quantidadePedidosEstornadosPeriodo", periodoTotais.pedidosEstornados());
        resultado.put("data", hoje.toString());

        resultado.put("dataInicial",
                dataInicial.toString());

        resultado.put("dataFinal",
                dataFinal.toString());

        resultado.put("quantidadeDias",
                quantidadeDias);

        // =================================================
        // INDICADORES ORIGINAIS
        // =================================================

        resultado.put("faturamentoHoje",
                faturamentoHoje);

        resultado.put("faturamentoMes",
                faturamentoMes);

        resultado.put("vendasHoje",
                vendasHoje);

        resultado.put("vendasMes",
                vendasMes);

        resultado.put("ticketMedioHoje",
                calcularTicket(
                        hojeTotais.bruto(),
                        vendasHoje));

        resultado.put("ticketMedioMes",
                calcularTicket(
                        mesTotais.bruto(),
                        vendasMes));

        // =================================================
        // INDICADORES PERSONALIZADOS
        // =================================================

        resultado.put("faturamentoPeriodo",
                faturamentoPeriodo);

        resultado.put("vendasPeriodo",
                vendasPeriodo);

        resultado.put("ticketMedioPeriodo",
                calcularTicket(
                        periodoTotais.bruto(),
                        vendasPeriodo));

        resultado.put("mediaDiaria",
                faturamentoPeriodo.divide(
                        BigDecimal.valueOf(quantidadeDias),
                        2,
                        RoundingMode.HALF_UP));

        // =================================================
        // SITUACAO OPERACIONAL ATUAL
        // =================================================

        resultado.put("caixaAberto",
                caixaService.turnoAberto(empresaId) != null);

        resultado.put("mesas",
                ocupacaoMesas(empresaId));

        // =================================================
        // EVOLUCAO FINANCEIRA
        // =================================================

        resultado.put("evolucaoVendas",
                evolucaoVendas(
                        pagamentosPeriodo,
                        dataInicial,
                        dataFinal));

        // =================================================
        // FORMAS DE PAGAMENTO
        // =================================================

        resultado.put("porFormaPagamento",
                agrupar(pagamentosPeriodo, true));

        resultado.put("porModalidade", agrupar(pagamentosPeriodo, false));

        // =================================================
        // PEDIDOS E PRODUTOS
        // =================================================

        resultado.put("pedidosRecentes",
                pedidosRecentes(pagamentosPeriodo));

        resultado.put("maisVendidos",
                produtosMaisVendidos(
                        empresaId,
                        pagamentosPeriodo));

        return resultado;
    }

    // =====================================================
    // VALIDACAO DO PERIODO
    // =====================================================

    private void validarPeriodo(
            LocalDate dataInicial,
            LocalDate dataFinal,
            LocalDate hoje) {

        if (dataInicial == null || dataFinal == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe a data inicial e a data final.");
        }

        if (dataInicial.isAfter(dataFinal)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A data inicial não pode ser posterior à data final.");
        }

        if (dataFinal.isAfter(hoje)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Não é permitido consultar datas futuras.");
        }

        long dias = ChronoUnit.DAYS.between(
                dataInicial, dataFinal) + 1;

        if (dias > LIMITE_DIAS) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O período máximo de consulta é de 366 dias.");
        }
    }

    // =====================================================
    // FATURAMENTO
    // =====================================================

    private record Totais(BigDecimal bruto, BigDecimal estornos,
                          long vendas, long pedidosEstornados) {
        BigDecimal liquido() { return bruto.subtract(estornos); }
    }

    private Totais totalizar(List<Pagamento> pagamentos) {
        BigDecimal bruto = BigDecimal.ZERO.setScale(2);
        BigDecimal estornos = BigDecimal.ZERO.setScale(2);
        Set<Long> vendas = new HashSet<>();
        Set<Long> pedidosEstornados = new HashSet<>();
        for (Pagamento p : pagamentos) {
            BigDecimal valor = nz(p.getValor());
            var pedido = p.getPedido();
            Long id = pedido == null ? null : pedido.getId();
            if (valor.signum() > 0) {
                bruto = bruto.add(valor);
                if (id != null) vendas.add(id);
            } else if (valor.signum() < 0) {
                estornos = estornos.add(valor.abs());
                if (id != null) pedidosEstornados.add(id);
            }
        }
        return new Totais(bruto, estornos, vendas.size(), pedidosEstornados.size());
    }

    // =====================================================
    // TICKET MEDIO
    // =====================================================

    private BigDecimal calcularTicket(
            BigDecimal faturamento,
            long quantidade) {

        if (quantidade <= 0) {

            return BigDecimal.ZERO.setScale(2);
        }

        return faturamento.divide(
                BigDecimal.valueOf(quantidade),
                2,
                RoundingMode.HALF_UP);
    }

    // =====================================================
    // EVOLUCAO FINANCEIRA POR PERIODO
    // =====================================================

    private List<Map<String, Object>> evolucaoVendas(
            List<Pagamento> pagamentos,
            LocalDate dataInicial,
            LocalDate dataFinal) {

        List<Map<String, Object>> resultado =
                new ArrayList<>();

        Map<LocalDate, BigDecimal> faturamentoPorDia =
                new HashMap<>();

        Map<LocalDate, Set<Long>> pedidosPorDia =
                new HashMap<>();

        for (Pagamento pagamento : pagamentos) {

            if (pagamento.getPagoEm() == null) {
                continue;
            }

            LocalDate dia =
                    pagamento.getPagoEm().toLocalDate();

            faturamentoPorDia.merge(
                    dia,
                    nz(pagamento.getValor()),
                    BigDecimal::add);

            var pedido = pagamento.getPedido();

            if (nz(pagamento.getValor()).signum() > 0
                    && pedido != null && pedido.getId() != null) {

                pedidosPorDia
                        .computeIfAbsent(
                                dia,
                                chave -> new HashSet<>())
                        .add(pedido.getId());
            }
        }

        LocalDate dia = dataInicial;

        while (!dia.isAfter(dataFinal)) {

            Map<String, Object> item =
                    new LinkedHashMap<>();

            item.put("data", dia.toString());

            item.put("faturamento",
                    faturamentoPorDia
                            .getOrDefault(
                                    dia,
                                    BigDecimal.ZERO)
                            .setScale(
                                    2,
                                    RoundingMode.HALF_UP));

            item.put("vendas",
                    pedidosPorDia
                            .getOrDefault(
                                    dia,
                                    Set.of())
                            .size());

            resultado.add(item);

            dia = dia.plusDays(1);
        }

        return resultado;
    }

    // =====================================================
    // AGRUPAMENTO DOS GRAFICOS
    // =====================================================

    private Map<String, BigDecimal> agrupar(List<Pagamento> pagamentos, boolean porForma) {
        Map<String, BigDecimal> resultado = new LinkedHashMap<>();
        for (Pagamento p : pagamentos) {
            String nome = porForma ? p.getForma() :
                    (p.getPedido() == null ? null : p.getPedido().getTipo());
            nome = nome == null || nome.isBlank() ? (porForma ? "OUTRO" : "OUTROS") :
                    nome.trim().toUpperCase(java.util.Locale.ROOT);
            resultado.merge(nome, nz(p.getValor()), BigDecimal::add);
        }
        return resultado;
    }

    // =====================================================
    // OCUPACAO ATUAL DAS MESAS
    // =====================================================

    private Map<String, Object> ocupacaoMesas(
            Long empresaId) {

        var mesas =
                mesaRepository.findByEmpresaId(empresaId);

        long total = mesas.size();

        long livres = mesas.stream()
                .filter(m ->
                        "LIVRE".equalsIgnoreCase(
                                m.getStatus()))
                .count();

        long ocupadas = mesas.stream()
                .filter(m ->
                        "OCUPADA".equalsIgnoreCase(
                                m.getStatus()))
                .count();

        long outras = total - livres - ocupadas;

        BigDecimal percentual = total == 0
                ? BigDecimal.ZERO.setScale(2)
                : BigDecimal.valueOf(ocupadas)
                        .multiply(BigDecimal.valueOf(100))
                        .divide(
                                BigDecimal.valueOf(total),
                                2,
                                RoundingMode.HALF_UP);

        Map<String, Object> resultado =
                new LinkedHashMap<>();

        resultado.put("total", total);
        resultado.put("livres", livres);
        resultado.put("ocupadas", ocupadas);
        resultado.put("outras", outras);
        resultado.put("percentualOcupacao", percentual);

        return resultado;
    }

    // =====================================================
    // PRODUTOS MAIS VENDIDOS
    // =====================================================

    private List<Map<String, Object>> produtosMaisVendidos(
            Long empresaId,
            List<Pagamento> pagamentos) {

        Map<Long, String> nomes = new HashMap<>();

        produtoRepository.findByEmpresaId(empresaId)
                .forEach(produto -> nomes.put(
                        produto.getId(),
                        produto.getNome()));

        Map<Long, Long> quantidades =
                new HashMap<>();

        Map<Long, BigDecimal> valores =
                new HashMap<>();

        Set<Long> pedidosProcessados =
                new HashSet<>();

        for (Pagamento pagamento : pagamentos) {
            if (nz(pagamento.getValor()).signum() <= 0) continue;

            var pedido = pagamento.getPedido();

            if (pedido == null || pedido.getId() == null) {
                continue;
            }

            if (!empresaId.equals(pedido.getEmpresaId())) {
                continue;
            }

            if (!"FINALIZADO".equals(pedido.getStatus())) {
                continue;
            }

            if (!pedidosProcessados.add(pedido.getId())) {
                continue;
            }

            if (pedido.getItens() == null) {
                continue;
            }

            for (var item : pedido.getItens()) {

                Long produtoId = item.getProdutoId();

                if (produtoId == null) {
                    continue;
                }

                long quantidade =
                        item.getQuantidade() == null
                                ? 0L
                                : item.getQuantidade().longValue();

                if (quantidade <= 0) continue;

                quantidades.merge(
                        produtoId,
                        quantidade,
                        Long::sum);

                valores.merge(
                        produtoId,
                        nz(item.getTotal()),
                        BigDecimal::add);
            }
        }

        List<Map<String, Object>> resultado =
                new ArrayList<>();

        for (Long produtoId : quantidades.keySet()) {

            Map<String, Object> produto =
                    new LinkedHashMap<>();

            produto.put("produtoId", produtoId);

            produto.put("produtoNome",
                    nomes.getOrDefault(
                            produtoId,
                            "Produto " + produtoId));

            produto.put("quantidadeVendida",
                    quantidades.get(produtoId));

            produto.put("valorTotal",
                    valores.getOrDefault(
                            produtoId,
                            BigDecimal.ZERO)
                            .setScale(
                                    2,
                                    RoundingMode.HALF_UP));

            resultado.add(produto);
        }

        resultado.sort((a, b) -> {

            int comparacao = Long.compare(
                    (Long) b.get("quantidadeVendida"),
                    (Long) a.get("quantidadeVendida"));

            if (comparacao != 0) {
                return comparacao;
            }

            return Long.compare(
                    (Long) a.get("produtoId"),
                    (Long) b.get("produtoId"));
        });

        return resultado.stream()
                .limit(10)
                .toList();
    }

    // =====================================================
    // PEDIDOS RECENTES
    // =====================================================

    private List<Map<String, Object>> pedidosRecentes(
            List<Pagamento> pagamentos) {

        Map<Long, Map<String, Object>> pedidos =
                new LinkedHashMap<>();

        for (Pagamento pagamento : pagamentos.stream()
                .sorted(java.util.Comparator.comparing(Pagamento::getPagoEm,
                        java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder()))
                        .thenComparing(Pagamento::getId,
                                java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder())))
                .toList()) {

            var pedido = pagamento.getPedido();

            if (pedido == null || pedido.getId() == null) {
                continue;
            }

            Long pedidoId = pedido.getId();

            Map<String, Object> item =
                    pedidos.get(pedidoId);

            if (item == null) {

                item = new LinkedHashMap<>();

                item.put("id", pedidoId);

                item.put("clienteNome",
                        pedido.getClienteNome());

                item.put("tipo", pedido.getTipo());

                item.put("status", pedido.getStatus());

                item.put("total",
                        nz(pedido.getTotal()));

                item.put("valorPago",
                        BigDecimal.ZERO);

                item.put("pagoEm",
                        pagamento.getPagoEm());

                pedidos.put(pedidoId, item);
            }

            BigDecimal valorPago =
                    (BigDecimal) item.get("valorPago");

            item.put("valorPago",
                    valorPago.add(
                            nz(pagamento.getValor())));
        }

        return pedidos.values()
                .stream()
                .limit(10)
                .toList();
    }

    // =====================================================
    // UTILITARIOS
    // =====================================================

    private BigDecimal nz(BigDecimal valor) {

        return valor == null
                ? BigDecimal.ZERO
                : valor;
    }
}