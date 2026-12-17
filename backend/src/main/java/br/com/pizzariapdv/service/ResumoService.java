package br.com.pizzariapdv.service;

import br.com.pizzariapdv.mapper.RelatorioMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import br.com.pizzariapdv.dto.ResumoPedidoResponse;
import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import java.util.Locale;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class ResumoService {

    private final PedidoRepository pedidoRepository;
    private final PagamentoRepository pagamentoRepository;
    private final EmpresaAtual empresaAtual;

    public ResumoService(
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

    public Map<String, Object> dia(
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

        List<Pedido> abertos = pedidoRepository.buscarPedidosAtivos(empresa);
        BigDecimal totalAberto = BigDecimal.ZERO;
        Map<String, BigDecimal> pendenciasPorModalidade = new LinkedHashMap<>();
        for (String tipo : List.of("MESA", "BALCAO", "DELIVERY")) {
            pendenciasPorModalidade.put(tipo, BigDecimal.ZERO);
        }
        int pedidosComSaldoPendente = 0;
        Set<Long> mesas = new HashSet<>();
        for (Pedido p : abertos) {
            BigDecimal pago = p.getPagamentos() == null ? BigDecimal.ZERO
                    : p.getPagamentos().stream().map(pg -> nz(pg.getValor()))
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal pendente = nz(p.getTotal()).subtract(pago).max(BigDecimal.ZERO);
            totalAberto = totalAberto.add(pendente);
            pendenciasPorModalidade.merge(normalizar(p.getTipo()), pendente, BigDecimal::add);
            if (pendente.signum() > 0) pedidosComSaldoPendente++;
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
        r.put("pendenciasPorModalidade", pendenciasPorModalidade);
        r.put("pedidosComSaldoPendente", pedidosComSaldoPendente);
        r.put("pedidosEmAberto", abertos.size());
        r.put("mesasOcupadas", mesas.size());

        return r;
    }

    // ==========================================
    // HISTORICO DE VENDAS FINALIZADAS
    // ==========================================

    public List<ResumoPedidoResponse> fechadas(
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

        List<ResumoPedidoResponse> saida =
                new ArrayList<>();

        for (Pedido p : lista) {
            saida.add(RelatorioMapper.pedido(p));
        }

        return saida;
    }

    // ==========================================
    // FILA DE RETIRADA DO BALCAO
    // ==========================================

    public List<ResumoPedidoResponse> retirada() {

        Long empresa = empresaAtual.idObrigatorio();

        List<Pedido> lista = pedidoRepository
                .findByEmpresaIdAndTipoAndStatusAndEntregueEmIsNullOrderByFinalizadoEmAsc(
                        empresa,
                        "BALCAO",
                        "FINALIZADO"
                );

        List<ResumoPedidoResponse> saida =
                new ArrayList<>();

        for (Pedido p : lista) {

            if (p.getPagamentos() == null
                    || p.getPagamentos().stream().map(pg -> nz(pg.getValor()))
                            .reduce(BigDecimal.ZERO, BigDecimal::add).signum() <= 0) {
                continue;
            }

            saida.add(RelatorioMapper.pedido(p));
        }

        return saida;
    }

    private BigDecimal nz(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }

    private String normalizar(String valor) {
        return valor == null || valor.isBlank() ? "OUTRO"
                : valor.trim().toUpperCase(Locale.ROOT);
    }
}
