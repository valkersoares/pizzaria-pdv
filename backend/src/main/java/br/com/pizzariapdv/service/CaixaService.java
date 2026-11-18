package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.MovimentacaoCaixa;
import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.repository.MovimentacaoCaixaRepository;
import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.ProdutoRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Regras do caixa por TURNO.
 */
@Service
public class CaixaService {

    private static final String TA = "ABERTURA";
    private static final String TF = "FECHAMENTO";
    private static final String SANGRIA = "SANGRIA";
    private static final String SUPRIMENTO = "SUPRIMENTO";

    private final MovimentacaoCaixaRepository movimentacaoRepository;
    private final PagamentoRepository pagamentoRepository;
    private final ProdutoRepository produtoRepository;

    public CaixaService(MovimentacaoCaixaRepository movimentacaoRepository,
                        PagamentoRepository pagamentoRepository,
                        ProdutoRepository produtoRepository) {
        this.movimentacaoRepository = movimentacaoRepository;
        this.pagamentoRepository = pagamentoRepository;
        this.produtoRepository = produtoRepository;
    }

    // -----------------------------------------------------------------
    // TURNO ATUAL
    // -----------------------------------------------------------------

    public MovimentacaoCaixa turnoAberto(Long empresaId) {
        List<MovimentacaoCaixa> ultimas = movimentacaoRepository
                .findTop20ByEmpresaIdAndTipoOrderByCriadoEmDesc(empresaId, TA);
        for (MovimentacaoCaixa abertura : ultimas) {
            LocalDateTime quando = abertura.getCriadoEm();
            boolean fechadoDepois = movimentacaoRepository
                    .findByEmpresaIdAndCriadoEmBetween(empresaId, quando, LocalDateTime.now())
                    .stream()
                    .anyMatch(m -> TF.equals(m.getTipo()));
            if (!fechadoDepois) {
                return abertura;
            }
        }
        return null;
    }

    public MovimentacaoCaixa abrir(Long empresaId, Long usuarioId, BigDecimal valor, String descricao) {
        if (turnoAberto(empresaId) != null) {
            throw new IllegalStateException("Ja existe um turno aberto. Feche o caixa antes de abrir outro.");
        }
        if (valor == null || valor.compareTo(BigDecimal.ZERO) < 0) {
            valor = BigDecimal.ZERO;
        }
        MovimentacaoCaixa m = new MovimentacaoCaixa();
        m.setEmpresaId(empresaId);
        m.setUsuarioId(usuarioId);
        m.setTipo(TA);
        m.setValor(valor);
        m.setDescricao(descricao == null ? "Abertura de caixa" : descricao);
        return movimentacaoRepository.save(m);
    }

    public MovimentacaoCaixa lancar(Long empresaId, Long usuarioId, String tipo,
                                    BigDecimal valor, String descricao) {
        if (turnoAberto(empresaId) == null) {
            throw new IllegalStateException("Nenhum turno aberto. Abra o caixa primeiro.");
        }
        if (valor == null || valor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Informe um valor maior que zero.");
        }
        MovimentacaoCaixa m = new MovimentacaoCaixa();
        m.setEmpresaId(empresaId);
        m.setUsuarioId(usuarioId);
        m.setTipo(tipo);
        m.setValor(valor);
        m.setDescricao(descricao);
        return movimentacaoRepository.save(m);
    }

    public MovimentacaoCaixa sangria(Long empresaId, Long usuarioId, BigDecimal valor, String descricao) {
        return lancar(empresaId, usuarioId, SANGRIA, valor,
                descricao == null ? "Sangria (retirada)" : descricao);
    }

    public MovimentacaoCaixa suprimento(Long empresaId, Long usuarioId, BigDecimal valor, String descricao) {
        return lancar(empresaId, usuarioId, SUPRIMENTO, valor,
                descricao == null ? "Suprimento (reforco)" : descricao);
    }

    // -----------------------------------------------------------------
    // FECHAMENTO
    // -----------------------------------------------------------------

    public Map<String, Object> fechar(Long empresaId, Long usuarioId,
                                      BigDecimal valorInformado, String descricao) {
        MovimentacaoCaixa abertura = turnoAberto(empresaId);
        if (abertura == null) {
            throw new IllegalStateException("Nenhum turno aberto para fechar.");
        }

        LocalDateTime inicio = abertura.getCriadoEm();
        LocalDateTime fim = LocalDateTime.now();

        List<MovimentacaoCaixa> doTurno = movimentacaoRepository
                .findByEmpresaIdAndCriadoEmBetween(empresaId, inicio, fim);

        BigDecimal valorAbertura = nz(abertura.getValor());
        BigDecimal sangrias = soma(doTurno, SANGRIA);
        BigDecimal suprimentos = soma(doTurno, SUPRIMENTO);

        List<Pagamento> pagamentos = pagamentosDoPeriodo(empresaId, inicio, fim);

        BigDecimal vendasTotal = BigDecimal.ZERO;
        BigDecimal vendasDinheiro = BigDecimal.ZERO;
        Map<String, BigDecimal> porForma = new LinkedHashMap<>();
        for (Pagamento p : pagamentos) {
            BigDecimal v = nz(p.getValor());
            vendasTotal = vendasTotal.add(v);
            String forma = p.getForma() == null ? "OUTRO" : p.getForma().toUpperCase();
            porForma.put(forma, porForma.getOrDefault(forma, BigDecimal.ZERO).add(v));
            if ("DINHEIRO".equals(forma)) {
                vendasDinheiro = vendasDinheiro.add(v);
            }
        }

        BigDecimal esperado = valorAbertura
                .add(vendasDinheiro)
                .add(suprimentos)
                .subtract(sangrias)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal informado = valorInformado == null ? esperado : valorInformado.setScale(2, RoundingMode.HALF_UP);
        BigDecimal diferenca = informado.subtract(esperado).setScale(2, RoundingMode.HALF_UP);

        MovimentacaoCaixa fechamento = new MovimentacaoCaixa();
        fechamento.setEmpresaId(empresaId);
        fechamento.setUsuarioId(usuarioId);
        fechamento.setTipo(TF);
        fechamento.setValor(esperado);
        fechamento.setDescricao((descricao == null ? "Fechamento de caixa" : descricao)
                + " | informado: " + informado + " | diferenca: " + diferenca);
        movimentacaoRepository.save(fechamento);

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("turnoInicio", inicio);
        r.put("turnoFim", fim);
        r.put("valorAbertura", valorAbertura);
        r.put("vendasTotal", vendasTotal.setScale(2, RoundingMode.HALF_UP));
        r.put("vendasDinheiro", vendasDinheiro.setScale(2, RoundingMode.HALF_UP));
        r.put("porForma", porForma);
        r.put("sangrias", sangrias.setScale(2, RoundingMode.HALF_UP));
        r.put("suprimentos", suprimentos.setScale(2, RoundingMode.HALF_UP));
        r.put("esperadoNaGaveta", esperado);
        r.put("valorInformado", informado);
        r.put("diferenca", diferenca);
        r.put("situacao", diferenca.compareTo(BigDecimal.ZERO) == 0 ? "CONFERE"
                : (diferenca.compareTo(BigDecimal.ZERO) > 0 ? "SOBRA" : "FALTA"));
        r.put("quantidadePagamentos", pagamentos.size());
        return r;
    }

    // -----------------------------------------------------------------
    // RELATORIOS
    // -----------------------------------------------------------------

    public Map<String, Object> relatorioDoDia(Long empresaId, LocalDate data) {
        LocalDate dia = data == null ? LocalDate.now() : data;
        LocalDateTime inicio = dia.atStartOfDay();
        LocalDateTime fim = dia.atTime(LocalTime.MAX);

        List<MovimentacaoCaixa> movs = movimentacaoRepository
                .findByEmpresaIdAndCriadoEmBetween(empresaId, inicio, fim);

        List<Pagamento> pagamentos = pagamentosDoPeriodo(empresaId, inicio, fim);

        BigDecimal total = BigDecimal.ZERO;
        BigDecimal troco = BigDecimal.ZERO;
        Map<String, BigDecimal> porForma = new LinkedHashMap<>();
        for (Pagamento p : pagamentos) {
            total = total.add(nz(p.getValor()));
            troco = troco.add(nz(p.getTroco()));
            String forma = p.getForma() == null ? "OUTRO" : p.getForma().toUpperCase();
            porForma.put(forma, porForma.getOrDefault(forma, BigDecimal.ZERO).add(nz(p.getValor())));
        }

        BigDecimal ticket = pagamentos.isEmpty()
                ? BigDecimal.ZERO
                : total.divide(BigDecimal.valueOf(pagamentos.size()), 2, RoundingMode.HALF_UP);

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("data", dia.toString());
        r.put("faturamento", total.setScale(2, RoundingMode.HALF_UP));
        r.put("quantidadeVendas", pagamentos.size());
        r.put("ticketMedio", ticket);
        r.put("trocoTotal", troco.setScale(2, RoundingMode.HALF_UP));
        r.put("porFormaPagamento", porForma);
        r.put("sangrias", soma(movs, SANGRIA).setScale(2, RoundingMode.HALF_UP));
        r.put("suprimentos", soma(movs, SUPRIMENTO).setScale(2, RoundingMode.HALF_UP));
        r.put("movimentacoesCaixa", movs.size());
        return r;
    }

    /**
     * Produtos mais vendidos, com NOME do produto e filtro por data.
     *
     * @param data  dia a considerar; se vier null, considera todas as vendas.
     */
    public List<Map<String, Object>> maisVendidos(Long empresaId, LocalDate data) {
        List<Pagamento> pagamentos;
        if (data == null) {
            pagamentos = pagamentoRepository.findAll().stream()
                    .filter(p -> p.getPedido() != null
                            && p.getPedido().getEmpresaId() != null
                            && p.getPedido().getEmpresaId().equals(empresaId))
                    .toList();
        } else {
            pagamentos = pagamentosDoPeriodo(empresaId, data.atStartOfDay(), data.atTime(LocalTime.MAX));
        }

        Map<Long, Integer> quantidade = new LinkedHashMap<>();
        Map<Long, BigDecimal> valor = new LinkedHashMap<>();

        for (Pagamento p : pagamentos) {
            if (p.getPedido() == null || p.getPedido().getItens() == null) continue;
            for (var item : p.getPedido().getItens()) {
                Long produtoId = item.getProdutoId();
                if (produtoId == null) continue;
                int qtd = item.getQuantidade() == null ? 0 : item.getQuantidade();
                quantidade.put(produtoId, quantidade.getOrDefault(produtoId, 0) + qtd);
                valor.put(produtoId, valor.getOrDefault(produtoId, BigDecimal.ZERO).add(nz(item.getTotal())));
            }
        }

        List<Map<String, Object>> lista = new ArrayList<>();
        for (Map.Entry<Long, Integer> e : quantidade.entrySet()) {
            Map<String, Object> linha = new LinkedHashMap<>();
            linha.put("produtoId", e.getKey());
            linha.put("produtoNome", nomeDoProduto(e.getKey()));
            linha.put("quantidadeVendida", e.getValue());
            linha.put("valorTotal", valor.getOrDefault(e.getKey(), BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
            lista.add(linha);
        }
        lista.sort((a, b) -> Integer.compare((Integer) b.get("quantidadeVendida"), (Integer) a.get("quantidadeVendida")));
        return lista;
    }

    /** Busca o nome do produto; se nao achar, devolve "Produto <id>". */
    private String nomeDoProduto(Long produtoId) {
        try {
            Produto p = produtoRepository.findById(produtoId).orElse(null);
            if (p != null && p.getNome() != null) {
                return p.getNome();
            }
        } catch (Exception e) {
            // se a busca falhar, cai no nome generico abaixo
        }
        return "Produto " + produtoId;
    }

    // -----------------------------------------------------------------
    /** Pagamentos da empresa dentro de um periodo. */
    private List<Pagamento> pagamentosDoPeriodo(Long empresaId, LocalDateTime inicio, LocalDateTime fim) {
        return pagamentoRepository.findAll().stream()
                .filter(p -> p.getPedido() != null
                        && p.getPedido().getEmpresaId() != null
                        && p.getPedido().getEmpresaId().equals(empresaId))
                .filter(p -> p.getPagoEm() != null
                        && !p.getPagoEm().isBefore(inicio)
                        && !p.getPagoEm().isAfter(fim))
                .toList();
    }

    private BigDecimal soma(List<MovimentacaoCaixa> lista, String tipo) {
        BigDecimal t = BigDecimal.ZERO;
        for (MovimentacaoCaixa m : lista) {
            if (tipo.equals(m.getTipo())) t = t.add(nz(m.getValor()));
        }
        return t;
    }

    private BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
