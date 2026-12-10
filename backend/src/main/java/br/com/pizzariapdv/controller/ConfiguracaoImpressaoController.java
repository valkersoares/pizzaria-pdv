package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.ConfiguracaoImpressao;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.ConfiguracaoImpressaoService;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@RestController
@RequestMapping("/api/impressora/configuracao")
@PreAuthorize("hasRole('ADMIN')")
public class ConfiguracaoImpressaoController {

    private static final Set<String> SETORES = Set.of(
            "GERAL",
            "COZINHA",
            "CAIXA",
            "DELIVERY"
    );

    private final ConfiguracaoImpressaoService service;
    private final EmpresaAtual empresaAtual;

    public ConfiguracaoImpressaoController(
            ConfiguracaoImpressaoService service,
            EmpresaAtual empresaAtual) {

        this.service = service;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // LISTAR CONFIGURACOES DA EMPRESA
    // =====================================================

    @GetMapping
    public List<ConfiguracaoImpressao> listar() {

        return service.listar(
                empresaAtual.idObrigatorio());
    }

    // =====================================================
    // CONSULTAR CONFIGURACAO EFETIVA DO SETOR
    // =====================================================

    @GetMapping("/{setor}")
    public ConfiguracaoImpressao buscar(
            @PathVariable String setor) {

        return service.resolver(
                empresaAtual.idObrigatorio(),
                validarSetor(setor));
    }

    // =====================================================
    // CADASTRAR OU ATUALIZAR CONFIGURACAO
    // =====================================================

    @PutMapping("/{setor}")
    public ConfiguracaoImpressao salvar(
            @PathVariable String setor,
            @RequestBody ConfiguracaoImpressao dados) {

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados da impressora.");
        }

        return service.salvar(
                empresaAtual.idObrigatorio(),
                validarSetor(setor),
                dados);
    }

    // =====================================================
    // ATIVAR OU DESATIVAR IMPRESSORA
    // =====================================================

    public record DadosAtivacao(Boolean ativo) {
    }

    @PatchMapping("/{setor}/ativo")
    public ConfiguracaoImpressao alterarAtivo(
            @PathVariable String setor,
            @RequestBody DadosAtivacao dados) {

        if (dados == null || dados.ativo() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o estado da impressora.");
        }

        return service.alterarAtivo(
                empresaAtual.idObrigatorio(),
                validarSetor(setor),
                dados.ativo());
    }

    // =====================================================
    // VALIDACAO DO SETOR
    // =====================================================

    private String validarSetor(String setor) {

        if (setor == null || setor.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o setor de impressao.");
        }

        String setorFinal = setor.trim()
                .toUpperCase(Locale.ROOT);

        if (!SETORES.contains(setorFinal)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Setor de impressao invalido.");
        }

        return setorFinal;
    }

    // =====================================================
    // TRATAMENTO DE ERROS
    // =====================================================

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public java.util.Map<String, String> tratarErro(
            IllegalArgumentException erro) {

        return java.util.Map.of(
                "erro",
                erro.getMessage() == null
                        ? "Configuracao invalida."
                        : erro.getMessage());
    }
}