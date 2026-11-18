package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.config.ImpressoraConfig;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Configuracao da impressora pela tela.
 *
 * GET  /api/impressora/config            -> o que esta configurado agora
 * GET  /api/impressora/disponiveis       -> impressoras instaladas no Windows
 * POST /api/impressora/config            -> salva a escolha
 * GET  /api/impressora/teste             -> imprime um cupom de teste
 */
@RestController
@RequestMapping("/api/impressora")
public class ImpressoraConfigController {

    private final ImpressoraConfig config;

    public ImpressoraConfigController(ImpressoraConfig config) {
        this.config = config;
    }

    // -----------------------------------------------------------------
    @GetMapping("/config")
    public Map<String, Object> atual() {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("modo", config.getModo());
        r.put("nome", config.getNome());
        r.put("ip", config.getIp());
        r.put("porta", config.getPorta() == null ? 9100 : config.getPorta());
        return r;
    }

    /**
     * Lista as impressoras instaladas no Windows.
     * Usa o comando do proprio Windows, entao funciona com qualquer marca.
     */
    @GetMapping("/disponiveis")
    public Map<String, Object> disponiveis() {
        List<String> nomes = new ArrayList<>();
        String erro = null;

        try {
            ProcessBuilder pb = new ProcessBuilder(
                    "powershell", "-NoProfile", "-Command",
                    "Get-Printer | Select-Object -ExpandProperty Name");
            pb.redirectErrorStream(true);
            Process p = pb.start();

            try (BufferedReader br = new BufferedReader(
                    new InputStreamReader(p.getInputStream(), Charset.defaultCharset()))) {
                String linha;
                while ((linha = br.readLine()) != null) {
                    String nome = linha.trim();
                    if (!nome.isEmpty()) {
                        nomes.add(nome);
                    }
                }
            }
            p.waitFor();
        } catch (Exception e) {
            erro = "Nao foi possivel listar as impressoras: " + e.getMessage();
        }

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("impressoras", nomes);
        if (erro != null) r.put("erro", erro);
        r.put("total", nomes.size());
        return r;
    }

    /**
     * Salva a escolha.
     * Corpo: { "modo": "USB", "nome": "EPSON TM-T20X-II Receipt", "ip": "", "porta": 9100 }
     */
    @PostMapping("/config")
    public ResponseEntity<?> salvar(@RequestBody Map<String, Object> corpo) {
        try {
            String modo = texto(corpo, "modo");
            String nome = texto(corpo, "nome");
            String ip = texto(corpo, "ip");
            Integer porta = numero(corpo, "porta");

            if (modo == null || modo.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("erro", "Informe o modo."));
            }
            if ("USB".equalsIgnoreCase(modo) && (nome == null || nome.isEmpty())) {
                return ResponseEntity.badRequest().body(Map.of("erro", "Escolha uma impressora da lista."));
            }
            if ("REDE".equalsIgnoreCase(modo) && (ip == null || ip.isEmpty())) {
                return ResponseEntity.badRequest().body(Map.of("erro", "Informe o IP da impressora."));
            }

            config.setModo(modo.toUpperCase());
            config.setNome(nome == null ? "" : nome);
            config.setIp(ip == null ? "" : ip);
            config.setPorta(porta == null ? 9100 : porta);
            config.salvar();

            Map<String, Object> r = new LinkedHashMap<>();
            r.put("mensagem", "Configuracao salva.");
            r.put("modo", config.getModo());
            r.put("nome", config.getNome());
            r.put("ip", config.getIp());
            r.put("porta", config.getPorta());
            return ResponseEntity.ok(r);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    // -----------------------------------------------------------------
    private String texto(Map<String, Object> c, String chave) {
        Object v = c.get(chave);
        return v == null ? null : String.valueOf(v);
    }

    private Integer numero(Map<String, Object> c, String chave) {
        Object v = c.get(chave);
        if (v == null) return null;
        try {
            return Integer.valueOf(String.valueOf(v));
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
