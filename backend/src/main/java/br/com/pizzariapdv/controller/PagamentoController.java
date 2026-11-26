package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.MovimentacaoEstoque;
import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.model.ItemPedido;
import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.repository.MesaRepository;
import br.com.pizzariapdv.repository.MovimentacaoEstoqueRepository;
import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.repository.ProdutoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/pagamentos")
public class PagamentoController {

    private static final Set<String> FORMAS =
            Set.of("DINHEIRO", "PIX", "DEBITO", "CREDITO", "VOUCHER");

    private final PagamentoRepository pagamentoRepository;
    private final PedidoRepository pedidoRepository;
    private final MesaRepository mesaRepository;
    private final ProdutoRepository produtoRepository;
    private final MovimentacaoEstoqueRepository movimentacaoRepository;
    private final EmpresaAtual empresaAtual;

    public PagamentoController(PagamentoRepository pagamentoRepository,
                               PedidoRepository pedidoRepository,
                               MesaRepository mesaRepository,
                               ProdutoRepository produtoRepository,
                               MovimentacaoEstoqueRepository movimentacaoRepository,
                               EmpresaAtual empresaAtual) {
        this.pagamentoRepository = pagamentoRepository;
        this.pedidoRepository = pedidoRepository;
        this.mesaRepository = mesaRepository;
        this.produtoRepository = produtoRepository;
        this.movimentacaoRepository = movimentacaoRepository;
        this.empresaAtual = empresaAtual;
    }

    @GetMapping
    public List<Pagamento> listar(@RequestParam(required = false) Long pedidoId) {
        Long empresa = empresaAtual.idObrigatorio();
        if (pedidoId != null) {
            return pagamentoRepository.findByPedidoId(pedidoId).stream()
                    .filter(p -> p.getPedido() != null
                            && empresa.equals(p.getPedido().getEmpresaId()))
                    .toList();
        }
        return pagamentoRepository.findAll().stream()
                .filter(p -> p.getPedido() != null
                        && empresa.equals(p.getPedido().getEmpresaId()))
                .toList();
    }

    @PostMapping
    public ResponseEntity<?> registrar(@RequestBody Map<String, Object> corpo) {
        Long empresa = empresaAtual.idObrigatorio();

        Object pedidoIdObj = corpo.get("pedidoId");
        if (pedidoIdObj == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe o pedidoId."));
        }
        Long pedidoId = Long.valueOf(String.valueOf(pedidoIdObj));

        String forma = corpo.get("forma") == null ? "" : String.valueOf(corpo.get("forma")).toUpperCase();
        if (!FORMAS.contains(forma)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "erro", "Forma invalida. Use DINHEIRO, PIX, DEBITO, CREDITO ou VOUCHER."));
        }

        Pedido pedido = pedidoRepository.findById(pedidoId)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .orElse(null);
        if (pedido == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Pedido nao encontrado: " + pedidoId));
        }
        if ("FINALIZADO".equals(pedido.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Este pedido ja foi finalizado."));
        }
        if ("CANCELADO".equals(pedido.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Este pedido esta cancelado."));
        }

        BigDecimal valor = corpo.get("valor") == null
                ? pedido.getTotal()
                : new BigDecimal(String.valueOf(corpo.get("valor")));

        BigDecimal recebido = corpo.get("valorRecebido") == null
                ? valor
                : new BigDecimal(String.valueOf(corpo.get("valorRecebido")));

        BigDecimal troco = recebido.subtract(pedido.getTotal());
        if (troco.compareTo(BigDecimal.ZERO) < 0) {
            troco = BigDecimal.ZERO;
        }

        Pagamento pagamento = new Pagamento();
        pagamento.setPedido(pedido);
        pagamento.setForma(forma);
        pagamento.setValor(valor);
        pagamento.setTroco(troco);
        pagamentoRepository.save(pagamento);

        pedido.setStatus("FINALIZADO");
        pedido.setFinalizadoEm(LocalDateTime.now());
        Pedido salvo = pedidoRepository.save(pedido);

        if (salvo.getMesaId() != null) {
            mesaRepository.findById(salvo.getMesaId()).ifPresent(mesa -> {
                mesa.setStatus("LIVRE");
                mesaRepository.save(mesa);
            });
        }

        return ResponseEntity.ok(Map.of(
                "pedidoId", salvo.getId(),
                "total", salvo.getTotal(),
                "forma", forma,
                "valorRecebido", recebido,
                "troco", troco,
                "status", salvo.getStatus(),
                "mesaLiberada", salvo.getMesaId() != null
        ));
    }

    /**
     * POST /api/pagamentos/{pedidoId}/estornar  { "motivo": "Cliente desistiu" }
     * Cancela a venda: marca o pedido como CANCELADO, devolve os itens ao
     * estoque (quando o produto controla estoque) e registra o estorno.
     */
    @PostMapping("/{pedidoId}/estornar")
    public ResponseEntity<?> estornar(@PathVariable Long pedidoId,
                                      @RequestBody(required = false) Map<String, Object> corpo) {
        Long empresa = empresaAtual.idObrigatorio();
        String motivo = corpo == null || corpo.get("motivo") == null
                ? "Estorno de venda"
                : String.valueOf(corpo.get("motivo"));

        Pedido pedido = pedidoRepository.findById(pedidoId)
                .filter(p -> empresa.equals(p.getEmpresaId()))
                .orElse(null);

        if (pedido == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Pedido nao encontrado: " + pedidoId));
        }
        if (!"FINALIZADO".equals(pedido.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "erro", "So e possivel estornar um pedido ja pago. Situacao atual: "
                            + pedido.getStatus()));
        }

        // Devolve ao estoque o que foi vendido
        List<String> devolvidos = new java.util.ArrayList<>();
        if (pedido.getItens() != null) {
            for (ItemPedido item : pedido.getItens()) {
                if (item.getProdutoId() == null) continue;
                Produto p = produtoRepository.findById(item.getProdutoId()).orElse(null);
                if (p == null) continue;
                if (!Boolean.TRUE.equals(p.getControlaEstoque())) continue;

                BigDecimal antes = p.getEstoque() == null ? BigDecimal.ZERO : p.getEstoque();
                BigDecimal qtd = BigDecimal.valueOf(
                        item.getQuantidade() == null ? 1 : item.getQuantidade());
                BigDecimal depois = antes.add(qtd);

                p.setEstoque(depois);
                produtoRepository.save(p);

                MovimentacaoEstoque m = new MovimentacaoEstoque();
                m.setEmpresaId(empresa);
                m.setProdutoId(p.getId());
                m.setTipo("ESTORNO");
                m.setQuantidade(qtd);
                m.setSaldoAntes(antes);
                m.setSaldoDepois(depois);
                m.setMotivo(motivo);
                m.setPedidoId(pedido.getId());
                movimentacaoRepository.save(m);

                devolvidos.add(p.getNome());
            }
        }

        // Marca o pedido como cancelado e libera a mesa
        pedido.setStatus("CANCELADO");
        pedido.setObservacao(
                (pedido.getObservacao() == null ? "" : pedido.getObservacao() + " ")
                        + "[ESTORNADO: " + motivo + "]");
        pedidoRepository.save(pedido);

        if (pedido.getMesaId() != null) {
            mesaRepository.findById(pedido.getMesaId()).ifPresent(mesa -> {
                mesa.setStatus("LIVRE");
                mesaRepository.save(mesa);
            });
        }

        return ResponseEntity.ok(Map.of(
                "pedidoId", pedido.getId(),
                "status", pedido.getStatus(),
                "valorEstornado", pedido.getTotal(),
                "itensDevolvidosAoEstoque", devolvidos,
                "mensagem", "Venda nº " + pedido.getId() + " estornada."
        ));
    }
}
