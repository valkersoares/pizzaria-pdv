package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.ConfiguracaoImpressao;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.ConfiguracaoImpressaoService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.print.PrintService;
import javax.print.PrintServiceLookup;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/impressora")
@PreAuthorize("hasRole('ADMIN')")
public class ImpressoraConfigController {

    private static final Logger log =
            LoggerFactory.getLogger(ImpressoraConfigController.class);

    private final ConfiguracaoImpressaoService configuracoes;
    private final EmpresaAtual empresaAtual;

    public ImpressoraConfigController(ConfiguracaoImpressaoService configuracoes,
                                     EmpresaAtual empresaAtual) {
        this.configuracoes = configuracoes;
        this.empresaAtual = empresaAtual;
    }

    @GetMapping("/config")
    public Map<String, Object> atual() {
        ConfiguracaoImpressao config = configuracoes.resolver(
                empresaAtual.idObrigatorio(), "GERAL");
        Map<String, Object> resposta = new LinkedHashMap<>();
        resposta.put("modo", config.getModo().toUpperCase(Locale.ROOT));
        resposta.put("nome", config.getNomeImpressora());
        resposta.put("ip", config.getIp());
        resposta.put("porta", config.getPorta());
        resposta.put("larguraBobina", config.getLarguraBobina());
        resposta.put("larguraCaracteres", config.getLarguraCaracteres());
        return resposta;
    }

    // =========================================================
    // LISTAR IMPRESSORAS DISPONIVEIS
    // =========================================================

    @GetMapping("/disponiveis")
    public Map<String, Object> disponiveis() {

        Map<String, Object> resposta = new LinkedHashMap<>();

        try {
            List<String> nomes = Arrays.stream(
                            PrintServiceLookup.lookupPrintServices(null, null)
                    )
                    .map(PrintService::getName)
                    .filter(nome -> nome != null && !nome.isBlank())
                    .distinct()
                    .sorted(String.CASE_INSENSITIVE_ORDER)
                    .toList();

            PrintService impressoraPadrao =
                    PrintServiceLookup.lookupDefaultPrintService();

            resposta.put("impressoras", nomes);
            resposta.put("total", nomes.size());

            resposta.put(
                    "impressoraPadrao",
                    impressoraPadrao == null
                            ? ""
                            : impressoraPadrao.getName()
            );

        } catch (Exception e) {

            log.error("Falha ao listar impressoras.", e);

            resposta.put("impressoras", List.of());
            resposta.put("total", 0);
            resposta.put("impressoraPadrao", "");
            resposta.put(
                    "erro",
                    "Nao foi possivel consultar as impressoras instaladas."
            );
        }

        return resposta;
    }

    // A configuracao global antiga nao pode mais ser alterada.
    @PostMapping("/config")
    public ResponseEntity<?> salvar() {
        return ResponseEntity.status(410).body(Map.of(
                "erro", "Utilize a configuracao de impressoras por setor.",
                "endpoint", "/api/impressora/configuracao/GERAL"));
    }
}
