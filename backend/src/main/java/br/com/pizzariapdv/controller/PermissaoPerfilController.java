package br.com.pizzariapdv.controller;
import br.com.pizzariapdv.dto.*;
import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.service.PermissaoPerfilService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;
@RestController
@RequestMapping("/api/permissoes")
public class PermissaoPerfilController {
 private final PermissaoPerfilService service;
 public PermissaoPerfilController(PermissaoPerfilService service){this.service=service;}
 @GetMapping @PreAuthorize("hasRole('ADMIN')") public List<PermissaoPerfilResponse> listar(){return service.listar();}
 @GetMapping("/minhas") @PreAuthorize("isAuthenticated()") public List<PermissaoPerfilResponse> minhas(){return service.minhas();}
 @PutMapping("/lote")
 @PreAuthorize("hasRole('ADMIN')")
 public List<PermissaoPerfilResponse> atualizar(@RequestBody AlteracaoPermissoes dados) {
     return service.atualizar(dados);
 }
 @PutMapping("/{perfil}/{operacao}") @PreAuthorize("hasRole('ADMIN')") public PermissaoPerfilResponse alterar(@PathVariable("perfil") String perfil,@PathVariable("operacao") OperacaoPermissao operacao,@RequestBody PermissaoPerfilRequest dados){return service.alterar(perfil,operacao,dados.nivel());}
}
