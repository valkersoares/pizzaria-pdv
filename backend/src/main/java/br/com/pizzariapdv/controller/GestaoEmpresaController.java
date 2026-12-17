package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.GestaoEmpresa;
import br.com.pizzariapdv.service.GestaoEmpresaService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/empresas/gestao")
public class GestaoEmpresaController {
    private final GestaoEmpresaService service;
    public GestaoEmpresaController(GestaoEmpresaService service){this.service=service;}
    @GetMapping public GestaoEmpresa consultar(){return service.consultar();}
    @PutMapping public GestaoEmpresa salvar(@RequestBody @Valid GestaoEmpresa dados){return service.salvar(dados);}
}
