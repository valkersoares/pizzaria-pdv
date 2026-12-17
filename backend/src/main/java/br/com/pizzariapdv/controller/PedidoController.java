package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.PedidoRequest;
import br.com.pizzariapdv.dto.PedidoRequest.*;
import br.com.pizzariapdv.dto.PedidoResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import br.com.pizzariapdv.service.PedidoService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/pedidos")
public class PedidoController {
    private final PedidoService service;

    public PedidoController(PedidoService service) {
        this.service = service;
    }

    @GetMapping
    public List<PedidoResponse> listar(
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "tipo", required = false) String tipo,
            @RequestParam(name = "mesaId", required = false) Long mesaId) {
        return service.listar(status, tipo, mesaId);
    }

    @GetMapping("/pendencias")
    public List<Map<String, Object>> listarPendencias() {
        return service.listarPendencias();
    }

    @GetMapping("/cancelamentos")
    public List<Map<String, Object>> listarCancelamentos(
            @RequestParam("inicio") @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate inicio,
            @RequestParam("fim") @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate fim) {
        return service.listarCancelamentos(inicio, fim);
    }

    @GetMapping("/{id}")
    public ResponseEntity<PedidoResponse> buscar(
            @PathVariable("id") Long id) {
        return ResponseEntity.of(service.buscar(id));
    }

    @PostMapping
    public PedidoResponse criar(
            @RequestBody PedidoRequest dados) {
        return service.criar(dados);
    }

    @PutMapping("/{id}")
    public PedidoResponse atualizar(
            @PathVariable("id") Long id,
            @RequestBody DadosAtualizacao dados) {
        return service.atualizar(id, dados);
    }

    @PostMapping("/{id}/itens")
    public PedidoResponse adicionarItem(
            @PathVariable("id") Long id,
            @RequestBody Item dados) {
        return service.adicionarItem(id, dados);
    }

    @PatchMapping("/{id}/itens/{itemId}/desconto")
    public PedidoResponse alterarDescontoItem(
            @PathVariable("id") Long id,
            @PathVariable("itemId") Long itemId,
            @RequestBody DadosDescontoItem dados) {
        return service.alterarDescontoItem(id, itemId, dados);
    }

    @DeleteMapping("/{id}/itens/{itemId}")
    public PedidoResponse cancelarItem(
            @PathVariable("id") Long id,
            @PathVariable("itemId") Long itemId,
            @RequestParam(name = "motivo", required = false) String motivo) {
        return service.cancelarItem(id, itemId, motivo);
    }

    @PatchMapping("/{id}/mesa")
    public PedidoResponse transferirMesa(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Long> corpo) {
        return service.transferirMesa(id, corpo);
    }

    @PatchMapping("/{id}/status")
    public PedidoResponse mudarStatus(
            @PathVariable("id") Long id,
            @RequestBody Map<String, String> corpo,
            @RequestHeader(value = "X-Autorizacao-Gerencial", required = false) UUID autorizacao) {
        return service.mudarStatus(id, corpo, autorizacao);
    }

    @PatchMapping("/{id}/despacho")
    public PedidoResponse despachar(
            @PathVariable("id") Long id,
            @RequestBody DadosDespacho dados) {
        return service.despachar(id, dados);
    }

    @PatchMapping("/{id}/entrega")
    public Map<String, Object> confirmarEntrega(
            @PathVariable("id") Long id) {
        return service.confirmarEntrega(id);
    }

    @DeleteMapping("/{id}")
    public PedidoResponse cancelar(
            @PathVariable("id") Long id,
            @RequestParam(name = "motivo", required = false) String motivo,
            @RequestHeader(value = "X-Autorizacao-Gerencial", required = false) UUID autorizacao) {
        return service.cancelar(id, motivo, autorizacao);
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
