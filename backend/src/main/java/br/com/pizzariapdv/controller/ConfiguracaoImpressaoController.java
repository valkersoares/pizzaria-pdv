package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.ImpressoraEntrada;
import br.com.pizzariapdv.dto.ImpressoraResposta;
import br.com.pizzariapdv.mapper.ImpressoraMapper;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.ConfiguracaoImpressaoService;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;


@RestController
@RequestMapping("/api/impressora/configuracao")
@PreAuthorize("hasRole('ADMIN')")
public class ConfiguracaoImpressaoController {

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
    public List<ImpressoraResposta> listar() {

        return service.listar(
                empresaAtual.idObrigatorio()).stream().map(ImpressoraMapper::resposta).toList();
    }

    // =====================================================
    // CONSULTAR CONFIGURACAO EFETIVA DO SETOR
    // =====================================================

    @GetMapping("/{setor}")
    public ImpressoraResposta buscar(
            @PathVariable("setor") String setor) {

        return ImpressoraMapper.resposta(service.resolver(
                empresaAtual.idObrigatorio(),
                setor));
    }

    // =====================================================
    // CADASTRAR OU ATUALIZAR CONFIGURACAO
    // =====================================================

    @PutMapping("/{setor}")
    public ImpressoraResposta salvar(
            @PathVariable("setor") String setor,
            @RequestBody ImpressoraEntrada dados) {

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados da impressora.");
        }

        return ImpressoraMapper.resposta(service.salvar(
                empresaAtual.idObrigatorio(),
                setor,
                dados));
    }

    // =====================================================
    // ATIVAR OU DESATIVAR IMPRESSORA
    // =====================================================

    public record DadosAtivacao(Boolean ativo) {
    }

    @PatchMapping("/{setor}/ativo")
    public ImpressoraResposta alterarAtivo(
            @PathVariable("setor") String setor,
            @RequestBody DadosAtivacao dados) {

        if (dados == null || dados.ativo() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o estado da impressora.");
        }

        return ImpressoraMapper.resposta(service.alterarAtivo(
                empresaAtual.idObrigatorio(),
                setor,
                dados.ativo()));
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