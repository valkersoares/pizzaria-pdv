package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.dto.DashboardResponse;
import br.com.pizzariapdv.mapper.DashboardMapper;
import br.com.pizzariapdv.repository.PedidoRepository;
import org.springframework.transaction.annotation.Isolation;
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
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class DashboardService {

    private final PagamentoRepository pagamentoRepository;
    private final MesaRepository mesaRepository;
    private final ProdutoRepository produtoRepository;
    private final PedidoRepository pedidoRepository;
    private final CaixaService caixaService;

    private static final long LIMITE_DIAS = 366;

    public DashboardService(
            PagamentoRepository pagamentoRepository,
            MesaRepository mesaRepository,
            ProdutoRepository produtoRepository,
            PedidoRepository pedidoRepository,
            CaixaService caixaService) {

        this.pagamentoRepository = pagamentoRepository;
        this.mesaRepository = mesaRepository;
        this.produtoRepository = produtoRepository;
        this.pedidoRepository = pedidoRepository;
        this.caixaService = caixaService;
    }

    // =====================================================
    // DASHBOARD PADRAO
    // =====================================================

    public DashboardResponse dashboard(Long empresaId) {

        LocalDate hoje = LocalDate.now();

        return dashboard(empresaId, hoje, hoje);
    }

    // =====================================================
    // DASHBOARD POR PERIODO
    // =====================================================

    public DashboardResponse dashboard(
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

        List<Pagamento> pagamentosMes = pagamentoRepository.buscarPorPeriodo(
                empresaId, inicioMes, fimDia);
        List<Pagamento> pagamentosHoje = pagamentosMes.stream()
                .filter(p -> p.getPagoEm() != null && !p.getPagoEm().isBefore(inicioDia))
                .toList();
        List<Pagamento> pagamentosPeriodo;
        if (inicioPeriodo.equals(inicioDia)) {
            pagamentosPeriodo = pagamentosHoje;
        } else if (!inicioPeriodo.isBefore(inicioMes)) {
            pagamentosPeriodo = pagamentosMes.stream()
                    .filter(p -> p.getPagoEm() != null && !p.getPagoEm().isBefore(inicioPeriodo)
                            && p.getPagoEm().isBefore(fimPeriodo))
                    .toList();
        } else {
            pagamentosPeriodo = pagamentoRepository.buscarPorPeriodo(empresaId, inicioPeriodo, fimPeriodo);
        }
        List<Pedido> finalizados = pedidoRepository.buscarVendasFinalizadasPorPeriodo(
                empresaId, inicioPeriodo, fimPeriodo);
        BigDecimal valorFinalizado = finalizados.stream().map(p -> nz(p.getTotal()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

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

        return new DashboardResponse(
                hojeTotais.bruto(),
                hojeTotais.liquido(),
                hojeTotais.estornos(),
                hojeTotais.pedidosEstornados(),
                mesTotais.bruto(),
                mesTotais.liquido(),
                mesTotais.estornos(),
                mesTotais.pedidosEstornados(),
                periodoTotais.bruto(),
                periodoTotais.liquido(),
                periodoTotais.estornos(),
                periodoTotais.pedidosEstornados(),
                hoje.toString(),
                dataInicial.toString(),
                dataFinal.toString(),
                quantidadeDias,
                faturamentoHoje,
                faturamentoMes,
                vendasHoje,
                vendasMes,
                calcularTicket(hojeTotais.bruto(), vendasHoje),
                calcularTicket(mesTotais.bruto(), vendasMes),
                faturamentoPeriodo,
                vendasPeriodo,
                calcularTicket(periodoTotais.bruto(), vendasPeriodo),
                faturamentoPeriodo.divide(BigDecimal.valueOf(quantidadeDias), 2, RoundingMode.HALF_UP),
                caixaService.turnoAberto(empresaId) != null,
                ocupacaoMesas(empresaId),
                evolucaoVendas(pagamentosPeriodo, dataInicial, dataFinal),
                agrupar(pagamentosPeriodo, true),
                agrupar(pagamentosPeriodo, false),
                pedidosRecentes(pagamentosPeriodo),
                produtosMaisVendidos(empresaId, finalizados),
                finalizados.size(),
                valorFinalizado,
                calcularTicket(valorFinalizado, finalizados.size()));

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
            List<Pedido> finalizados) {
        Map<Long, Long> quantidades = new HashMap<>();
        Map<Long, BigDecimal> valores = new HashMap<>();
        for (Pedido pedido : finalizados) {
            if (!empresaId.equals(pedido.getEmpresaId()) || !"FINALIZADO".equals(pedido.getStatus())) continue;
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

        if (quantidades.isEmpty()) return List.of();
        Map<Long, String> nomes = new HashMap<>();
        produtoRepository.findByEmpresaId(empresaId).forEach(p -> nomes.put(p.getId(), p.getNome()));
        return quantidades.keySet().stream()
                .sorted(java.util.Comparator.<Long>comparingLong(quantidades::get).reversed()
                        .thenComparingLong(Long::longValue))
                .limit(10)
                .map(id -> DashboardMapper.produto(id, nomes.getOrDefault(id, "Produto " + id),
                        quantidades.get(id), valores.get(id)))
                .toList();
    }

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