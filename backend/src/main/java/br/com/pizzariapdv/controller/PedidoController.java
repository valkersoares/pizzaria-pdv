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
    private final ProdutoRepository produtoRepository;
    private final TamanhoRepository tamanhoRepository;
    private final AdicionalRepository adicionalRepository;
    private final MesaRepository mesaRepository;
    private final EmpresaAtual empresaAtual;

    public PedidoController(PedidoRepository pedidoRepository,
                            ProdutoRepository produtoRepository,
                            TamanhoRepository tamanhoRepository,
                            AdicionalRepository adicionalRepository,
                            MesaRepository mesaRepository,
                            EmpresaAtual empresaAtual) {
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.tamanhoRepository = tamanhoRepository;
        this.adicionalRepository = adicionalRepository;
        this.mesaRepository = mesaRepository;
        this.empresaAtual = empresaAtual;
    }

    // A empresa vem do login. Status e tipo continuam opcionais.
    @GetMapping
    public List<Pedido> listar(@RequestParam(required = false) String status,
                               @RequestParam(required = false) String tipo) {
        Long empresa = empresaAtual.idObrigatorio();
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
            return ResponseEntity.badRequest().body(Map.of("erro", "Tipo invalido. Use DELIVERY, BALCAO ou MESA."));
        }
        pedido.setTipo(tipo);

        if (pedido.getItens() == null || pedido.getItens().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("erro", "O pedido precisa de pelo menos um item."));
        }

        // Confere se a mesa e da empresa do usuario (se houver mesa).
        if ("MESA".equals(tipo) && pedido.getMesaId() != null) {
            boolean mesaDaEmpresa = mesaRepository.findById(pedido.getMesaId())
                    .filter(m -> empresa.equals(m.getEmpresaId()))
                    .isPresent();
            if (!mesaDaEmpresa) {
                return ResponseEntity.badRequest().body(Map.of("erro", "Mesa nao encontrada nesta empresa."));
            }
        }

        for (ItemPedido item : pedido.getItens()) {
            String erro = calcularItem(item, empresa);
            if (erro != null) {
                return ResponseEntity.badRequest().body(Map.of("erro", erro));
            }
        }

        pedido.setStatus("ABERTO");
        pedido.recalcularTotais();

        Pedido salvo = pedidoRepository.save(pedido);

        if ("MESA".equals(tipo) && salvo.getMesaId() != null) {
            mesaRepository.findById(salvo.getMesaId()).ifPresent(mesa -> {
                mesa.setStatus("OCUPADA");
                mesaRepository.save(mesa);
            });
        }
        return ResponseEntity.ok(salvo);
    }

    // POST /api/pedidos/{id}/itens — adiciona mais um item a uma comanda aberta
    @PostMapping("/{id}/itens")
    public ResponseEntity<?> adicionarItem(@PathVariable Long id, @RequestBody ItemPedido item) {
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(pedido -> {
                    String erro = calcularItem(item, empresa);
                    if (erro != null) {
                        return ResponseEntity.badRequest().body(Map.of("erro", erro));
                    }
                    pedido.getItens().add(item);
                    item.setPedido(pedido);
                    pedido.recalcularTotais();
                    return ResponseEntity.ok(pedidoRepository.save(pedido));
                }).orElse(ResponseEntity.notFound().build());
    }

    // PATCH /api/pedidos/{id}/status  { "status": "EM_PREPARO" }
    @PatchMapping("/{id}/status")
    public ResponseEntity<?> mudarStatus(@PathVariable Long id, @RequestBody Map<String, String> corpo) {
        String novo = corpo.get("status");
        if (novo == null || !STATUS.contains(novo.toUpperCase())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "erro", "Status invalido. Use ABERTO, EM_PREPARO, PRONTO, EM_ENTREGA, FINALIZADO ou CANCELADO."));
        }
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(pedido -> {
                    pedido.setStatus(novo.toUpperCase());
                    if ("FINALIZADO".equalsIgnoreCase(novo)) {
                        pedido.setFinalizadoEm(LocalDateTime.now());
                        if (pedido.getMesaId() != null) {
                            mesaRepository.findById(pedido.getMesaId()).ifPresent(mesa -> {
                                mesa.setStatus("LIVRE");
                                mesaRepository.save(mesa);
                            });
                        }
                    }
                    return ResponseEntity.ok(pedidoRepository.save(pedido));
                }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> cancelar(@PathVariable Long id) {
        Long empresa = empresaAtual.idObrigatorio();
        return pedidoRepository.findById(id)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .map(pedido -> {
                    pedido.setStatus("CANCELADO");
                    if (pedido.getMesaId() != null) {
                        mesaRepository.findById(pedido.getMesaId()).ifPresent(mesa -> {
                            mesa.setStatus("LIVRE");
                            mesaRepository.save(mesa);
                        });
                    }
                    return ResponseEntity.ok(pedidoRepository.save(pedido));
                }).orElse(ResponseEntity.notFound().build());
    }

    // ---------------------------------------------------------------
    // Calculo do item: preco base x multiplicador + adicionais, x qtd
    // Agora confere se produto, tamanho e adicional sao da empresa.
    // ---------------------------------------------------------------
    private String calcularItem(ItemPedido item, Long empresa) {
        if (item.getProdutoId() == null) {
            return "Cada item precisa de um produtoId.";
        }
        Produto produto = produtoRepository.findById(item.getProdutoId())
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .orElse(null);
        if (produto == null) {
            return "Produto nao encontrado: " + item.getProdutoId();
        }

        BigDecimal base = produto.getPreco();
        BigDecimal multiplicador = BigDecimal.ONE;
        if (item.getTamanhoId() != null) {
            Tamanho tamanho = tamanhoRepository.findById(item.getTamanhoId()).orElse(null);
            if (tamanho == null) {
                return "Tamanho nao encontrado: " + item.getTamanhoId();
            }
            multiplicador = tamanho.getMultiplicador();
        }

        BigDecimal unitario = base.multiply(multiplicador);

        BigDecimal somaAdicionais = BigDecimal.ZERO;
        if (item.getAdicionais() != null) {
            for (ItemAdicional ia : item.getAdicionais()) {
                if (ia.getAdicionalId() == null) {
                    return "Cada adicional precisa de um adicionalId.";
                }
                Adicional ad = adicionalRepository.findById(ia.getAdicionalId()).orElse(null);
                if (ad == null) {
                    return "Adicional nao encontrado: " + ia.getAdicionalId();
                }
                int qtdAd = ia.getQuantidade() == null || ia.getQuantidade() < 1 ? 1 : ia.getQuantidade();
                ia.setQuantidade(qtdAd);
                ia.setPreco(ad.getPreco());
                somaAdicionais = somaAdicionais.add(ad.getPreco().multiply(BigDecimal.valueOf(qtdAd)));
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
