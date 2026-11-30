package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.springframework.transaction.annotation.Transactional;
import java.util.HashSet;
import java.util.Set;
import java.util.Locale;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Transactional(readOnly = true)
@RestController
@RequestMapping("/api/resumo")
public class ResumoController {

    private final PedidoRepository pedidoRepository;
    private final PagamentoRepository pagamentoRepository;
    private final EmpresaAtual empresaAtual;

    public ResumoController(
            PedidoRepository pedidoRepository,
            PagamentoRepository pagamentoRepository,
            EmpresaAtual empresaAtual) {

        this.pedidoRepository = pedidoRepository;
        this.pagamentoRepository = pagamentoRepository;
        this.empresaAtual = empresaAtual;
    }

    // ==========================================
    // RESUMO FINANCEIRO DO DIA
    // ==========================================

    @GetMapping("/dia")
    public Map<String, Object> dia(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {

        Long empresa = empresaAtual.idObrigatorio();

        LocalDate dia = data == null
                ? LocalDate.now()
                : data;

        LocalDateTime inicio = dia.atStartOfDay();
        LocalDateTime fim = dia.plusDays(1).atStartOfDay();

        List<Pagamento> pagamentos = pagamentoRepository
                .buscarPorPeriodo(empresa, inicio, fim);

        BigDecimal bruto = BigDecimal.ZERO;
        BigDecimal estornos = BigDecimal.ZERO;
        Set<Long> vendas = new HashSet<>();
        Set<Long> pedidosEstornados = new HashSet<>();
        Map<String, BigDecimal> porForma = new LinkedHashMap<>();
        Map<String, BigDecimal> porModalidade = new LinkedHashMap<>();
        for (String forma : List.of("DINHEIRO", "PIX", "DEBITO", "CREDITO", "VOUCHER")) {
            porForma.put(forma, BigDecimal.ZERO);
        }
        for (String tipo : List.of("MESA", "BALCAO", "DELIVERY")) {
            porModalidade.put(tipo, BigDecimal.ZERO);
        }

        for (Pagamento pg : pagamentos) {
            Pedido pedido = pg.getPedido();
            BigDecimal valor = nz(pg.getValor());
            if (valor.signum() > 0) {
                bruto = bruto.add(valor);
                vendas.add(pedido.getId());
            } else if (valor.signum() < 0) {
                estornos = estornos.add(valor.abs());
                pedidosEstornados.add(pedido.getId());
            }
            porForma.merge(normalizar(pg.getForma()), valor, BigDecimal::add);
            String tipo = normalizar(pedido.getTipo());
            if (!List.of("MESA", "BALCAO", "DELIVERY").contains(tipo)) {
                tipo = "OUTRO";
            }
            porModalidade.merge(tipo, valor, BigDecimal::add);
        }

        List<Pedido> abertos = pedidoRepository.findByEmpresaId(empresa)
                .stream().filter(p -> p.getStatus() != null && List.of(
                        "ABERTO", "EM_PREPARO", "PRONTO", "EM_ENTREGA")
                        .contains(p.getStatus())).toList();
        BigDecimal totalAberto = BigDecimal.ZERO;
        Set<Long> mesas = new HashSet<>();
        for (Pedido p : abertos) {
            totalAberto = totalAberto.add(nz(p.getTotal()));
            if (p.getMesaId() != null && "MESA".equals(p.getTipo())) {
                mesas.add(p.getMesaId());
            }
        }

        BigDecimal liquido = bruto.subtract(estornos);
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("data", dia.toString());
        r.put("totalVendido", liquido);
        r.put("faturamentoBruto", bruto);
        r.put("faturamentoLiquido", liquido);
        r.put("totalEstornos", estornos);
        r.put("quantidadeVendas", vendas.size());
        r.put("quantidadePedidosEstornados", pedidosEstornados.size());
        r.put("totalMesa", porModalidade.get("MESA"));
        r.put("totalBalcao", porModalidade.get("BALCAO"));
        r.put("totalDelivery", porModalidade.get("DELIVERY"));
        r.put("totalOutros", porModalidade.getOrDefault("OUTRO", BigDecimal.ZERO));
        r.put("porModalidade", porModalidade);
        r.put("porForma", porForma);
        r.put("totalEmAberto", totalAberto);
        r.put("pedidosEmAberto", abertos.size());
        r.put("mesasOcupadas", mesas.size());

        return r;
    }

    // ==========================================
    // HISTORICO DE VENDAS FINALIZADAS
    // ==========================================

    @GetMapping("/fechadas")
    public List<Map<String, Object>> fechadas(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate data) {

        Long empresa = empresaAtual.idObrigatorio();

        LocalDate dia = data == null
                ? LocalDate.now()
                : data;

        LocalDateTime inicio = dia.atStartOfDay();
        LocalDateTime fim = dia.plusDays(1).atStartOfDay();

        List<Pedido> lista = pedidoRepository
                .buscarFinalizadosPorPeriodo(
                        empresa,
                        "FINALIZADO",
                        inicio,
                        fim
                );

        List<Map<String, Object>> saida =
                new ArrayList<>();

        for (Pedido p : lista) {
            saida.add(resumirPedido(p));
        }

        return saida;
    }

    // ==========================================
    // FILA DE RETIRADA DO BALCAO
    // ==========================================

    @GetMapping("/retirada")
    public List<Map<String, Object>> retirada() {

        Long empresa = empresaAtual.idObrigatorio();

        List<Pedido> lista = pedidoRepository
                .findByEmpresaIdAndTipoAndStatusAndEntregueEmIsNullOrderByFinalizadoEmAsc(
                        empresa,
                        "BALCAO",
                        "FINALIZADO"
                );

        List<Map<String, Object>> saida =
                new ArrayList<>();

        for (Pedido p : lista) {

            if (p.getPagamentos() == null
                    || p.getPagamentos().stream().map(pg -> nz(pg.getValor()))
                            .reduce(BigDecimal.ZERO, BigDecimal::add).signum() <= 0) {
                continue;
            }

            saida.add(resumirPedido(p));
        }

        return saida;
    }

    // ==========================================
    // RESUMO INDIVIDUAL DO PEDIDO
    // ==========================================

    private Map<String, Object> resumirPedido(Pedido p) {

        Map<String, Object> m =
                new LinkedHashMap<>();

        m.put("id", p.getId());
        m.put("tipo", p.getTipo());
        m.put("status", p.getStatus());
        m.put("mesaId", p.getMesaId());
        m.put("clienteNome", p.getClienteNome());
        m.put("total", p.getTotal());
        m.put("criadoEm", p.getCriadoEm());
        m.put("finalizadoEm", p.getFinalizadoEm());
        m.put("entregueEm", p.getEntregueEm());

        m.put("entregue", p.getEntregueEm() != null);

        List<String> formas = new ArrayList<>();

        if (p.getPagamentos() != null) {

            for (Pagamento pg : p.getPagamentos()) {

                if (pg.getForma() != null && nz(pg.getValor()).signum() > 0
                        && !formas.contains(pg.getForma())) {
                    formas.add(pg.getForma());
                }
            }
        }

        m.put("formas", formas);

        m.put(
                "itens",
                p.getItens() == null
                        ? 0
                        : p.getItens().size()
        );

        return m;
    }
    private BigDecimal nz(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }

    private String normalizar(String valor) {
        return valor == null || valor.isBlank() ? "OUTRO"
                : valor.trim().toUpperCase(Locale.ROOT);
    }
}
