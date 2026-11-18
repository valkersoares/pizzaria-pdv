package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.service.ImpressoraService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/impressora")
public class ImpressoraController {

    private final ImpressoraService impressoraService;

    public ImpressoraController(ImpressoraService impressoraService) {
        this.impressoraService = impressoraService;
    }

    /**
     * GET /api/impressora/teste
     * Manda um cupom de teste para a impressora.
     */
    @GetMapping("/teste")
    public ResponseEntity<?> teste() {
        return ResponseEntity.ok(Map.of("resultado", impressoraService.imprimirTeste()));
    }

    /**
     * GET /api/impressora/cupom/{pedidoId}
     * Mostra o cupom na tela, sem imprimir.
     * Use isto para conferir o layout antes de ligar a impressora.
     */
    @GetMapping(value = "/cupom/{pedidoId}", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<?> visualizar(@PathVariable Long pedidoId) {
        try {
            return ResponseEntity.ok(impressoraService.montarCupom(pedidoId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    /**
     * POST /api/impressora/imprimir/{pedidoId}
     * Imprime o cupom do pedido.
     */
    @PostMapping("/imprimir/{pedidoId}")
    public ResponseEntity<?> imprimir(@PathVariable Long pedidoId) {
        try {
            return ResponseEntity.ok(Map.of("resultado", impressoraService.imprimir(pedidoId)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }
}
