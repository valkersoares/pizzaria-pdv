package br.com.pizzariapdv.controller;
import br.com.pizzariapdv.dto.AutorizacaoGerencialRequest;
import br.com.pizzariapdv.service.AutorizacaoGerencialService;
import br.com.pizzariapdv.service.LimiteAutorizacaoGerencialService;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.Map;
@RestController
@RequestMapping("/api/caixa/autorizacoes-gerenciais")
public class AutorizacaoGerencialController {
 private final AutorizacaoGerencialService autorizacoes;
 private final LimiteAutorizacaoGerencialService limite;
 public AutorizacaoGerencialController(AutorizacaoGerencialService autorizacoes,LimiteAutorizacaoGerencialService limite){this.autorizacoes=autorizacoes;this.limite=limite;}
 @PostMapping
 @PreAuthorize("hasRole('ATENDENTE')")
 public Map<String,Object> emitir(@RequestBody AutorizacaoGerencialRequest dados){
 if(!limite.registrar()) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Limite de tentativas atingido. Aguarde cinco minutos.");
 return Map.of("autorizacaoId",autorizacoes.emitir(dados),"validadeSegundos",120);
 }
}
