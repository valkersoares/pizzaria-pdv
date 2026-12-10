package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.service.ImpressoraService;
import org.springframework.http.MediaType;
import org.springframework.http.HttpStatus;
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

    /** GET /api/impressora/teste */
    @GetMapping("/teste")
    public ResponseEntity<?> teste() {
        return rotaDesativada("Use POST /api/impressora/configuracao/{setor}/teste.");
    }

    /** GET /api/impressora/cupom/{pedidoId} */
    @GetMapping(value = "/cupom/{pedidoId}", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<?> visualizar(@PathVariable Long pedidoId) {
        try {
            return ResponseEntity.ok(impressoraService.montarCupom(pedidoId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    /** POST /api/impressora/imprimir/{pedidoId} */
    @PostMapping("/imprimir/{pedidoId}")
    public ResponseEntity<?> imprimir(@PathVariable Long pedidoId) {
        return rotaDesativada("Consulte os documentos do pedido na fila e solicite a reimpressao pelo identificador do documento.");
    }

    /** GET /api/impressora/cozinha/{pedidoId} — mostra a via da cozinha na tela */
    @GetMapping(value = "/cozinha/{pedidoId}", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<?> visualizarCozinha(@PathVariable Long pedidoId) {
        try {
            return ResponseEntity.ok(impressoraService.montarCupomCozinha(pedidoId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    /** POST /api/impressora/cozinha/{pedidoId} — imprime a via da cozinha */
    @PostMapping("/cozinha/{pedidoId}")
    public ResponseEntity<?> imprimirCozinha(@PathVariable Long pedidoId) {
        return rotaDesativada("Consulte os documentos do pedido na fila e solicite a reimpressao pelo identificador do documento.");
    }
    @GetMapping(value = "/entrega/{pedidoId}", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<?> visualizarEntrega(@PathVariable Long pedidoId) {
        try { return ResponseEntity.ok(impressoraService.montarViaEntrega(pedidoId)); }
        catch (IllegalArgumentException e) { return ResponseEntity.badRequest().body(e.getMessage()); }
    }

    @PostMapping("/entrega/{pedidoId}")
    public ResponseEntity<?> imprimirEntrega(@PathVariable Long pedidoId) {
        return rotaDesativada("Consulte os documentos do pedido na fila e solicite a reimpressao pelo identificador do documento.");
    }
    private ResponseEntity<?> rotaDesativada(String orientacao) {
        return ResponseEntity.status(HttpStatus.GONE).body(Map.of(
                "erro", "Impressao direta desativada. " + orientacao));
    }
}
