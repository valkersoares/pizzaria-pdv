package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/pedidos")
public class PedidoController {

    private static final Set<String> TIPOS = Set.of("DELIVERY", "BALCAO", "MESA");
    private static final Set<String> STATUS = Set.of(
            "ABERTO", "EM_PREPARO", "PRONTO", "EM_ENTREGA", "FINALIZADO", "CANCELADO");

    private final PedidoRepository pedidoRepository;
    private final ItemPedidoRepository itemPedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final TamanhoRepository tamanhoRepository;
    private final AdicionalRepository adicionalRepository;
    private final MesaRepository mesaRepository;
    private final EmpresaAtual empresaAtual;

    public PedidoController(PedidoRepository pedidoRepository,
                            ItemPedidoRepository itemPedidoRepository,
                            ProdutoRepository produtoRepository,
                            TamanhoRepository tamanhoRepository,
                            AdicionalRepository adicionalRepository,
                            MesaRepository mesaRepository,
                            EmpresaAtual empresaAtual) {
        this.pedidoRepository = pedidoRepository;
        this.itemPedidoRepository = itemPedidoRepository;
        this.produtoRepository = produtoRepository;
        this.tamanhoRepository = tamanhoRepository;
        this.adicionalRepository = adicionalRepository;
        this.mesaRepository = mesaRepository;
        this.empresaAtual = empresaAtual;
    }

    @GetMapping
    public List<Pedido> listar(@RequestParam(required = false) String status,
                               @RequestParam(required = false) String tipo,
                               @RequestParam(required = false) Long mesaId) {
        Long empresa = empresaAtual.idObrigatorio();
        if (mesaId != null && status != null) {
            return pedidoRepository.findByEmpresaIdAndMesaIdAndStatus(
                    empresa, mesaId, status.toUpperCase());
        }
        if (mesaId != null) {
            return pedidoRepository.findByEmpresaIdAndMesaId(empresa, mesaId);
        }
        if (status != null) {
            return pedidoRepository.findByEmpresaIdAndStatus(empresa, status.toUpperCase());
        }
        if (tipo != null) {
            return pedidoRepository.findByEmpresaIdAndTipo(empresa, tipo.toUpperCase());
        }
        return pedidoRepository.findByEmpresaId(empresa);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Pedido> buscar(@PathVariable Long id) {
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Pedido pedido) {
        Long empresa = empresaAtual.idObrigatorio();
        pedido.setEmpresaId(empresa);

        String tipo = pedido.getTipo() == null ? "" : pedido.getTipo().toUpperCase();
        if (!TIPOS.contains(tipo)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("erro", "Tipo invalido. Use DELIVERY, BALCAO ou MESA."));
        }
        pedido.setTipo(tipo);

        if (pedido.getItens() == null || pedido.getItens().isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("erro", "O pedido precisa de pelo menos um item."));
        }

        if ("MESA".equals(tipo) && pedido.getMesaId() != null) {
            boolean mesaDaEmpresa = mesaRepository.findById(pedido.getMesaId())
                    .filter(m -> empresa.equals(m.getEmpresaId()))
                    .isPresent();
            if (!mesaDaEmpresa) {
                return ResponseEntity.badRequest()
                        .body(Map.of("erro", "Mesa nao encontrada nesta empresa."));
            }
        }

        for (ItemPedido item : pedido.getItens()) {
            String erro = calcularItem(item, empresa);
            if (erro != null) return ResponseEntity.badRequest().body(Map.of("erro", erro));
        }

        pedido.setStatus("ABERTO");
        pedido.recalcularTotais();

        Pedido salvo = pedidoRepository.save(pedido);
        ocuparMesa(salvo);
        return ResponseEntity.ok(salvo);
    }

    /** PUT /api/pedidos/{id} — atualiza desconto, taxa, total e dados do cliente */
    @PutMapping("/{id}")
    public ResponseEntity<?> atualizar(@PathVariable Long id, @RequestBody Pedido dados) {
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(pedido -> {
                    if (dados.getDesconto() != null) pedido.setDesconto(dados.getDesconto());
                    if (dados.getTaxaEntrega() != null) pedido.setTaxaEntrega(dados.getTaxaEntrega());
                    if (dados.getClienteNome() != null) pedido.setClienteNome(dados.getClienteNome());
                    if (dados.getClienteId() != null) pedido.setClienteId(dados.getClienteId());
                    if (dados.getObservacao() != null) pedido.setObservacao(dados.getObservacao());
                    pedido.recalcularTotais();
                    return ResponseEntity.ok(pedidoRepository.save(pedido));
                }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/itens")
    public ResponseEntity<?> adicionarItem(@PathVariable Long id, @RequestBody ItemPedido item) {
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(pedido -> {
                    if ("FINALIZADO".equals(pedido.getStatus())
                            || "CANCELADO".equals(pedido.getStatus())) {
                        return ResponseEntity.badRequest()
                                .body(Map.of("erro", "Este pedido ja foi encerrado."));
                    }
                    String erro = calcularItem(item, empresa);
                    if (erro != null) return ResponseEntity.badRequest().body(Map.of("erro", erro));
                    pedido.getItens().add(item);
                    item.setPedido(pedido);
                    pedido.recalcularTotais();
                    return ResponseEntity.ok(pedidoRepository.save(pedido));
                }).orElse(ResponseEntity.notFound().build());
    }

    /** DELETE /api/pedidos/{id}/itens/{itemId}?motivo=... — cancela um item */
    @DeleteMapping("/{id}/itens/{itemId}")
    public ResponseEntity<?> cancelarItem(@PathVariable Long id,
                                          @PathVariable Long itemId,
                                          @RequestParam(required = false) String motivo) {
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(pedido -> {
                    ItemPedido alvo = pedido.getItens().stream()
                            .filter(i -> itemId.equals(i.getId()))
                            .findFirst().orElse(null);
                    if (alvo == null) {
                        return ResponseEntity.notFound().build();
                    }
                    String obs = alvo.getObservacao() == null ? "" : alvo.getObservacao() + " ";
                    alvo.setObservacao(obs + "[CANCELADO: "
                            + (motivo == null ? "sem motivo" : motivo) + "]");

                    pedido.getItens().remove(alvo);
                    pedido.recalcularTotais();
                    return ResponseEntity.ok(pedidoRepository.save(pedido));
                }).orElse(ResponseEntity.notFound().build());
    }

    /** PATCH /api/pedidos/{id}/mesa  { "mesaId": 5 } — transfere a comanda */
    @PatchMapping("/{id}/mesa")
    public ResponseEntity<?> transferirMesa(@PathVariable Long id,
                                            @RequestBody Map<String, Long> corpo) {
        Long empresa = empresaAtual.idObrigatorio();
        Long novaMesaId = corpo.get("mesaId");
        if (novaMesaId == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe o mesaId."));
        }
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(pedido -> {
                    Long antiga = pedido.getMesaId();
                    pedido.setMesaId(novaMesaId);
                    pedido.setTipo("MESA");
                    Pedido salvo = pedidoRepository.save(pedido);

                    if (antiga != null) liberarMesa(antiga);
                    ocuparMesa(salvo);
                    return ResponseEntity.ok(salvo);
                }).orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> mudarStatus(@PathVariable Long id,
                                         @RequestBody Map<String, String> corpo) {
        String novo = corpo.get("status");
        if (novo == null || !STATUS.contains(novo.toUpperCase())) {
            return ResponseEntity.badRequest().body(Map.of("erro",
                    "Status invalido. Use ABERTO, EM_PREPARO, PRONTO, EM_ENTREGA, FINALIZADO ou CANCELADO."));
        }
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(pedido -> {
                    String s = novo.toUpperCase();
                    pedido.setStatus(s);
                    if ("FINALIZADO".equals(s)) {
                        pedido.setFinalizadoEm(LocalDateTime.now());
                        if (pedido.getMesaId() != null) liberarMesa(pedido.getMesaId());
                    }
                    if ("CANCELADO".equals(s) && pedido.getMesaId() != null) {
                        liberarMesa(pedido.getMesaId());
                    }
                    return ResponseEntity.ok(pedidoRepository.save(pedido));
                }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> cancelar(@PathVariable Long id) {
        return mudarStatus(id, Map.of("status", "CANCELADO"));
    }

    private void ocuparMesa(Pedido pedido) {
        if (pedido.getMesaId() == null) return;
        mesaRepository.findById(pedido.getMesaId()).ifPresent(mesa -> {
            mesa.setStatus("OCUPADA");
            mesaRepository.save(mesa);
        });
    }

    private void liberarMesa(Long mesaId) {
        mesaRepository.findById(mesaId).ifPresent(mesa -> {
            mesa.setStatus("LIVRE");
            mesaRepository.save(mesa);
        });
    }

    private String calcularItem(ItemPedido item, Long empresa) {
        if (item.getProdutoId() == null) return "Cada item precisa de um produtoId.";

        Produto produto = produtoRepository.findById(item.getProdutoId())
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .orElse(null);
        if (produto == null) return "Produto nao encontrado: " + item.getProdutoId();

        BigDecimal base = produto.getPreco();
        BigDecimal multiplicador = BigDecimal.ONE;
        if (item.getTamanhoId() != null) {
            Tamanho tamanho = tamanhoRepository.findById(item.getTamanhoId()).orElse(null);
            if (tamanho == null) return "Tamanho nao encontrado: " + item.getTamanhoId();
            multiplicador = tamanho.getMultiplicador();
        }

        BigDecimal unitario = base.multiply(multiplicador);

        BigDecimal somaAdicionais = BigDecimal.ZERO;
        if (item.getAdicionais() != null) {
            for (ItemAdicional ia : item.getAdicionais()) {
                if (ia.getAdicionalId() == null) return "Cada adicional precisa de um adicionalId.";
                Adicional ad = adicionalRepository.findById(ia.getAdicionalId()).orElse(null);
                if (ad == null) return "Adicional nao encontrado: " + ia.getAdicionalId();
                int q = ia.getQuantidade() == null || ia.getQuantidade() < 1 ? 1 : ia.getQuantidade();
                ia.setQuantidade(q);
                ia.setPreco(ad.getPreco());
                somaAdicionais = somaAdicionais.add(ad.getPreco().multiply(BigDecimal.valueOf(q)));
            }
        }

        unitario = unitario.add(somaAdicionais);

        int qtd = item.getQuantidade() == null || item.getQuantidade() < 1 ? 1 : item.getQuantidade();
        item.setQuantidade(qtd);
        item.setPrecoUnitario(unitario.setScale(2, RoundingMode.HALF_UP));
        item.setTotal(unitario.multiply(BigDecimal.valueOf(qtd)).setScale(2, RoundingMode.HALF_UP));
        return null;
    }
}
