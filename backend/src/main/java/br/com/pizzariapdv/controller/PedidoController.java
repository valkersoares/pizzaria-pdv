package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.BloqueioFinanceiroService;
import br.com.pizzariapdv.service.ReservaEstoqueService;
import br.com.pizzariapdv.service.ImpressaoAutomaticaService;

import jakarta.persistence.EntityManager;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/pedidos")
public class PedidoController {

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

    @jakarta.annotation.Resource
    private ImpressaoAutomaticaService impressaoAutomaticaService;

    public PedidoController(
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
            ReservaEstoqueService reservaEstoqueService) {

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

    @GetMapping
    @Transactional(readOnly = true)
    public List<Pedido> listar(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) Long mesaId) {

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
                .toList();
    }

    // =====================================================
    // BUSCAR PEDIDO
    // =====================================================

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Pedido> buscar(
            @PathVariable Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        return pedidoRepository
                .findByIdAndEmpresaId(id, empresa)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // =====================================================
    // CRIAR PEDIDO
    // =====================================================

    @PostMapping
    @Transactional
    public ResponseEntity<?> criar(
            @RequestBody Pedido dados) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        String tipo = normalizar(dados.getTipo());

        if (!TIPOS.contains(tipo)) {
            throw erro("Tipo de pedido invalido.");
        }

        if (dados.getItens() == null
                || dados.getItens().isEmpty()) {

            throw erro("O pedido precisa possuir itens.");
        }

        Pedido pedido = new Pedido();

        pedido.setEmpresaId(empresa);
        pedido.setTipo(tipo);
        pedido.setStatus("ABERTO");

        vincularCliente(pedido, empresa, dados.getClienteId(), dados.getClienteNome());
        if ("DELIVERY".equals(tipo)) {
            atualizarDadosEntrega(pedido, dados.getClienteTelefone(), dados.getEnderecoEntrega());
        }
        if (dados.getEntregadorId() != null) {
            throw erro("Vinculacao de entregador ainda indisponivel.");
        }
        pedido.setObservacao(dados.getObservacao());

        pedido.setDesconto(
                validarValor(dados.getDesconto()));

        pedido.setTaxaEntrega(
                validarValor(dados.getTaxaEntrega()));

        pedido.setCriadoEm(LocalDateTime.now());

        if ("MESA".equals(tipo)) {

            if (dados.getMesaId() == null) {
                throw erro("Informe a mesa do pedido.");
            }

            validarMesaDisponivel(dados.getMesaId(), empresa);

            pedido.setMesaId(dados.getMesaId());

        } else {

            pedido.setMesaId(null);
        }

        List<ItemPedido> itens = new ArrayList<>();

        for (ItemPedido dadosItem : dados.getItens()) {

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

        ocuparMesa(salvo);

        impressaoAutomaticaService.registrarNovoPedido(salvo);

        return ResponseEntity.ok(salvo);
    }

    // =====================================================
    // ATUALIZAR PEDIDO
    // =====================================================

    public record DadosAtualizacao(
            BigDecimal desconto,
            BigDecimal taxaEntrega,
            String clienteNome,
            Long clienteId,
            String observacao,
            String clienteTelefone,
            String enderecoEntrega) {
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> atualizar(
            @PathVariable Long id,
            @RequestBody DadosAtualizacao dados) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);

        if (dados.desconto() != null) {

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

        return ResponseEntity.ok(
                pedidoRepository.save(pedido));
    }

    // =====================================================
    // ADICIONAR ITEM
    // =====================================================

    @PostMapping("/{id}/itens")
    @Transactional
    public ResponseEntity<?> adicionarItem(
            @PathVariable Long id,
            @RequestBody ItemPedido dados) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);

        ItemPedido item =
                prepararItem(dados, empresa);

        item.setPedido(pedido);

        pedido.getItens().add(item);

        pedido.recalcularTotais();

        validarTotais(pedido);

        Pedido salvo = pedidoRepository.saveAndFlush(pedido);

        reservaEstoqueService.sincronizarReservas(empresa, salvo.getId());

        impressaoAutomaticaService.registrarNovoItem(
                salvo, item, montarComandaNovoItem(salvo, item));

        return ResponseEntity.ok(salvo);
    }

    // =====================================================
    // DADOS DO DESCONTO INDIVIDUAL
    // =====================================================

    public record DadosDescontoItem(
            String tipo,
            BigDecimal valor) {
    }

    // =====================================================
    // APLICAR OU ALTERAR DESCONTO INDIVIDUAL
    // =====================================================

    @PatchMapping("/{id}/itens/{itemId}/desconto")
    @Transactional
    public ResponseEntity<?> alterarDescontoItem(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestBody DadosDescontoItem dados) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);

        ItemPedido item = buscarItem(pedido, itemId);

        if (dados == null) {
            throw erro("Informe os dados do desconto.");
        }

        String tipo = normalizar(dados.tipo());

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

        return ResponseEntity.ok(
                pedidoRepository.saveAndFlush(pedido));
    }

    // =====================================================
    // CANCELAR ITEM
    // =====================================================

    @DeleteMapping("/{id}/itens/{itemId}")
    @Transactional
    public ResponseEntity<?> cancelarItem(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestParam(required = false) String motivo) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        validarPedidoEditavel(pedido);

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

        String comandaCancelamento =
                "COZINHA - CANCELAMENTO DE ITEM\n"
                + "================================\n"
                + "NAO PREPARAR ESTE ITEM\n"
                + "MOTIVO: " + motivoFinal + "\n\n"
                + montarComandaNovoItem(pedido, item)
                        .replace("COZINHA - NOVO ITEM\n", "")
                        .replace("PREPARAR SOMENTE ESTE LANCAMENTO\n", "");

        impressaoAutomaticaService.registrarDocumento(
                pedido, "CANCELAMENTO_ITEM", "COZINHA",
                "PEDIDO:" + pedido.getId() + ":ITEM:" + item.getId() + ":CANCELAMENTO",
                comandaCancelamento, 1);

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

        reservaEstoqueService.sincronizarReservas(empresa, salvo.getId());

        return ResponseEntity.ok(salvo);
    }

    // =====================================================
    // TRANSFERIR MESA
    // =====================================================

    @PatchMapping("/{id}/mesa")
    @Transactional
    public ResponseEntity<?> transferirMesa(
            @PathVariable Long id,
            @RequestBody Map<String, Long> corpo) {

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
            return ResponseEntity.ok(pedido);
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

        return ResponseEntity.ok(salvo);
    }

    // =====================================================
    // ALTERAR STATUS OPERACIONAL
    // =====================================================

    @PatchMapping("/{id}/status")
    @Transactional
    public ResponseEntity<?> mudarStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> corpo) {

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

            return cancelarPedido(pedido);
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

        return ResponseEntity.ok(
                pedidoRepository.save(pedido));
    }

    // =====================================================
    // DESPACHAR E CONFIRMAR A ENTREGA
    // =====================================================

    public record DadosDespacho(Long entregadorId) {}

    @PatchMapping("/{id}/despacho")
    @Transactional
    public ResponseEntity<?> despachar(
            @PathVariable Long id,
            @RequestBody DadosDespacho dados) {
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
                return ResponseEntity.ok(pedido);
            }
            throw conflito("O pedido ja foi despachado.");
        }

        if (dados.entregadorId() != null) {
            entregadorRepository.findByIdAndEmpresaId(dados.entregadorId(), empresa)
                    .filter(entregador -> Boolean.TRUE.equals(entregador.getAtivo()))
                    .orElseThrow(() -> erro("Selecione um entregador ativo da empresa."));
        }
        pedido.setEntregadorId(dados.entregadorId());
        pedido.setDespachadoEm(LocalDateTime.now());
        Pedido salvo = pedidoRepository.saveAndFlush(pedido);
        impressaoAutomaticaService.registrarDespacho(salvo);
        return ResponseEntity.ok(salvo);
    }

    @PatchMapping("/{id}/entrega")
    @Transactional
    public ResponseEntity<?> confirmarEntrega(
            @PathVariable Long id) {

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

        return ResponseEntity.ok(Map.of(
                "pedidoId", pedido.getId(),
                "status", pedido.getStatus(),
                "entregueEm", pedido.getEntregueEm()
        ));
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

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> cancelar(
            @PathVariable Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Pedido pedido = buscarParaAlteracao(id, empresa);

        return cancelarPedido(pedido);
    }

    private ResponseEntity<?> cancelarPedido(
            Pedido pedido) {

        if ("CANCELADO".equals(pedido.getStatus())) {

            return ResponseEntity.ok(pedido);
        }

        if ("FINALIZADO".equals(pedido.getStatus())
                || pagamentoRepository.existsByPedidoIdAndEmpresaId(
                        pedido.getId(), pedido.getEmpresaId())) {

            throw conflito(
                    "Pedidos com registros financeiros "
                    + "devem ser cancelados por estorno.");
        }

        validarPedidoEditavel(pedido);

        pedido.setStatus("CANCELADO");

        registrarHistorico(
                pedido,
                "PEDIDO CANCELADO");

        Pedido salvo =
                pedidoRepository.saveAndFlush(pedido);

        reservaEstoqueService.liberarReservas(
                salvo.getEmpresaId(), salvo.getId());

        liberarMesaSeDisponivel(
                salvo.getMesaId(),
                salvo.getEmpresaId());

        String avisoCancelamento = "COZINHA - PEDIDO CANCELADO\n"
                + "================================\n"
                + "PEDIDO N. " + salvo.getId() + "\n"
                + "TIPO: " + salvo.getTipo() + "\n"
                + (salvo.getMesaId() == null ? "" : "MESA: "
                    + buscarMesa(salvo.getMesaId(), salvo.getEmpresaId()).getNumero() + "\n")
                + "DATA: " + LocalDateTime.now() + "\n"
                + "INTERROMPER O PREPARO DESTE PEDIDO\n"
                + "CANCELAMENTO TOTAL\n";

        impressaoAutomaticaService.registrarDocumento(
                salvo, "CANCELAMENTO_PEDIDO", "COZINHA",
                "PEDIDO:" + salvo.getId() + ":CANCELAMENTO",
                avisoCancelamento, 1);

        return ResponseEntity.ok(salvo);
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
            ItemPedido dados,
            Long empresa) {

        if (dados == null || dados.getProdutoId() == null) {

            throw erro("Informe o produto do item.");
        }

        Produto produto = produtoRepository
                .findByIdAndEmpresaId(
                        dados.getProdutoId(),
                        empresa)
                .orElseThrow(() ->
                        erro("Produto nao encontrado."));

        if (!Boolean.TRUE.equals(produto.getAtivo())) {

            throw erro(
                    "Produto inativo: " + produto.getNome());
        }

        int quantidade = dados.getQuantidade() == null
                ? 1
                : dados.getQuantidade();

        if (quantidade <= 0) {

            throw erro("Quantidade do item invalida.");
        }

        ItemPedido item = new ItemPedido();

        item.setProdutoId(produto.getId());
        item.setQuantidade(quantidade);
        item.setObservacao(dados.getObservacao());

        BigDecimal precoBase =
                validarValor(produto.getPreco());

        BigDecimal multiplicador = BigDecimal.ONE;

        // =================================================
        // TAMANHO
        // =================================================

        if (dados.getTamanhoId() != null) {

            Tamanho tamanho = tamanhoRepository
                    .findById(dados.getTamanhoId())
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

        if (dados.getSabores() != null) {

            for (ItemSabor entrada : dados.getSabores()) {

                if (entrada == null
                        || entrada.getSaborId() == null) {

                    throw erro("Informe o sabor do item.");
                }

                Sabor sabor = entityManager.find(
                        Sabor.class,
                        entrada.getSaborId());

                if (sabor == null
                        || !empresa.equals(sabor.getEmpresaId())
                        || !Boolean.TRUE.equals(sabor.getAtivo())) {

                    throw erro(
                            "Sabor inexistente ou inativo.");
                }

                BigDecimal fracao =
                        entrada.getFracao() == null
                                ? BigDecimal.ONE
                                : entrada.getFracao();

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

        if (dados.getAdicionais() != null) {

            for (ItemAdicional entrada
                    : dados.getAdicionais()) {

                if (entrada == null
                        || entrada.getAdicionalId() == null) {

                    throw erro("Informe o adicional.");
                }

                Adicional adicional = adicionalRepository
                        .findById(entrada.getAdicionalId())
                        .filter(a ->
                                empresa.equals(a.getEmpresaId()))
                        .orElseThrow(() ->
                                erro("Adicional nao encontrado."));

                if (!Boolean.TRUE.equals(adicional.getAtivo())) {

                    throw erro("Adicional inativo.");
                }

                int qtd = entrada.getQuantidade() == null
                        ? 1
                        : entrada.getQuantidade();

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

        aplicarDescontoItem(
                item,
                dados.getDescontoValor(),
                dados.getDescontoPercentual());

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

    private String montarComandaNovoItem(Pedido pedido, ItemPedido item) {
        Long empresa = pedido.getEmpresaId();
        StringBuilder texto = new StringBuilder();
        texto.append("COZINHA - NOVO ITEM\n");
        texto.append("================================\n");
        texto.append("PEDIDO N. ").append(pedido.getId()).append("\n");
        texto.append("TIPO: ").append(pedido.getTipo()).append("\n");
        if (pedido.getMesaId() != null) {
            Mesa mesa = buscarMesa(pedido.getMesaId(), empresa);
            texto.append("MESA: ").append(mesa.getNumero()).append("\n");
        }
        texto.append("--------------------------------\n");
        String nomeProduto = produtoRepository
                .findByIdAndEmpresaId(item.getProdutoId(), empresa)
                .map(Produto::getNome).orElse("Produto #" + item.getProdutoId());
        texto.append(item.getQuantidade()).append("x ").append(nomeProduto).append("\n");
        if (item.getTamanhoId() != null) {
            tamanhoRepository.findById(item.getTamanhoId())
                    .filter(t -> empresa.equals(t.getEmpresaId()))
                    .ifPresent(t -> texto.append("TAMANHO: ").append(t.getNome()).append("\n"));
        }
        if (item.getSabores() != null && !item.getSabores().isEmpty()) {
            texto.append("\nSABORES:\n");
            for (ItemSabor registro : item.getSabores()) {
                Sabor sabor = entityManager.find(Sabor.class, registro.getSaborId());
                if (sabor != null && empresa.equals(sabor.getEmpresaId())) {
                    texto.append("- ").append(sabor.getNome()).append(" (")
                            .append(registro.getFracao().multiply(BigDecimal.valueOf(100))
                                    .stripTrailingZeros().toPlainString()).append("%)\n");
                }
            }
        }
        if (item.getAdicionais() != null && !item.getAdicionais().isEmpty()) {
            texto.append("\nADICIONAIS / BORDAS:\n");
            for (ItemAdicional registro : item.getAdicionais()) {
                adicionalRepository.findById(registro.getAdicionalId())
                        .filter(a -> empresa.equals(a.getEmpresaId()))
                        .ifPresent(a -> texto.append("+ ").append(registro.getQuantidade())
                                .append("x ").append(a.getNome()).append("\n"));
            }
        }
        if (item.getObservacao() != null && !item.getObservacao().isBlank()) {
            texto.append("\nATENCAO:\n").append(item.getObservacao()).append("\n");
        }
        texto.append("--------------------------------\n");
        texto.append("PREPARAR SOMENTE ESTE LANCAMENTO\n");
        texto.append("================================\n");
        return texto.toString();
    }

    // =====================================================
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

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> tratarErro(
            ResponseStatusException exception) {

        String mensagem = exception.getReason();

        if (mensagem == null || mensagem.isBlank()) {

            mensagem = "Nao foi possivel concluir a operacao.";
        }

        return ResponseEntity
                .status(exception.getStatusCode())
                .body(Map.of("erro", mensagem));
    }
}