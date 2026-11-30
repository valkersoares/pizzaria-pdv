package br.com.pizzariapdv.config;

import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * Guarda a configuracao da impressora num arquivo impressora.json,
 * na mesma pasta de onde o sistema roda.
 *
 * Assim a escolha feita na tela sobrevive ao reinicio, sem precisar
 * mexer no application.properties.
 */
@Component
public class ImpressoraConfig {

    private static final Path ARQUIVO = Paths.get("config", "impressora.json");

    // Valores iniciais: o mesmo padrao do application.properties
    private String modo = "arquivo";
    private String nome = "";
    private String ip = "";
    private Integer porta = 9100;

    @PostConstruct
    public void carregar() {
        try {
            if (!Files.exists(ARQUIVO)) {
                return;
            }
            String texto = Files.readString(ARQUIVO, StandardCharsets.UTF_8);
            String m = valor(texto, "modo");
            String n = valor(texto, "nome");
            String i = valor(texto, "ip");
            String p = valor(texto, "porta");

            if (m != null && !m.isEmpty()) modo = m;
            if (n != null) nome = n;
            if (i != null) ip = i;
            if (p != null && !p.isEmpty()) {
                try {
                    porta = Integer.valueOf(p);
                } catch (NumberFormatException ignored) {
                }
            }
        } catch (IOException e) {
            System.err.println("Nao foi possivel ler a configuracao da impressora: " + e.getMessage());
        }
    }

    public void salvar() throws IOException {
        Files.createDirectories(ARQUIVO.getParent());
        String json = "{\n"
                + "  \"modo\": \"" + escapar(modo) + "\",\n"
                + "  \"nome\": \"" + escapar(nome) + "\",\n"
                + "  \"ip\": \"" + escapar(ip) + "\",\n"
                + "  \"porta\": " + (porta == null ? 9100 : porta) + "\n"
                + "}\n";
        Files.writeString(ARQUIVO, json, StandardCharsets.UTF_8);
    }

    /** Le um valor simples do JSON: "chave": "valor" */
    private String valor(String json, String chave) {
        int i = json.indexOf("\"" + chave + "\"");
        if (i < 0) return null;
        int d = json.indexOf(':', i);
        if (d < 0) return null;
        int ini = json.indexOf('"', d + 1);
        if (ini >= 0) {
            int fim = json.indexOf('"', ini + 1);
            if (fim > ini) return json.substring(ini + 1, fim);
        }
        // valor sem aspas (numero)
        int fim = d + 1;
        while (fim < json.length() && "0123456789".indexOf(json.charAt(fim)) >= 0) fim++;
        return json.substring(d + 1, fim).trim();
    }

    private String escapar(String s) {
        return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    public String getModo() { return modo; }
    public void setModo(String modo) { this.modo = modo; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public String getIp() { return ip; }
    public void setIp(String ip) { this.ip = ip; }

    public Integer getPorta() { return porta; }
    public void setPorta(Integer porta) { this.porta = porta; }
}
