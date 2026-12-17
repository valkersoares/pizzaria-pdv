package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.FilaImpressao;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.TesteImpressaoService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/impressora/configuracao")
@PreAuthorize("hasRole('ADMIN')")
public class TesteImpressaoController {

    private final TesteImpressaoService service;
    private final EmpresaAtual empresaAtual;

    public TesteImpressaoController(TesteImpressaoService service,
                                    EmpresaAtual empresaAtual) {
        this.service = service;
        this.empresaAtual = empresaAtual;
    }

    @PostMapping("/{setor}/teste")
    public FilaImpressao testar(@PathVariable("setor") String setor) {
        return service.testar(empresaAtual.idObrigatorio(), setor);
    }
}
