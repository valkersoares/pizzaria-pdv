package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.PedidoRequest;
import br.com.pizzariapdv.dto.PedidoRequest.*;
import br.com.pizzariapdv.dto.PedidoResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import br.com.pizzariapdv.mapper.PedidoMapper;
import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import br.com.pizzariapdv.security.EmpresaAtual;
import jakarta.persistence.EntityManager;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;

@Service
public class PedidoService {
    private static final Set<String> TIPOS = Set.of(
            "DELIVERY",
            "BALCAO",
            "MESA"
    );

    private static final List<String> STATUS_ATIVOS = List.of(
            "ABERTO",
            "EM_PREPARO",
            "PRONTO",
            "EM_ENTREGA"
    );

    private static final BigDecimal VALOR_MAXIMO =
            new BigDecimal("99999999.99");

    private static final BigDecimal PERCENTUAL_MAXIMO =
            new BigDecimal("100.00");

    private final ClienteRepository clienteRepository;
    private final EntregadorRepository entregadorRepository;
    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final TamanhoRepository tamanhoRepository;
    private final AdicionalRepository adicionalRepository;
    private final MesaRepository mesaRepository;
    private final PagamentoRepository pagamentoRepository;
    private final EmpresaAtual empresaAtual;
    private final EntityManager entityManager;
    private final BloqueioFinanceiroService bloqueioFinanceiroService;
    private final ReservaEstoqueService reservaEstoqueService;

    private final ImpressaoAutomaticaService impressaoAutomaticaService;

    private final AuditoriaCancelamentoService auditoriaCancelamentoService;

    private final PermissaoPerfilService permissoes;

    private final AuditoriaDescontoRepository descontos;

    private void auditarDesconto(Pedido pedido, BigDecimal antes, String origem) {
        BigDecimal depois = pedido.getDescontoTotal();
        if (antes.compareTo(depois) != 0) {
            descontos.registrar(empresaAtual.idObrigatorio(), pedido.getId(),
                    empresaAtual.usuarioId(), antes, depois, origem);
        }
    }

    public PedidoService(
            ImpressaoAutomaticaService impressaoAutomaticaService,
            AuditoriaCancelamentoService auditoriaCancelamentoService,
            PermissaoPerfilService permissoes,
            ClienteRepository clienteRepository,
            EntregadorRepository entregadorRepository,
            PedidoRepository pedidoRepository,
            ProdutoRepository produtoRepository,
            TamanhoRepository tamanhoRepository,
            AdicionalRepository adicionalRepository,
            MesaRepository mesaRepository,
            PagamentoRepository pagamentoRepository,
            EmpresaAtual empresaAtual,
            EntityManager entityManager,
            BloqueioFinanceiroService bloqueioFinanceiroService,
            ReservaEstoqueService reservaEstoqueService, AuditoriaDescontoRepository descontos) {
        this.descontos = descontos;

        this.impressaoAutomaticaService = impressaoAutomaticaService;
        this.auditoriaCancelamentoService = auditoriaCancelamentoService;
        this.permissoes = permissoes;
        this.clienteRepository = clienteRepository;
        this.entregadorRepository = entregadorRepository;
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.tamanhoRepository = tamanhoRepository;
        this.adicionalRepository = adicionalRepository;
        this.mesaRepository = mesaRepository;
        this.pagamentoRepository = pagamentoRepository;
        this.empresaAtual = empresaAtual;
        this.entityManager = entityManager;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
        this.reservaEstoqueService = reservaEstoqueService;
    }

    // =====================================================
    // LISTAGEM DE PEDIDOS
    // =====================================================

    @Transactional(readOnly = true)
    public List<PedidoResponse> listar(
            String status,
            String tipo,
            Long mesaId) {

        Long empresa = empresaAtual.idObrigatorio();

        List<Pedido> pedidos = tipo == null
                ? pedidoRepository.findByEmpresaId(empresa)
                : pedidoRepository.findByEmpresaIdAndTipo(empresa, normalizar(tipo));

        return pedidos.stream()
                .filter(p -> status == null
                        || normalizar(status).equals(p.getStatus()))
                .filter(p -> tipo == null
                        || normalizar(tipo).equals(p.getTipo()))
                .filter(p -> mesaId == null
                        || mesaId.equals(p.getMesaId()))
                .map(PedidoMapper::resposta)
                .toList();
    }

    // =====================================================
    // BUSCAR PEDIDO
    // =====================================================

    // Central de pendencias: consulta por empresa, sem alterar pedidos.
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listarPendencias() {
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findByEmpresaId(empresa).stream()
                .filter(p -> STATUS_ATIVOS.contains(p.getStatus()))
                .sorted(java.util.Comparator.comparing(Pedido::getId).reversed())
                .map(p -> {
                    BigDecimal pago = pagamentoRepository.somarSaldoDoPedido(p.getId(), empresa);
                    boolean possuiRegistros = pagamentoRepository
                            .existsByPedidoIdAndEmpresaId(p.getId(), empresa);
                    Map<String, Object> linha = new java.util.LinkedHashMap<>();
                    linha.put("id", p.getId());
                    linha.put("tipo", p.getTipo());
                    linha.put("status", p.getStatus());
                    linha.put("clienteNome", p.getClienteNome());
                    linha.put("mesaId", p.getMesaId());
                    linha.put("criadoEm", p.getCriadoEm());
                    linha.put("total", p.getTotal());
                    linha.put("valorPago", pago);
                    linha.put("saldoPendente", pago == null ? null : p.getTotal().subtract(pago));
                    linha.put("possuiRegistrosFinanceiros", possuiRegistros);
                    linha.put("cancelamentoDireto", !possuiRegistros && pago != null && pago.signum() == 0);
                    return linha;
                }).toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listarCancelamentos(
            java.time.LocalDate inicio,
            java.time.LocalDate fim) {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getAuthorities().stream().noneMatch(a -> Set.of("ROLE_ADMIN", "ROLE_GERENTE", "ADMIN", "GERENTE").contains(a.getAuthority()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Consulta restrita a gerencia.");
        }
        if (fim.isBefore(inicio) || java.time.temporal.ChronoUnit.DAYS.between(inicio, fim) > 366) {
            throw erro("Informe um periodo valido de ate 367 dias.");
        }
        List<?> registros = entityManager.createNativeQuery("""
                SELECT id, pedido_id, modalidade, operador, motivo, valor_pedido,
                       valor_recebido, valor_estornado, situacao_financeira,
                       reservas_liberadas, cancelado_em
                FROM auditoria_cancelamentos
                WHERE empresa_id = :empresa AND cancelado_em >= :inicio AND cancelado_em < :fim
                ORDER BY cancelado_em DESC, id DESC
                """).setParameter("empresa", empresaAtual.idObrigatorio())
                .setParameter("inicio", inicio.atStartOfDay())
                .setParameter("fim", fim.plusDays(1).atStartOfDay()).getResultList();
        String[] campos = {"id", "pedidoId", "modalidade", "operador", "motivo", "valorPedido",
                "valorRecebido", "valorEstornado", "situacaoFinanceira", "reservasLiberadas", "canceladoEm"};
        return registros.stream().map(registro -> {
            Object[] valores = (Object[]) registro;
            Map<String, Object> linha = new java.util.LinkedHashMap<>();
            for (int i = 0; i < campos.length; i++) linha.put(campos[i], valores[i]);
            return linha;
        }).toList();
    }

    @Transactional(readOnly = true)
    public java.util.Optional<PedidoResponse> buscar(
            Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        return pedidoRepository
                .findByIdAndEmpresaId(id, empresa)
                .map(PedidoMapper::resposta);
    }

    // =====================================================
    // CRIAR PEDIDO
    // =====================================================

    @Transactional
    public PedidoResponse criar(
            PedidoRequest dados) {
        permissoes.exigir(br.com.pizzariapdv.model.OperacaoPermissao.REGISTRAR_PEDIDO);

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        String tipo = normalizar(dados.tipo());

        if (!TIPOS.contains(tipo)) {
            throw erro("Tipo de pedido invalido.");
        }

        if (dados.itens() == null
                || dados.itens().isEmpty()) {

            throw erro("O pedido precisa possuir itens.");
        }

        Pedido pedido = new Pedido();

        pedido.setEmpresaId(empresa);
        pedido.setTipo(tipo);
        pedido.setStatus("ABERTO");

        vincularCliente(pedido, empresa, dados.clienteId(), dados.clienteNome());
        if ("DELIVERY".equals(tipo)) {
            atualizarDadosEntrega(pedido, dados.clienteTelefone(), dados.enderecoEntrega());
        }
        if (dados.entregadorId() != null) {
            throw erro("Vinculacao de entregador ainda indisponivel.");
        }
        pedido.setObservacao(dados.observacao());

        if (validarValor(dados.desconto()).signum() != 0) permissoes.exigir(br.com.pizzariapdv.model.OperacaoPermissao.APLICAR_DESCONTO);
        pedido.setDesconto(
                validarValor(dados.desconto()));

        pedido.setTaxaEntrega(
                validarValor(dados.taxaEntrega()));

        pedido.setCriadoEm(LocalDateTime.now());

        if ("MESA".equals(tipo)) {

            if (dados.mesaId() == null) {
                throw erro("Informe a mesa do pedido.");
            }

            validarMesaDisponivel(dados.mesaId(), empresa);

            pedido.setMesaId(dados.mesaId());

        } else {

            pedido.setMesaId(null);
        }

        List<ItemPedido> itens = new ArrayList<>();

        for (Item dadosItem : dados.itens()) {

            ItemPedido item =
                    prepararItem(dadosItem, empresa);

            itens.add(item);
        }

        pedido.setItens(itens);

        pedido.recalcularTotais();

        validarTotais(pedido);

        Pedido salvo =
                pedidoRepository.saveAndFlush(pedido);

        reservaEstoqueService.sincronizarReservas(empresa, salvo.getId());

        auditarDesconto(salvo, BigDecimal.ZERO, "Criação do pedido");
        ocuparMesa(salvo);

        impressaoAutomaticaService.registrarNovoPedido(salvo);

        return PedidoMapper.resposta(salvo);
    }

    // =====================================================
    // ATUALIZAR PEDIDO
    // =====================================================

    @Transactional
    public PedidoResponse atualizar(
            Long id,
            DadosAtualizacao dados) {
        permissoes.exigir(br.com.pizzariapdv.model.OperacaoPermissao.REGISTRAR_PEDIDO);

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);
        BigDecimal totalAnteriorDescontos = pedido.getDescontoTotal();

        if (dados.desconto() != null) {

            if (validarValor(dados.desconto()).compareTo(pedido.getDesconto()) != 0) permissoes.exigirFinanceiro(br.com.pizzariapdv.model.OperacaoPermissao.APLICAR_DESCONTO, "X-Autorizacao-Gerencial", "GERAL", id, pedido.getDesconto(), validarValor(dados.desconto()));
        pedido.setDesconto(
                    validarValor(dados.desconto()));
        }

        if (dados.taxaEntrega() != null) {

            pedido.setTaxaEntrega(
                    validarValor(dados.taxaEntrega()));
        }

        if (dados.clienteId() != null || dados.clienteNome() != null) {
            vincularCliente(pedido, empresa, dados.clienteId(), dados.clienteNome());
        }

        if (dados.clienteTelefone() != null || dados.enderecoEntrega() != null) {
            if (!"DELIVERY".equals(pedido.getTipo())) {
                throw erro("Dados de entrega exclusivos do delivery.");
            }
            atualizarDadosEntrega(pedido, dados.clienteTelefone(), dados.enderecoEntrega());
        }

        if (dados.observacao() != null) {
            pedido.setObservacao(dados.observacao());
        }

        pedido.recalcularTotais();

        validarTotais(pedido);

        auditarDesconto(pedido, totalAnteriorDescontos, "Desconto geral");
        return PedidoMapper.resposta(
                pedidoRepository.save(pedido));
    }

    // =====================================================
    // ADICIONAR ITEM
    // =====================================================

    @Transactional
    public PedidoResponse adicionarItem(
            Long id,
            Item dados) {
        permissoes.exigir(br.com.pizzariapdv.model.OperacaoPermissao.REGISTRAR_PEDIDO);

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);
        BigDecimal totalAnteriorDescontos = pedido.getDescontoTotal();

        ItemPedido item =
                prepararItem(dados, empresa);

        item.setPedido(pedido);

        pedido.getItens().add(item);

        pedido.recalcularTotais();

        validarTotais(pedido);

        Pedido salvo = pedidoRepository.saveAndFlush(pedido);

        reservaEstoqueService.sincronizarReservas(empresa, salvo.getId());

        auditarDesconto(salvo, totalAnteriorDescontos, "Inclusão do item #" + item.getId());
        impressaoAutomaticaService.registrarNovoItem(
                salvo, item);

        return PedidoMapper.resposta(salvo);
    }

    // =====================================================
    // APLICAR OU ALTERAR DESCONTO INDIVIDUAL
    // =====================================================

    @Transactional
    public PedidoResponse alterarDescontoItem(
            Long id,
            Long itemId,
            DadosDescontoItem dados) {
        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);
        BigDecimal totalAnteriorDescontos = pedido.getDescontoTotal();

        ItemPedido item = buscarItem(pedido, itemId);

        if (dados == null) {
            throw erro("Informe os dados do desconto.");
        }

        String tipo = normalizar(dados.tipo());
        permissoes.exigirFinanceiro(br.com.pizzariapdv.model.OperacaoPermissao.APLICAR_DESCONTO, "X-Autorizacao-Gerencial", "ITEM", id, itemId, item.getDescontoValor(), item.getDescontoPercentual(), tipo, dados.valor());

        BigDecimal descontoAnterior =
                item.getDescontoValor();

        BigDecimal percentualAnterior =
                item.getDescontoPercentual();

        BigDecimal totalAnterior =
                item.getTotal();

        switch (tipo) {

            case "VALOR" -> {

                if (dados.valor() == null) {
                    throw erro("Informe o valor do desconto.");
                }

                aplicarDescontoItem(
                        item,
                        dados.valor(),
                        BigDecimal.ZERO);
            }

            case "PERCENTUAL" -> {

                if (dados.valor() == null) {
                    throw erro("Informe o percentual.");
                }

                aplicarDescontoItem(
                        item,
                        BigDecimal.ZERO,
                        dados.valor());
            }

            case "REMOVER" -> {

                if (dados.valor() != null
                        && dados.valor().signum() != 0) {

                    throw erro(
                            "A remocao nao deve possuir valor.");
                }

                aplicarDescontoItem(
                        item,
                        BigDecimal.ZERO,
                        BigDecimal.ZERO);
            }

            default -> throw erro(
                    "Tipo de desconto invalido.");
        }

        pedido.recalcularTotais();

        validarTotais(pedido);

        boolean alterado =
                descontoAnterior.compareTo(
                        item.getDescontoValor()) != 0

                || percentualAnterior.compareTo(
                        item.getDescontoPercentual()) != 0

                || totalAnterior.compareTo(
                        item.getTotal()) != 0;

        auditarDesconto(pedido, totalAnteriorDescontos, "Alteração do item #" + itemId);
        if (alterado) {

            registrarHistorico(
                    pedido,
                    "DESCONTO INDIVIDUAL ALTERADO"
                    + " | Item: " + item.getId()
                    + " | Produto: " + item.getProdutoId()
                    + " | Tipo: " + tipo
                    + " | Desconto anterior: "
                    + descontoAnterior
                    + " | Desconto atual: "
                    + item.getDescontoValor()
                    + " | Percentual anterior: "
                    + percentualAnterior
                    + " | Percentual atual: "
                    + item.getDescontoPercentual()
                    + " | Total anterior: "
                    + totalAnterior
                    + " | Total atual: "
                    + item.getTotal());
        }

        return PedidoMapper.resposta(
                pedidoRepository.saveAndFlush(pedido));
    }

    // =====================================================
    // CANCELAR ITEM
    // =====================================================

    @Transactional
    public PedidoResponse cancelarItem(
            Long id,
            Long itemId,
            String motivo) {
        permissoes.exigir(br.com.pizzariapdv.model.OperacaoPermissao.CANCELAR_PEDIDO);

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);
        BigDecimal totalAnteriorDescontos = pedido.getDescontoTotal();

        ItemPedido item = buscarItem(pedido, itemId);

        String motivoFinal =
                motivo == null || motivo.isBlank()
                        ? "Nao informado"
                        : motivo.trim();

        registrarHistorico(
                pedido,
                "ITEM CANCELADO"
                + " | Item: " + item.getId()
                + " | Produto: " + item.getProdutoId()
                + " | Quantidade: " + item.getQuantidade()
                + " | Valor bruto: " + item.getValorBruto()
                + " | Desconto: " + item.getDescontoValor()
                + " | Valor: " + item.getTotal()
                + " | Motivo: " + motivoFinal);

        impressaoAutomaticaService.registrarCancelamentoItem(pedido, item, motivoFinal);

        pedido.getItens().remove(item);

        pedido.recalcularTotais();

        BigDecimal limiteDesconto =
                pedido.getSubtotal()
                        .add(pedido.getTaxaEntrega());

        if (pedido.getDesconto()
                .compareTo(limiteDesconto) > 0) {

            pedido.setDesconto(limiteDesconto);

            pedido.recalcularTotais();
        }

        validarTotais(pedido);

        Pedido salvo = pedidoRepository.saveAndFlush(pedido);

        auditarDesconto(salvo, totalAnteriorDescontos, "Cancelamento do item #" + itemId);
        reservaEstoqueService.sincronizarReservas(empresa, salvo.getId());

        return PedidoMapper.resposta(salvo);
    }

    // =====================================================
    // TRANSFERIR MESA
    // =====================================================

    @Transactional
    public PedidoResponse transferirMesa(
            Long id,
            Map<String, Long> corpo) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Long novaMesaId = corpo.get("mesaId");

        if (novaMesaId == null) {
            throw erro("Informe o mesaId.");
        }

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);

        Long mesaAnterior = pedido.getMesaId();

        if (novaMesaId.equals(mesaAnterior)) {
            return PedidoMapper.resposta(pedido);
        }

        validarMesaDisponivel(novaMesaId, empresa);

        pedido.setMesaId(novaMesaId);

        pedido.setTipo("MESA");

        registrarHistorico(
                pedido,
                "TRANSFERENCIA DE MESA"
                + " | Origem: " + mesaAnterior
                + " | Destino: " + novaMesaId);

        Pedido salvo =
                pedidoRepository.saveAndFlush(pedido);

        ocuparMesa(salvo);

        liberarMesaSeDisponivel(
                mesaAnterior,
                empresa);

        String origem = mesaAnterior == null
                ? "SEM MESA"
                : String.valueOf(buscarMesa(mesaAnterior, empresa).getNumero());
        String destino = String.valueOf(buscarMesa(novaMesaId, empresa).getNumero());
        String avisoTransferencia = "COZINHA - TRANSFERENCIA DE MESA\n"
                + "================================\n"
                + "PEDIDO N. " + salvo.getId() + "\n"
                + "ORIGEM: " + origem + "\n"
                + "DESTINO: " + destino + "\n"
                + "DATA: " + LocalDateTime.now() + "\n"
                + "ATUALIZAR DESTINO DO PEDIDO\n"
                + "NAO DUPLICAR O PREPARO\n";

        impressaoAutomaticaService.registrarDocumento(
                salvo, "TRANSFERENCIA_MESA", "COZINHA",
                "PEDIDO:" + salvo.getId() + ":TRANSFERENCIA:" + UUID.randomUUID(),
                avisoTransferencia, 1);

        return PedidoMapper.resposta(salvo);
    }

    // =====================================================
    // ALTERAR STATUS OPERACIONAL
    // =====================================================

    @Transactional
    public PedidoResponse mudarStatus(
            Long id,
            Map<String, String> corpo,
            UUID autorizacao) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        String novoStatus =
                normalizar(corpo.get("status"));

        Pedido pedido = buscarParaAlteracao(id, empresa);

        if ("FINALIZADO".equals(novoStatus)) {

            throw conflito(
                    "A finalizacao deve ser realizada "
                    + "pelo modulo de pagamentos.");
        }

        if ("CANCELADO".equals(novoStatus)) {

            return cancelarPedido(pedido, corpo.get("motivo"), autorizacao);
        }

        if (!STATUS_ATIVOS.contains(novoStatus)) {

            throw erro("Status operacional invalido.");
        }

        validarPedidoEditavel(pedido);

        if ("EM_ENTREGA".equals(novoStatus)
                && !"DELIVERY".equals(pedido.getTipo())) {

            throw erro(
                    "Somente pedidos delivery "
                    + "podem entrar em entrega.");
        }

        pedido.setStatus(novoStatus);

        return PedidoMapper.resposta(
                pedidoRepository.save(pedido));
    }

    // =====================================================
    // DESPACHAR E CONFIRMAR A ENTREGA
    // =====================================================

    @Transactional
    public PedidoResponse despachar(
            Long id,
            DadosDespacho dados) {
        Long empresa = empresaAtual.idObrigatorio();
        bloqueioFinanceiroService.bloquear(empresa);
        Pedido pedido = buscarParaAlteracao(id, empresa);

        if (!"DELIVERY".equals(pedido.getTipo()) || !"FINALIZADO".equals(pedido.getStatus())
                || pedido.getAguardandoEnvioDesde() == null || pedido.getEntregueEm() != null) {
            throw conflito("Somente pedidos delivery quitados e em acompanhamento podem ser despachados.");
        }

        validarQuitacaoParaEntrega(pedido, empresa);
        if (pedido.getDespachadoEm() != null) {
            if (java.util.Objects.equals(pedido.getEntregadorId(), dados.entregadorId())) {
                return PedidoMapper.resposta(pedido);
            }
            throw conflito("O pedido ja foi despachado.");
        }

        if (dados.entregadorId() != null) {
            entregadorRepository.buscarParaAtualizacao(dados.entregadorId(), empresa)
                    .filter(entregador -> Boolean.TRUE.equals(entregador.getAtivo()))
                    .orElseThrow(() -> erro("Selecione um entregador ativo da empresa."));
        }
        pedido.setEntregadorId(dados.entregadorId());
        pedido.setDespachadoEm(LocalDateTime.now());
        Pedido salvo = pedidoRepository.saveAndFlush(pedido);
        impressaoAutomaticaService.registrarDespacho(salvo);
        return PedidoMapper.resposta(salvo);
    }

    @Transactional
    public Map<String, Object> confirmarEntrega(
            Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        boolean balcao = "BALCAO".equals(pedido.getTipo());
        boolean deliveryDespachado = "DELIVERY".equals(pedido.getTipo())
                && pedido.getDespachadoEm() != null;
        if (!"FINALIZADO".equals(pedido.getStatus()) || (!balcao && !deliveryDespachado)) {
            throw conflito("Confirme somente pedidos pagos de balcao ou deliveries ja despachados.");
        }

        validarQuitacaoParaEntrega(pedido, empresa);

        if (pedido.getEntregueEm() == null) {

            pedido.setEntregueEm(LocalDateTime.now());

            pedidoRepository.save(pedido);
        }

        return Map.of(
                "pedidoId", pedido.getId(),
                "status", pedido.getStatus(),
                "entregueEm", pedido.getEntregueEm()
        );
    }

    // =====================================================
    // CANCELAR PEDIDO
    // =====================================================

    private void validarQuitacaoParaEntrega(Pedido pedido, Long empresa) {
        BigDecimal saldo = pagamentoRepository.somarSaldoDoPedido(pedido.getId(), empresa);
        if (saldo == null || saldo.signum() <= 0 || saldo.compareTo(pedido.getTotal()) != 0) {
            throw conflito("O pedido nao possui quitacao valida.");
        }
    }

    @Transactional
    public PedidoResponse cancelar(
            Long id,
            String motivo,
            UUID autorizacao) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        return cancelarPedido(pedido, motivo, autorizacao);
    }

    private PedidoResponse cancelarPedido(
            Pedido pedido, String motivo, UUID autorizacao) {

        if ("CANCELADO".equals(pedido.getStatus())) {
            permissoes.exigir(OperacaoPermissao.CANCELAR_PEDIDO);
            return PedidoMapper.resposta(pedido);
        }

        if ("FINALIZADO".equals(pedido.getStatus())
                || pagamentoRepository.existsByPedidoIdAndEmpresaId(
                        pedido.getId(), pedido.getEmpresaId())) {

            throw conflito(
                    "Pedidos com registros financeiros "
                    + "devem ser cancelados por estorno.");
        }

        validarPedidoEditavel(pedido);

        String motivoFinal = auditoriaCancelamentoService.validarMotivo(motivo);
        permissoes.exigirCancelamento(autorizacao, pedido.getId(), motivoFinal);
        pedido.setStatus("CANCELADO");

        registrarHistorico(
                pedido,
                "PEDIDO CANCELADO | Motivo: " + motivoFinal);

        Pedido salvo =
                pedidoRepository.saveAndFlush(pedido);

        reservaEstoqueService.liberarReservas(
                salvo.getEmpresaId(), salvo.getId());

        liberarMesaSeDisponivel(
                salvo.getMesaId(),
                salvo.getEmpresaId());

        auditoriaCancelamentoService.registrar(salvo, motivoFinal, BigDecimal.ZERO, BigDecimal.ZERO, "SEM_PAGAMENTO", LocalDateTime.now());

        String avisoCancelamento = "COZINHA - PEDIDO CANCELADO\n"
                + "================================\n"
                + "PEDIDO N. " + salvo.getId() + "\n"
                + "TIPO: " + salvo.getTipo() + "\n"
                + (salvo.getMesaId() == null ? "" : "MESA: "
                    + buscarMesa(salvo.getMesaId(), salvo.getEmpresaId()).getNumero() + "\n")
                + "DATA: " + LocalDateTime.now() + "\n"
                + "MOTIVO: " + motivoFinal + "\n"
                + "INTERROMPER O PREPARO DESTE PEDIDO\n"
                + "CANCELAMENTO TOTAL\n";

        impressaoAutomaticaService.registrarDocumento(
                salvo, "CANCELAMENTO_PEDIDO", "COZINHA",
                "PEDIDO:" + salvo.getId() + ":CANCELAMENTO",
                avisoCancelamento, 1);

        return PedidoMapper.resposta(salvo);
    }

    // =====================================================
    // PREPARAR ITEM COM DADOS CONFIAVEIS
    // =====================================================

    // Identificacao do cliente: ID validado na empresa autenticada.
    // Nome sem ID identifica atendimento avulso; nome vazio remove o vinculo.
    private void vincularCliente(Pedido pedido, Long empresa,
                                 Long clienteId, String nomeAvulso) {
        String nome;
        if (clienteId != null) {
            Cliente cliente = clienteRepository.findByIdAndEmpresaId(clienteId, empresa)
                    .orElseThrow(() -> erro("Cliente nao encontrado."));
            nome = cliente.getNome();
            if (nome == null || nome.isBlank()) {
                throw erro("Cadastro do cliente sem nome valido.");
            }
        } else {
            nome = nomeAvulso;
        }
        nome = nome == null ? null : nome.trim();
        if (nome != null && nome.length() > 120) {
            throw erro("Nome do cliente deve possuir no maximo 120 caracteres.");
        }
        pedido.setClienteId(clienteId);
        pedido.setClienteNome(nome == null || nome.isEmpty() ? null : nome);
    }

    private void atualizarDadosEntrega(Pedido pedido, String telefone, String endereco) {
        if (telefone != null) {
            String valor = telefone.trim();
            if (valor.length() > 30) {
                throw erro("Telefone deve possuir no maximo 30 caracteres.");
            }
            pedido.setClienteTelefone(valor.isEmpty() ? null : valor);
        }
        if (endereco != null) {
            String valor = endereco.trim();
            if (valor.length() > 500) {
                throw erro("Endereco deve possuir no maximo 500 caracteres.");
            }
            pedido.setEnderecoEntrega(valor.isEmpty() ? null : valor);
        }
    }

    private ItemPedido prepararItem(
            Item dados,
            Long empresa) {

        if (dados == null || dados.produtoId() == null) {

            throw erro("Informe o produto do item.");
        }

        Produto produto = produtoRepository
                .findByIdAndEmpresaId(
                        dados.produtoId(),
                        empresa)
                .orElseThrow(() ->
                        erro("Produto nao encontrado."));

        if (!Boolean.TRUE.equals(produto.getAtivo())) {

            throw erro(
                    "Produto inativo: " + produto.getNome());
        }

        int quantidade = dados.quantidade() == null
                ? 1
                : dados.quantidade();

        if (quantidade <= 0) {

            throw erro("Quantidade do item invalida.");
        }

        ItemPedido item = new ItemPedido();

        item.setProdutoId(produto.getId());
        item.setQuantidade(quantidade);
        item.setObservacao(dados.observacao());

        BigDecimal precoBase =
                validarValor(produto.getPreco());

        BigDecimal multiplicador = BigDecimal.ONE;

        // =================================================
        // TAMANHO
        // =================================================

        if (dados.tamanhoId() != null) {

            Tamanho tamanho = tamanhoRepository
                    .findById(dados.tamanhoId())
                    .filter(t ->
                            empresa.equals(t.getEmpresaId()))
                    .orElseThrow(() ->
                            erro("Tamanho nao encontrado."));

            if (!Boolean.TRUE.equals(tamanho.getAtivo())) {

                throw erro("Tamanho inativo.");
            }

            if (tamanho.getMultiplicador() == null
                    || tamanho.getMultiplicador().signum() <= 0) {

                throw erro(
                        "Multiplicador de tamanho invalido.");
            }

            multiplicador = tamanho.getMultiplicador();

            item.setTamanhoId(tamanho.getId());
        }

        // =================================================
        // SABORES
        // =================================================

        List<ItemSabor> sabores = new ArrayList<>();

        if (dados.sabores() != null) {

            for (SaborEntrada entrada : dados.sabores()) {

                if (entrada == null
                        || entrada.saborId() == null) {

                    throw erro("Informe o sabor do item.");
                }

                Sabor sabor = entityManager.find(
                        Sabor.class,
                        entrada.saborId());

                if (sabor == null
                        || !empresa.equals(sabor.getEmpresaId())
                        || !Boolean.TRUE.equals(sabor.getAtivo())) {

                    throw erro(
                            "Sabor inexistente ou inativo.");
                }

                BigDecimal fracao =
                        entrada.fracao() == null
                                ? BigDecimal.ONE
                                : entrada.fracao();

                if (fracao.signum() <= 0
                        || fracao.compareTo(BigDecimal.ONE) > 0) {

                    throw erro("Fracao de sabor invalida.");
                }

                ItemSabor itemSabor = new ItemSabor();

                itemSabor.setSaborId(sabor.getId());

                itemSabor.setFracao(
                        fracao.setScale(
                                2,
                                RoundingMode.HALF_UP));

                if (itemSabor.getFracao().signum() <= 0) {

                    throw erro("Fracao de sabor invalida.");
                }

                sabores.add(itemSabor);
            }
        }

        item.setSabores(sabores);

        // =================================================
        // ADICIONAIS
        // =================================================

        List<ItemAdicional> adicionais =
                new ArrayList<>();

        BigDecimal totalAdicionais = BigDecimal.ZERO;

        if (dados.adicionais() != null) {

            for (AdicionalEntrada entrada
                    : dados.adicionais()) {

                if (entrada == null
                        || entrada.adicionalId() == null) {

                    throw erro("Informe o adicional.");
                }

                Adicional adicional = adicionalRepository
                        .findById(entrada.adicionalId())
                        .filter(a ->
                                empresa.equals(a.getEmpresaId()))
                        .orElseThrow(() ->
                                erro("Adicional nao encontrado."));

                if (!Boolean.TRUE.equals(adicional.getAtivo())) {

                    throw erro("Adicional inativo.");
                }

                int qtd = entrada.quantidade() == null
                        ? 1
                        : entrada.quantidade();

                if (qtd <= 0) {

                    throw erro(
                            "Quantidade de adicional invalida.");
                }

                BigDecimal preco =
                        validarValor(adicional.getPreco());

                ItemAdicional itemAdicional =
                        new ItemAdicional();

                itemAdicional.setAdicionalId(
                        adicional.getId());

                itemAdicional.setQuantidade(qtd);

                itemAdicional.setPreco(preco);

                adicionais.add(itemAdicional);

                totalAdicionais = totalAdicionais.add(
                        preco.multiply(BigDecimal.valueOf(qtd)));
            }
        }

        item.setAdicionais(adicionais);

        // =================================================
        // CALCULO DO PRECO UNITARIO
        // =================================================

        BigDecimal unitario = precoBase
                .multiply(multiplicador)
                .add(totalAdicionais)
                .setScale(2, RoundingMode.HALF_UP);

        item.setPrecoUnitario(
                validarValor(unitario));

        // =================================================
        // CALCULO DO VALOR BRUTO
        // =================================================

        BigDecimal valorBruto = unitario
                .multiply(BigDecimal.valueOf(quantidade))
                .setScale(2, RoundingMode.HALF_UP);

        item.setTotal(
                validarValor(valorBruto));

        // =================================================
        // DESCONTO INDIVIDUAL
        // =================================================

        if (validarValor(dados.descontoValor()).signum() != 0 || validarPercentual(dados.descontoPercentual()).signum() != 0) permissoes.exigir(br.com.pizzariapdv.model.OperacaoPermissao.APLICAR_DESCONTO);
        aplicarDescontoItem(
                item,
                dados.descontoValor(),
                dados.descontoPercentual());

        return item;
    }

    // =====================================================
    // APLICAR DESCONTO COM VALIDACAO
    // =====================================================

    private void aplicarDescontoItem(
            ItemPedido item,
            BigDecimal descontoValor,
            BigDecimal descontoPercentual) {

        BigDecimal valor =
                validarValor(descontoValor);

        BigDecimal percentual =
                validarPercentual(descontoPercentual);

        BigDecimal bruto =
                validarValor(item.getValorBruto());

        if (valor.signum() > 0
                && percentual.signum() > 0) {

            throw erro(
                    "Informe somente um tipo de desconto: "
                    + "valor ou percentual.");
        }

        if (valor.compareTo(bruto) > 0) {

            throw erro(
                    "O desconto nao pode superar "
                    + "o valor bruto do item.");
        }

        try {

            if (percentual.signum() > 0) {

                item.aplicarDescontoPercentual(percentual);

            } else if (valor.signum() > 0) {

                item.aplicarDescontoValor(valor);

            } else {

                item.removerDesconto();
            }

        } catch (IllegalArgumentException e) {

            throw erro(e.getMessage());
        }

        validarValor(item.getDescontoValor());

        validarValor(item.getTotal());

        validarPercentual(
                item.getDescontoPercentual());
    }

    // =====================================================
    // VALIDAR PERCENTUAL
    // =====================================================

    private BigDecimal validarPercentual(
            BigDecimal percentual) {

        if (percentual == null) {

            return BigDecimal.ZERO.setScale(2);
        }

        if (percentual.signum() < 0
                || percentual.compareTo(PERCENTUAL_MAXIMO) > 0) {

            throw erro(
                    "O percentual deve estar entre 0 e 100.");
        }

        try {

            return percentual.setScale(
                    2,
                    RoundingMode.UNNECESSARY);

        } catch (ArithmeticException e) {

            throw erro(
                    "Percentual deve possuir "
                    + "no maximo duas casas decimais.");
        }
    }

    // =====================================================
    // BUSCAR ITEM DO PEDIDO
    // =====================================================

    private ItemPedido buscarItem(
            Pedido pedido,
            Long itemId) {

        return pedido.getItens()
                .stream()
                .filter(i -> itemId.equals(i.getId()))
                .findFirst()
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Item nao encontrado."));
    }

    // =====================================================
    // BLOQUEIO TRANSACIONAL DO PEDIDO
    // =====================================================

    private Pedido buscarParaAlteracao(
            Long id,
            Long empresa) {

        return pedidoRepository
                .buscarParaAtualizacao(id, empresa)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Pedido nao encontrado."));
    }

    // =====================================================
    // PROTECAO DE PEDIDOS ENCERRADOS
    // =====================================================

    private void validarPedidoEditavel(Pedido pedido) {

        if (!STATUS_ATIVOS.contains(pedido.getStatus())) {

            throw conflito(
                    "Este pedido ja foi encerrado.");
        }

        validarSaldoRecebido(pedido, false);

    }

    // =====================================================
    // CONTROLE DE MESAS
    // =====================================================

    private void validarMesaDisponivel(Long mesaId, Long empresa) {
        Mesa mesa = buscarMesa(mesaId, empresa);
        if (!"LIVRE".equals(mesa.getStatus())
                || pedidoRepository.existsByEmpresaIdAndMesaIdAndStatusIn(
                        empresa, mesaId, STATUS_ATIVOS)) {
            throw conflito("Mesa indisponivel ou com comanda ativa.");
        }
    }

    private Mesa buscarMesa(
            Long mesaId,
            Long empresa) {

        return mesaRepository.findById(mesaId)
                .filter(m ->
                        empresa.equals(m.getEmpresaId()))
                .orElseThrow(() ->
                        erro("Mesa nao encontrada."));
    }

    private void ocuparMesa(Pedido pedido) {

        if (pedido.getMesaId() == null) {

            return;
        }

        Mesa mesa = buscarMesa(
                pedido.getMesaId(),
                pedido.getEmpresaId());

        mesa.setStatus("OCUPADA");

        mesaRepository.save(mesa);
    }

    private void liberarMesaSeDisponivel(
            Long mesaId,
            Long empresa) {

        if (mesaId == null) {

            return;
        }

        boolean possuiPedidosAtivos =
                pedidoRepository
                        .existsByEmpresaIdAndMesaIdAndStatusIn(
                                empresa,
                                mesaId,
                                STATUS_ATIVOS);

        if (possuiPedidosAtivos) {

            return;
        }

        mesaRepository.findById(mesaId)
                .filter(m ->
                        empresa.equals(m.getEmpresaId()))
                .ifPresent(mesa -> {

                    mesa.setStatus("LIVRE");

                    mesaRepository.save(mesa);
                });
    }

    // =====================================================
    // VALIDACAO FINANCEIRA
    // =====================================================

    private void validarSaldoRecebido(Pedido pedido, boolean aposEdicao) {
        if (pedido.getId() == null) {
            return;
        }
        BigDecimal saldo = pagamentoRepository.somarSaldoDoPedido(
                pedido.getId(), pedido.getEmpresaId());
        if (saldo == null || saldo.signum() < 0
                || saldo.compareTo(pedido.getTotal()) > 0) {
            throw conflito("Total inferior ao valor recebido ou saldo financeiro inconsistente.");
        }
        // A quitacao exige o fluxo financeiro que tambem baixa o estoque.
        if (aposEdicao && saldo.signum() > 0
                && saldo.compareTo(pedido.getTotal()) == 0) {
            throw conflito("A alteracao deixaria o pedido quitado sem finalizacao. "
                    + "Estorne o valor necessario antes de alterar o total.");
        }
    }

    private void validarTotais(Pedido pedido) {

        validarValor(pedido.getSubtotal());

        validarValor(pedido.getTaxaEntrega());

        validarValor(pedido.getDesconto());

        validarValor(pedido.getTotal());
        validarSaldoRecebido(pedido, true);

        BigDecimal limite =
                pedido.getSubtotal()
                        .add(pedido.getTaxaEntrega());

        if (pedido.getDesconto().compareTo(limite) > 0) {

            throw erro(
                    "O desconto geral nao pode superar "
                    + "o valor restante do pedido.");
        }
    }

    private BigDecimal validarValor(BigDecimal valor) {

        if (valor == null) {

            return BigDecimal.ZERO.setScale(2);
        }

        if (valor.signum() < 0) {

            throw erro(
                    "Valores monetarios nao podem ser negativos.");
        }

        if (valor.compareTo(VALOR_MAXIMO) > 0) {

            throw erro("Valor monetario acima do limite.");
        }

        try {

            return valor.setScale(
                    2,
                    RoundingMode.UNNECESSARY);

        } catch (ArithmeticException e) {

            throw erro(
                    "Valor monetario com precisao invalida.");
        }
    }

    // =====================================================
    // HISTORICO OPERACIONAL
    // =====================================================

    private void registrarHistorico(
            Pedido pedido,
            String mensagem) {

        String observacao =
                pedido.getObservacao() == null
                        ? ""
                        : pedido.getObservacao();

        String registro =
                "[" + LocalDateTime.now()
                + " | " + mensagem + "]";

        pedido.setObservacao(
                observacao.isBlank()
                        ? registro
                        : observacao + "\n" + registro);
    }

    // UTILITARIOS
    // =====================================================

    private String normalizar(String valor) {

        return valor == null
                ? ""
                : valor.trim().toUpperCase(Locale.ROOT);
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
