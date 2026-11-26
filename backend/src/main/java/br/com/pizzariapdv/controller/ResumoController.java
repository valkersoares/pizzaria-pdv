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
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Resumo do movimento: o que vendeu no dia, por forma de pagamento,
 * e o que ainda esta em aberto no salao.
 *
 * GET /api/resumo/dia            -> hoje
 * GET /api/resumo/dia?data=2026-11-24
 */
@RestController
@RequestMapping("/api/resumo")
public class ResumoController {

    private final PedidoRepository pedidoRepository;
    private final PagamentoRepository pagamentoRepository;
    private final EmpresaAtual empresaAtual;

    public ResumoController(PedidoRepository pedidoRepository,
                            PagamentoRepository pagamentoRepository,
                            EmpresaAtual empresaAtual) {
        this.pedidoRepository = pedidoRepository;
        this.pagamentoRepository = pagamentoRepository;
        this.empresaAtual = empresaAtual;
    }

    @GetMapping("/dia")
    public Map<String, Object> dia(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {

        Long empresa = empresaAtual.idObrigatorio();
        LocalDate dia = data == null ? LocalDate.now() : data;

        LocalDateTime inicio = dia.atStartOfDay();
        LocalDateTime fim = dia.atTime(LocalTime.MAX);

        List<Pedido> doDia = pedidoRepository
                .findByEmpresaIdAndCriadoEmBetween(empresa, inicio, fim);

        // ---------- vendas fechadas ----------
        List<Pedido> fechados = new ArrayList<>();
        BigDecimal totalVendido = BigDecimal.ZERO;
        BigDecimal totalMesa = BigDecimal.ZERO;
        BigDecimal totalBalcao = BigDecimal.ZERO;
        BigDecimal totalDelivery = BigDecimal.ZERO;

        for (Pedido p : doDia) {
            if (!"FINALIZADO".equals(p.getStatus())) continue;
            fechados.add(p);

            BigDecimal t = p.getTotal() == null ? BigDecimal.ZERO : p.getTotal();
            totalVendido = totalVendido.add(t);

            String tipo = p.getTipo() == null ? "MESA" : p.getTipo().toUpperCase();
            if ("BALCAO".equals(tipo)) totalBalcao = totalBalcao.add(t);
            else if ("DELIVERY".equals(tipo)) totalDelivery = totalDelivery.add(t);
            else totalMesa = totalMesa.add(t);
        }

        // ---------- por forma de pagamento ----------
        Map<String, BigDecimal> porForma = new LinkedHashMap<>();
        porForma.put("DINHEIRO", BigDecimal.ZERO);
        porForma.put("PIX", BigDecimal.ZERO);
        porForma.put("DEBITO", BigDecimal.ZERO);
        porForma.put("CREDITO", BigDecimal.ZERO);
        porForma.put("VOUCHER", BigDecimal.ZERO);

        for (Pedido p : fechados) {
            if (p.getPagamentos() == null) continue;
            for (Pagamento pg : p.getPagamentos()) {
                String forma = pg.getForma() == null ? "OUTRO" : pg.getForma().toUpperCase();
                BigDecimal v = pg.getValor() == null ? BigDecimal.ZERO : pg.getValor();
                porForma.merge(forma, v, BigDecimal::add);
            }
        }

        // ---------- em aberto no salao ----------
        List<Pedido> abertos = pedidoRepository
                .findByEmpresaIdAndStatus(empresa, "ABERTO");

        BigDecimal totalAberto = BigDecimal.ZERO;
        int mesasOcupadas = 0;
        for (Pedido p : abertos) {
            if (p.getTotal() != null) totalAberto = totalAberto.add(p.getTotal());
            if (p.getMesaId() != null) mesasOcupadas++;
        }

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("data", dia.toString());
        r.put("totalVendido", totalVendido);
        r.put("quantidadeVendas", fechados.size());
        r.put("totalMesa", totalMesa);
        r.put("totalBalcao", totalBalcao);
        r.put("totalDelivery", totalDelivery);
        r.put("porForma", porForma);
        r.put("totalEmAberto", totalAberto);
        r.put("pedidosEmAberto", abertos.size());
        r.put("mesasOcupadas", mesasOcupadas);
        return r;
    }

    /**
     * GET /api/resumo/fechadas        -> comandas pagas de hoje
     * GET /api/resumo/fechadas?data=2026-11-24
     */
    @GetMapping("/fechadas")
    public List<Map<String, Object>> fechadas(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {

        Long empresa = empresaAtual.idObrigatorio();
        LocalDate dia = data == null ? LocalDate.now() : data;
        LocalDateTime inicio = dia.atStartOfDay();
        LocalDateTime fim = dia.atTime(LocalTime.MAX);

        List<Pedido> lista = pedidoRepository
                .findByEmpresaIdAndStatusAndCriadoEmBetween(empresa, "FINALIZADO", inicio, fim);

        List<Map<String, Object>> saida = new ArrayList<>();
        for (Pedido p : lista) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", p.getId());
            m.put("tipo", p.getTipo());
            m.put("mesaId", p.getMesaId());
            m.put("clienteNome", p.getClienteNome());
            m.put("total", p.getTotal());
            m.put("criadoEm", p.getCriadoEm());
            m.put("finalizadoEm", p.getFinalizadoEm());

            List<String> formas = new ArrayList<>();
            if (p.getPagamentos() != null) {
                for (Pagamento pg : p.getPagamentos()) {
                    if (pg.getForma() != null) formas.add(pg.getForma());
                }
            }
            m.put("formas", formas);
            m.put("itens", p.getItens() == null ? 0 : p.getItens().size());
            saida.add(m);
        }
        return saida;
    }
}
