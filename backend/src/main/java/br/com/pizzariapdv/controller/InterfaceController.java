package br.com.pizzariapdv.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** Rotas conhecidas do BrowserRouter; nunca encaminha /api/ ou arquivos. */
@Controller
public class InterfaceController {
    @GetMapping({"/login", "/configuracao", "/dashboard", "/pdv", "/mesas",
            "/produtos", "/categorias", "/caixa", "/estoque", "/empresa",
            "/relatorios", "/impressora", "/usuarios", "/permissoes", "/auditoria"})
    public String interfaceReact() {
        return "forward:/index.html";
    }
}
