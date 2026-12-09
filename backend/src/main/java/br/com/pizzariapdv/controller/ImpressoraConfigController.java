package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.config.ImpressoraConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.print.PrintService;
import javax.print.PrintServiceLookup;
import java.io.IOException;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/impressora")
public class ImpressoraConfigController {

    private static final Logger log =
            LoggerFactory.getLogger(ImpressoraConfigController.class);

    private final ImpressoraConfig config;

    public ImpressoraConfigController(ImpressoraConfig config) {
        this.config = config;
    }

    // =========================================================
    // CONSULTAR CONFIGURACAO
    // =========================================================

    @GetMapping("/config")
    public Map<String, Object> atual() {
        synchronized (config) {
            return montarResposta();
        }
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

    // =========================================================
    // SALVAR CONFIGURACAO
    // =========================================================

    @PostMapping("/config")
    public ResponseEntity<?> salvar(
            @RequestBody Map<String, Object> corpo) {

        synchronized (config) {

            String modoAnterior = config.getModo();
            String nomeAnterior = config.getNome();
            String ipAnterior = config.getIp();
            Integer portaAnterior = config.getPorta();
            Integer larguraAnterior = config.getLarguraBobina();

            try {

                String modo = texto(corpo, "modo");

                if (modo == null || modo.isBlank()) {
                    throw new IllegalArgumentException(
                            "Informe o modo de impressao."
                    );
                }

                String nome = corpo.containsKey("nome")
                        ? texto(corpo, "nome")
                        : nomeAnterior;

                String ip = corpo.containsKey("ip")
                        ? texto(corpo, "ip")
                        : ipAnterior;

                Integer porta = numero(
                        corpo, "porta", portaAnterior
                );

                Integer largura = numero(
                        corpo, "larguraBobina", larguraAnterior
                );

                config.setModo(modo);
                config.setNome(nome);
                config.setIp(ip);
                config.setPorta(porta);
                config.setLarguraBobina(largura);

                config.validarConfiguracao();
                config.salvar();

                Map<String, Object> resposta = montarResposta();

                resposta.put(
                        "mensagem",
                        "Configuracao salva com sucesso."
                );

                return ResponseEntity.ok(resposta);

            } catch (IllegalArgumentException e) {

                restaurar(
                        modoAnterior,
                        nomeAnterior,
                        ipAnterior,
                        portaAnterior,
                        larguraAnterior
                );

                return ResponseEntity.badRequest().body(
                        Map.of(
                                "erro",
                                e.getMessage() == null
                                        ? "Configuracao invalida."
                                        : e.getMessage()
                        )
                );

            } catch (IOException e) {

                restaurar(
                        modoAnterior,
                        nomeAnterior,
                        ipAnterior,
                        portaAnterior,
                        larguraAnterior
                );

                log.error(
                        "Falha ao salvar configuracao da impressora.",
                        e
                );

                return ResponseEntity.internalServerError().body(
                        Map.of(
                                "erro",
                                "Nao foi possivel salvar a configuracao."
                        )
                );
            }
        }
    }

    // =========================================================
    // RESTAURAR CONFIGURACAO ANTERIOR
    // =========================================================

    private void restaurar(
            String modo,
            String nome,
            String ip,
            Integer porta,
            Integer largura) {

        config.setModo(modo);
        config.setNome(nome);
        config.setIp(ip);
        config.setPorta(porta);
        config.setLarguraBobina(largura);
    }

    // =========================================================
    // RESPOSTA PADRONIZADA
    // =========================================================

    private Map<String, Object> montarResposta() {

        Map<String, Object> resposta = new LinkedHashMap<>();

        resposta.put(
                "modo",
                config.getModo().toUpperCase(Locale.ROOT)
        );

        resposta.put("nome", config.getNome());
        resposta.put("ip", config.getIp());
        resposta.put("porta", config.getPorta());
        resposta.put("larguraBobina", config.getLarguraBobina());
        resposta.put(
                "larguraCaracteres",
                config.getLarguraCaracteres()
        );

        return resposta;
    }

    // =========================================================
    // VALIDACAO DOS CAMPOS
    // =========================================================

    private String texto(
            Map<String, Object> corpo,
            String chave) {

        Object valor = corpo.get(chave);

        if (valor == null) {
            return null;
        }

        if (!(valor instanceof String)) {
            throw new IllegalArgumentException(
                    "Campo invalido: " + chave
            );
        }

        return ((String) valor).trim();
    }

    private Integer numero(
            Map<String, Object> corpo,
            String chave,
            Integer padrao) {

        if (!corpo.containsKey(chave)) {
            return padrao;
        }

        Object valor = corpo.get(chave);

        if (valor == null) {
            return padrao;
        }

        try {
            return Integer.valueOf(
                    String.valueOf(valor).trim()
            );

        } catch (NumberFormatException e) {

            throw new IllegalArgumentException(
                    "Valor numerico invalido: " + chave
            );
        }
    }
}