package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.MovimentacaoCaixa;
import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;

import br.com.pizzariapdv.repository.MovimentacaoCaixaRepository;
import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.ProdutoRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class CaixaService {
    @org.springframework.beans.factory.annotation.Autowired
    private PermissaoPerfilService permissoes;

    private static final String ABERTURA = "ABERTURA";
    private static final String FECHAMENTO = "FECHAMENTO";
    private static final String SANGRIA = "SANGRIA";
    private static final String SUPRIMENTO = "SUPRIMENTO";

    private static final BigDecimal ZERO =
            BigDecimal.ZERO.setScale(2);

    private static final BigDecimal VALOR_MAXIMO =
            new BigDecimal("99999999.99");

    private final MovimentacaoCaixaRepository movimentacaoRepository;
    private final PagamentoRepository pagamentoRepository;
    private final ProdutoRepository produtoRepository;
    private final PedidoRepository pedidoRepository;
    private final EmpresaAtual empresaAtual;
    private final BloqueioFinanceiroService bloqueioFinanceiroService;

    public CaixaService(
            MovimentacaoCaixaRepository movimentacaoRepository,
            PagamentoRepository pagamentoRepository,
            ProdutoRepository produtoRepository,
            PedidoRepository pedidoRepository,
            EmpresaAtual empresaAtual,
            BloqueioFinanceiroService bloqueioFinanceiroService) {

        this.movimentacaoRepository = movimentacaoRepository;
        this.pagamentoRepository = pagamentoRepository;
        this.produtoRepository = produtoRepository;
        this.pedidoRepository = pedidoRepository;
        this.empresaAtual = empresaAtual;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
    }

    // =====================================================
    // CONSULTAR TURNO ABERTO
    // =====================================================

    @Transactional(readOnly = true)
    public List<br.com.pizzariapdv.dto.CaixaResponse> listarMovimentacoes() {
        return movimentacaoRepository.findByEmpresaIdOrderByCriadoEmDesc(empresaAtual.idObrigatorio())
                .stream().map(br.com.pizzariapdv.mapper.CaixaMapper::movimento).toList();
    }

    @Transactional(readOnly = true)
    public MovimentacaoCaixa turnoAberto(Long empresaId) {

        return movimentacaoRepository
                .findFirstByEmpresaIdAndTipoInOrderByCriadoEmDescIdDesc(
                        empresaId,
                        List.of(ABERTURA, FECHAMENTO))
                .filter(m -> ABERTURA.equals(m.getTipo()))
                .orElse(null);
    }

    // =====================================================
    // ABERTURA DE CAIXA
    // =====================================================

    @Transactional
    public MovimentacaoCaixa abrir(
            Long empresaId,
            Long usuarioId,
            BigDecimal valor,
            String descricao) {

        validarOperador(empresaId, usuarioId);
        bloqueioFinanceiroService.bloquear(empresaId);

        if (turnoAberto(empresaId) != null) {

            throw conflito(
                    "Ja existe um turno de caixa aberto.");
        }

        BigDecimal valorAbertura =
                validarValor(
                        valor == null ? ZERO : valor,
                        true);

        return registrarMovimentacao(
                empresaId,
                usuarioId,
                ABERTURA,
                valorAbertura,
                descricaoPadrao(
                        descricao,
                        "Abertura de caixa"),
                LocalDateTime.now(), null);
    }

    // =====================================================
    // LANCAMENTO DE MOVIMENTACAO
    // =====================================================

    @Transactional
    public MovimentacaoCaixa lancar(
            Long empresaId,
            Long usuarioId,
            String tipo,
            BigDecimal valor,
            String descricao) {

        validarOperador(empresaId, usuarioId);
        bloqueioFinanceiroService.bloquear(empresaId);

        String tipoNormalizado =
                normalizar(tipo);

        if (!SANGRIA.equals(tipoNormalizado)
                && !SUPRIMENTO.equals(tipoNormalizado)) {

            throw erro(
                    "Tipo de movimentacao nao permitido.");
        }

        MovimentacaoCaixa abertura =
                exigirTurnoAberto(empresaId);

        BigDecimal valorMovimentacao =
                validarValor(valor, false);

        permissoes.exigirFinanceiro(br.com.pizzariapdv.model.OperacaoPermissao.valueOf(tipoNormalizado), "X-Autorizacao-Gerencial", abertura.getId(), valorMovimentacao, descricaoPadrao(descricao, tipoNormalizado));
        LocalDateTime agora = LocalDateTime.now();

        if (SANGRIA.equals(tipoNormalizado)) {

            BigDecimal saldoDisponivel =
                    calcularSaldoGaveta(
                            empresaId,
                            abertura,
                            agora);

            if (valorMovimentacao
                    .compareTo(saldoDisponivel) > 0) {

                throw conflito(
                        "Saldo insuficiente na gaveta. "
                        + "Disponivel: R$ "
                        + saldoDisponivel);
            }
        }

        return registrarMovimentacao(
                empresaId,
                usuarioId,
                tipoNormalizado,
                valorMovimentacao,
                descricaoPadrao(
                        descricao,
                        tipoNormalizado),
                agora, abertura.getId());
    }

    // =====================================================
    // SANGRIA
    // =====================================================

    @Transactional
    public MovimentacaoCaixa sangria(
            Long empresaId,
            Long usuarioId,
            BigDecimal valor,
            String descricao) {

        return lancar(
                empresaId,
                usuarioId,
                SANGRIA,
                valor,
                descricaoPadrao(
                        descricao,
                        "Sangria - retirada de dinheiro"));
    }

    // =====================================================
    // SUPRIMENTO
    // =====================================================

    @Transactional
    public MovimentacaoCaixa suprimento(
            Long empresaId,
            Long usuarioId,
            BigDecimal valor,
            String descricao) {

        return lancar(
                empresaId,
                usuarioId,
                SUPRIMENTO,
                valor,
                descricaoPadrao(
                        descricao,
                        "Suprimento - entrada de dinheiro"));
    }

    // =====================================================
    // FECHAMENTO DE CAIXA
    // =====================================================

    @Transactional
    public Map<String, Object> fechar(
            Long empresaId,
            Long usuarioId,
            BigDecimal valorInformado,
            String descricao) {

        validarOperador(empresaId, usuarioId);
        bloqueioFinanceiroService.bloquear(empresaId);

        MovimentacaoCaixa abertura =
                exigirTurnoAberto(empresaId);

        BigDecimal informado =
                validarValor(valorInformado, true);
        permissoes.exigirFinanceiro(br.com.pizzariapdv.model.OperacaoPermissao.FECHAR_CAIXA, "X-Autorizacao-Gerencial", abertura.getId(), informado, descricao);

        LocalDateTime inicio =
                abertura.getCriadoEm();

        LocalDateTime fim =
                LocalDateTime.now();

        List<MovimentacaoCaixa> movimentacoes =
                movimentacoesDoTurno(empresaId, abertura, fim);

        List<Pagamento> pagamentos =
                pagamentosDoTurno(empresaId, abertura, fim);

        Map<String, BigDecimal> porForma =
                totalizarPorForma(pagamentos);

        BigDecimal bruto =
                somarRecebimentos(pagamentos);

        BigDecimal estornos =
                somarEstornos(pagamentos);

        BigDecimal liquido =
                bruto.subtract(estornos);

        BigDecimal dinheiroLiquido =
                porForma.getOrDefault(
                        "DINHEIRO",
                        ZERO);

        BigDecimal dinheiroBruto =
                somarRecebimentosDinheiro(pagamentos);

        BigDecimal estornosDinheiro =
                somarEstornosDinheiro(pagamentos);

        BigDecimal sangrias =
                soma(movimentacoes, SANGRIA);

        BigDecimal suprimentos =
                soma(movimentacoes, SUPRIMENTO);

        BigDecimal valorAbertura =
                nz(abertura.getValor());

        BigDecimal esperado =
                valorAbertura
                        .add(dinheiroLiquido)
                        .add(suprimentos)
                        .subtract(sangrias);

        BigDecimal diferenca =
                informado.subtract(esperado);

        String situacao =
                diferenca.signum() == 0
                        ? "CONFERE"
                        : diferenca.signum() > 0
                                ? "SOBRA"
                                : "FALTA";

        String historico =
                descricaoPadrao(
                        descricao,
                        "Fechamento de caixa")
                + " | Esperado: " + esperado
                + " | Informado: " + informado
                + " | Diferenca: " + diferenca
                + " | Situacao: " + situacao
                + " | Recebimentos: " + bruto
                + " | Estornos: " + estornos;

        MovimentacaoCaixa fechamento =
                registrarMovimentacao(
                        empresaId,
                        usuarioId,
                        FECHAMENTO,
                        validarValor(informado, true),
                        historico,
                        fim, abertura.getId());

        Map<String, Object> resultado =
                new LinkedHashMap<>();

        resultado.put("idFechamento", fechamento.getId());
        resultado.put("idAbertura", abertura.getId());
        resultado.put("turnoInicio", inicio);
        resultado.put("turnoFim", fim);
        resultado.put("valorAbertura", valorAbertura);

        resultado.put("vendasTotal", liquido); // Compatibilidade: recebimentos liquidos.
        resultado.put("recebimentosBrutos", bruto);
        resultado.put("recebimentosLiquidos", liquido);
        List<Pedido> vendasTurno = vendasFinalizadas(empresaId, inicio, fim);
        resultado.put("valorVendasFinalizadas", totalVendas(vendasTurno));
        resultado.put("quantidadePedidosComRecebimento", contarVendas(pagamentos));
        resultado.put("quantidadePagamentosSemTurno", pagamentos.stream().filter(p -> p.getTurnoCaixaId() == null).count());
        resultado.put("vendasDinheiro", dinheiroLiquido);

        resultado.put("faturamentoBruto", bruto);
        resultado.put("faturamentoLiquido", liquido);
        resultado.put("totalEstornos", estornos);

        resultado.put("recebimentosDinheiro", dinheiroBruto);
        resultado.put("estornosDinheiro", estornosDinheiro);

        resultado.put("porForma", porForma);
        resultado.put("sangrias", sangrias);
        resultado.put("suprimentos", suprimentos);

        resultado.put("esperadoNaGaveta", esperado);
        resultado.put("valorInformado", informado);
        resultado.put("diferenca", diferenca);
        resultado.put("situacao", situacao);

        resultado.put(
                "quantidadePagamentos",
                pagamentos.size());

        resultado.put(
                "quantidadeVendas",
                vendasTurno.size());

        resultado.put(
                "quantidadePedidosEstornados",
                contarPedidosEstornados(pagamentos));

        resultado.put(
                "mensagem",
                "Caixa fechado com sucesso.");

        return resultado;
    }

    // =====================================================
    // CONSULTAR SALDO DA GAVETA
    // =====================================================

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public BigDecimal saldoGaveta(Long empresaId) {

        MovimentacaoCaixa abertura =
                exigirTurnoAberto(empresaId);

        return calcularSaldoGaveta(
                empresaId,
                abertura,
                LocalDateTime.now());
    }

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Map<String, Object> composicaoGaveta(Long empresaId) {
        return composicaoGaveta(empresaId, exigirTurnoAberto(empresaId), LocalDateTime.now());
    }

    private Map<String, Object> composicaoGaveta(Long empresaId,
            MovimentacaoCaixa abertura, LocalDateTime fim) {
        List<MovimentacaoCaixa> movimentos = movimentacoesDoTurno(empresaId, abertura, fim);
        List<Pagamento> pagamentos = pagamentosDoTurno(empresaId, abertura, fim);
        BigDecimal inicial = nz(abertura.getValor());
        BigDecimal bruto = somarRecebimentosDinheiro(pagamentos);
        BigDecimal estornos = somarEstornosDinheiro(pagamentos);
        BigDecimal liquido = bruto.subtract(estornos);
        BigDecimal suprimentos = soma(movimentos, SUPRIMENTO);
        BigDecimal sangrias = soma(movimentos, SANGRIA);
        BigDecimal saldo = inicial.add(liquido).add(suprimentos).subtract(sangrias)
                .setScale(2, RoundingMode.HALF_UP);
        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("idAbertura", abertura.getId());
        resultado.put("valorAbertura", inicial);
        resultado.put("recebimentosDinheiro", bruto);
        resultado.put("estornosDinheiro", estornos);
        resultado.put("vendasDinheiro", liquido);
        resultado.put("dinheiroLiquido", liquido);
        resultado.put("suprimentos", suprimentos);
        resultado.put("sangrias", sangrias);
        resultado.put("saldoGaveta", saldo);
        resultado.put("esperadoNaGaveta", saldo);
        return resultado;
    }

    // Registros vinculados ao turno e legados sem vinculo sao conjuntos disjuntos.
    private List<Pagamento> pagamentosDoTurno(Long empresaId,
            MovimentacaoCaixa abertura, LocalDateTime fim) {
        List<Pagamento> registros = new ArrayList<>(
                pagamentoRepository.buscarPorTurnoCaixa(empresaId, abertura.getId()));
        registros.addAll(pagamentoRepository.buscarSemTurnoPorPeriodo(
                empresaId, abertura.getCriadoEm(), fim));
        return registros;
    }

    private List<MovimentacaoCaixa> movimentacoesDoTurno(Long empresaId,
            MovimentacaoCaixa abertura, LocalDateTime fim) {
        List<MovimentacaoCaixa> registros = new ArrayList<>(
                movimentacaoRepository.buscarMovimentacoesDoTurno(empresaId, abertura.getId()));
        registros.addAll(movimentacaoRepository.buscarSemTurnoPorPeriodo(
                empresaId, abertura.getCriadoEm(), fim));
        return registros;
    }

    private List<Pedido> vendasFinalizadas(Long empresaId, LocalDateTime inicio,
            LocalDateTime fim) {
        return pedidoRepository.buscarVendasFinalizadasPorPeriodo(empresaId, inicio, fim);
    }

    private BigDecimal totalVendas(List<Pedido> vendas) {
        return vendas.stream().map(p -> nz(p.getTotal())).reduce(ZERO, BigDecimal::add);
    }

    private void validarOperador(Long empresaId, Long usuarioId) {
        if (empresaId == null || empresaId <= 0 || usuarioId == null || usuarioId <= 0
                || !empresaId.equals(empresaAtual.id())
                || !usuarioId.equals(empresaAtual.usuarioId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Empresa ou operador incompatível com a sessão.");
        }
    }

    private BigDecimal calcularSaldoGaveta(
            Long empresaId,
            MovimentacaoCaixa abertura,
            LocalDateTime fim) {

        return (BigDecimal) composicaoGaveta(empresaId, abertura, fim).get("saldoGaveta");
    }

    // =====================================================
    // RELATORIO FINANCEIRO DIARIO
    // =====================================================

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Map<String, Object> relatorioDoDia(
            Long empresaId,
            LocalDate data) {

        LocalDate dia =
                data == null
                        ? LocalDate.now()
                        : data;

        LocalDateTime inicio =
                dia.atStartOfDay();

        LocalDateTime fim =
                dia.plusDays(1).atStartOfDay();

        List<MovimentacaoCaixa> movimentacoes =
                movimentacaoRepository.buscarPorPeriodo(
                        empresaId,
                        inicio,
                        fim);

        List<Pagamento> pagamentos =
                pagamentoRepository.buscarPorPeriodo(
                        empresaId,
                        inicio,
                        fim);

        BigDecimal bruto =
                somarRecebimentos(pagamentos);

        BigDecimal estornos =
                somarEstornos(pagamentos);

        BigDecimal liquido =
                bruto.subtract(estornos);

        List<Pedido> vendas = vendasFinalizadas(empresaId, inicio, fim);
        BigDecimal valorVendas = totalVendas(vendas);
        long quantidadeVendas = vendas.size();

        BigDecimal ticketMedio =
                quantidadeVendas == 0
                        ? ZERO
                        : valorVendas.divide(
                                BigDecimal.valueOf(
                                        quantidadeVendas),
                                2,
                                RoundingMode.HALF_UP);

        BigDecimal trocoTotal =
                pagamentos.stream()
                        .filter(p ->
                                nz(p.getValor()).signum() > 0)
                        .map(p -> nz(p.getTroco()))
                        .reduce(ZERO, BigDecimal::add);

        Map<String, Object> resultado =
                new LinkedHashMap<>();

        resultado.put("data", dia.toString());

        resultado.put("faturamento", liquido);
        resultado.put("recebimentosBrutos", bruto);
        resultado.put("recebimentosLiquidos", liquido);
        resultado.put("valorVendasFinalizadas", valorVendas);
        resultado.put("quantidadePedidosComRecebimento", contarVendas(pagamentos));
        resultado.put("faturamentoBruto", bruto);
        resultado.put("faturamentoLiquido", liquido);
        resultado.put("totalEstornos", estornos);

        resultado.put(
                "quantidadeVendas",
                quantidadeVendas);

        resultado.put(
                "quantidadePagamentos",
                pagamentos.size());

        resultado.put(
                "quantidadePedidosEstornados",
                contarPedidosEstornados(pagamentos));

        resultado.put("ticketMedio", ticketMedio);
        resultado.put("trocoTotal", trocoTotal);

        resultado.put(
                "porFormaPagamento",
                totalizarPorForma(pagamentos));

        resultado.put(
                "sangrias",
                soma(movimentacoes, SANGRIA));

        resultado.put(
                "suprimentos",
                soma(movimentacoes, SUPRIMENTO));

        resultado.put(
                "movimentacoesCaixa",
                movimentacoes.size());

        return resultado;
    }

    // =====================================================
    // RANKING DE PRODUTOS
    // =====================================================

    @Transactional(readOnly = true)
    public List<Map<String, Object>> maisVendidos(
            Long empresaId,
            LocalDate data) {

        List<Pedido> vendas = data == null
                ? pedidoRepository.findByEmpresaId(empresaId).stream()
                        .filter(p -> "FINALIZADO".equals(p.getStatus())).toList()
                : vendasFinalizadas(empresaId, data.atStartOfDay(),
                        data.plusDays(1).atStartOfDay());

        Map<Long, Long> quantidades =
                new LinkedHashMap<>();

        Map<Long, BigDecimal> valores =
                new LinkedHashMap<>();

        for (Pedido pedido : vendas) {

            if (pedido.getItens() == null) {
                continue;
            }

            for (var item : pedido.getItens()) {

                Long produtoId =
                        item.getProdutoId();

                if (produtoId == null) {
                    continue;
                }

                long quantidade =
                        item.getQuantidade() == null
                                ? 0
                                : item.getQuantidade();

                if (quantidade <= 0) {
                    continue;
                }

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

        List<Map<String, Object>> ranking =
                new ArrayList<>();

        for (var entrada : quantidades.entrySet()) {

            Long produtoId =
                    entrada.getKey();

            Map<String, Object> linha =
                    new LinkedHashMap<>();

            linha.put("produtoId", produtoId);

            linha.put(
                    "produtoNome",
                    nomeDoProduto(
                            empresaId,
                            produtoId));

            linha.put(
                    "quantidadeVendida",
                    entrada.getValue());

            linha.put(
                    "valorTotal",
                    valores.getOrDefault(
                            produtoId,
                            ZERO));

            ranking.add(linha);
        }

        ranking.sort((a, b) -> {

            long quantidadeA =
                    ((Number) a.get(
                            "quantidadeVendida")).longValue();

            long quantidadeB =
                    ((Number) b.get(
                            "quantidadeVendida")).longValue();

            int comparacao =
                    Long.compare(
                            quantidadeB,
                            quantidadeA);

            if (comparacao != 0) {
                return comparacao;
            }

            return Long.compare(
                    ((Number) a.get("produtoId")).longValue(),
                    ((Number) b.get("produtoId")).longValue());
        });

        return ranking;
    }

    // =====================================================
    // TOTALIZACAO POR FORMA DE PAGAMENTO
    // =====================================================

    private Map<String, BigDecimal> totalizarPorForma(
            List<Pagamento> pagamentos) {

        Map<String, BigDecimal> resultado =
                new LinkedHashMap<>();

        resultado.put("DINHEIRO", ZERO);
        resultado.put("PIX", ZERO);
        resultado.put("DEBITO", ZERO);
        resultado.put("CREDITO", ZERO);
        resultado.put("VOUCHER", ZERO);

        for (Pagamento pagamento : pagamentos) {

            String forma =
                    normalizar(pagamento.getForma());

            if (forma.isBlank()) {
                forma = "OUTRO";
            }

            resultado.merge(
                    forma,
                    nz(pagamento.getValor()),
                    BigDecimal::add);
        }

        return resultado;
    }

    // =====================================================
    // RECEBIMENTOS E ESTORNOS
    // =====================================================

    private BigDecimal somarRecebimentos(
            List<Pagamento> pagamentos) {

        return pagamentos.stream()
                .map(p -> nz(p.getValor()))
                .filter(v -> v.signum() > 0)
                .reduce(ZERO, BigDecimal::add);
    }

    private BigDecimal somarEstornos(
            List<Pagamento> pagamentos) {

        return pagamentos.stream()
                .map(p -> nz(p.getValor()))
                .filter(v -> v.signum() < 0)
                .map(BigDecimal::abs)
                .reduce(ZERO, BigDecimal::add);
    }

    private BigDecimal somarRecebimentosDinheiro(
            List<Pagamento> pagamentos) {

        return pagamentos.stream()
                .filter(p ->
                        "DINHEIRO".equals(
                                normalizar(p.getForma())))
                .map(p -> nz(p.getValor()))
                .filter(v -> v.signum() > 0)
                .reduce(ZERO, BigDecimal::add);
    }

    private BigDecimal somarEstornosDinheiro(
            List<Pagamento> pagamentos) {

        return pagamentos.stream()
                .filter(p ->
                        "DINHEIRO".equals(
                                normalizar(p.getForma())))
                .map(p -> nz(p.getValor()))
                .filter(v -> v.signum() < 0)
                .map(BigDecimal::abs)
                .reduce(ZERO, BigDecimal::add);
    }

    // =====================================================
    // CONTAGEM DE PEDIDOS
    // =====================================================

    private long contarVendas(
            List<Pagamento> pagamentos) {

        return pagamentos.stream()
                .filter(p ->
                        nz(p.getValor()).signum() > 0)
                .filter(p -> p.getPedido() != null)
                .map(p -> p.getPedido().getId())
                .filter(id -> id != null)
                .distinct()
                .count();
    }

    private long contarPedidosEstornados(
            List<Pagamento> pagamentos) {

        return pagamentos.stream()
                .filter(p ->
                        nz(p.getValor()).signum() < 0)
                .filter(p -> p.getPedido() != null)
                .map(p -> p.getPedido().getId())
                .filter(id -> id != null)
                .distinct()
                .count();
    }

    // =====================================================
    // REGISTRAR MOVIMENTACAO
    // =====================================================

    private MovimentacaoCaixa registrarMovimentacao(
            Long empresaId,
            Long usuarioId,
            String tipo,
            BigDecimal valor,
            String descricao,
            LocalDateTime criadoEm,
            Long turnoCaixaId) {

        MovimentacaoCaixa movimentacao =
                new MovimentacaoCaixa();

        movimentacao.setEmpresaId(empresaId);
        movimentacao.setUsuarioId(usuarioId);
        movimentacao.setTurnoCaixaId(turnoCaixaId);
        movimentacao.setTipo(tipo);
        movimentacao.setValor(valor);
        movimentacao.setDescricao(descricao);
        movimentacao.setCriadoEm(criadoEm);

        return movimentacaoRepository
                .saveAndFlush(movimentacao);
    }

    // =====================================================
    // VALIDACAO DO TURNO
    // =====================================================

    private MovimentacaoCaixa exigirTurnoAberto(
            Long empresaId) {

        MovimentacaoCaixa abertura =
                turnoAberto(empresaId);

        if (abertura == null) {

            throw conflito(
                    "Nenhum turno aberto. "
                    + "Abra o caixa primeiro.");
        }

        return abertura;
    }

    // =====================================================
    // IDENTIFICACAO DO PRODUTO
    // =====================================================

    private String nomeDoProduto(
            Long empresaId,
            Long produtoId) {

        return produtoRepository
                .findByIdAndEmpresaId(
                        produtoId,
                        empresaId)
                .map(Produto::getNome)
                .orElse("Produto " + produtoId);
    }

    // =====================================================
    // SOMA DE MOVIMENTACOES
    // =====================================================

    private BigDecimal soma(
            List<MovimentacaoCaixa> movimentacoes,
            String tipo) {

        return movimentacoes.stream()
                .filter(m -> tipo.equals(m.getTipo()))
                .map(m -> nz(m.getValor()))
                .reduce(ZERO, BigDecimal::add);
    }

    // =====================================================
    // VALIDACAO MONETARIA
    // =====================================================

    private BigDecimal validarValor(
            BigDecimal valor,
            boolean permiteZero) {

        if (valor == null) {

            throw erro("Informe o valor da operacao.");
        }

        if (valor.signum() < 0) {

            throw erro(
                    "O valor nao pode ser negativo.");
        }

        if (!permiteZero && valor.signum() == 0) {

            throw erro(
                    "Informe um valor maior que zero.");
        }

        if (valor.compareTo(VALOR_MAXIMO) > 0) {

            throw erro(
                    "Valor acima do limite permitido.");
        }

        try {

            return valor.setScale(
                    2,
                    RoundingMode.UNNECESSARY);

        } catch (ArithmeticException e) {

            throw erro(
                    "Informe um valor com ate "
                    + "duas casas decimais.");
        }
    }

    // =====================================================
    // UTILITARIOS
    // =====================================================

    private BigDecimal nz(BigDecimal valor) {

        return valor == null ? ZERO : valor;
    }

    private String normalizar(String valor) {

        return valor == null
                ? ""
                : valor.trim()
                        .toUpperCase(Locale.ROOT);
    }

    private String descricaoPadrao(
            String descricao,
            String padrao) {

        return descricao == null || descricao.isBlank()
                ? padrao
                : descricao.trim();
    }

    private ResponseStatusException erro(
            String mensagem) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                mensagem);
    }

    private ResponseStatusException conflito(
            String mensagem) {

        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                mensagem);
    }
}