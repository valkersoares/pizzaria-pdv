package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Pagamento;
import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.repository.MesaRepository;
import br.com.pizzariapdv.repository.PagamentoRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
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
    private final EmpresaAtual empresaAtual;

    public PagamentoController(PagamentoRepository pagamentoRepository,
                               PedidoRepository pedidoRepository,
                               MesaRepository mesaRepository,
                               EmpresaAtual empresaAtual) {
        this.pagamentoRepository = pagamentoRepository;
        this.pedidoRepository = pedidoRepository;
        this.mesaRepository = mesaRepository;
        this.empresaAtual = empresaAtual;
    }

    // A empresa vem do login.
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

        // So aceita pedido da propria empresa.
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
}
