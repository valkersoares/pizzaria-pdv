package br.com.pizzariapdv.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Component
public class ImpressoraConfig {

    private static final Logger log =
            LoggerFactory.getLogger(ImpressoraConfig.class);

    private static final Path ARQUIVO =
            Paths.get("config", "impressora.json");

    private static final Set<String> MODOS =
            Set.of("arquivo", "usb", "rede");

    private final ObjectMapper mapper = new ObjectMapper();

    private String modo = "arquivo";
    private String nome = "";
    private String ip = "";
    private Integer porta = 9100;
    private Integer larguraBobina = 80;

    @PostConstruct
    public synchronized void carregar() {

        if (!Files.exists(ARQUIVO)) {
            return;
        }

        try {
            JsonNode json = mapper.readTree(ARQUIVO.toFile());

            if (json == null || !json.isObject()) {
                throw new IllegalArgumentException(
                        "Configuracao invalida."
                );
            }

            String novoModo = normalizarModo(
                    json.path("modo").asText("arquivo")
            );

            String novoNome = normalizarTexto(
                    json.path("nome").asText(""), 250
            );

            String novoIp = normalizarTexto(
                    json.path("ip").asText(""), 253
            );

            Integer novaPorta = validarPorta(
                    json.path("porta").asInt(9100)
            );

            Integer novaLargura = validarLargura(
                    json.path("larguraBobina").asInt(80)
            );

            modo = novoModo;
            nome = novoNome;
            ip = novoIp;
            porta = novaPorta;
            larguraBobina = novaLargura;

            log.info(
                    "Configuracao da impressora carregada: modo={}, bobina={}mm",
                    modo, larguraBobina
            );

        } catch (IOException | IllegalArgumentException e) {
            log.error(
                    "Falha ao carregar configuracao da impressora.",
                    e
            );
        }
    }

    public synchronized void salvar() throws IOException {

        validarConfiguracao();

        Path pasta = ARQUIVO.toAbsolutePath().getParent();

        Files.createDirectories(pasta);

        Map<String, Object> dados = new LinkedHashMap<>();

        dados.put("modo", modo);
        dados.put("nome", nome);
        dados.put("ip", ip);
        dados.put("porta", porta);
        dados.put("larguraBobina", larguraBobina);

        Path temporario = Files.createTempFile(
                pasta, "impressora-", ".tmp"
        );

        try {
            mapper.writerWithDefaultPrettyPrinter()
                    .writeValue(temporario.toFile(), dados);

            try {
                Files.move(
                        temporario,
                        ARQUIVO.toAbsolutePath(),
                        StandardCopyOption.REPLACE_EXISTING,
                        StandardCopyOption.ATOMIC_MOVE
                );

            } catch (AtomicMoveNotSupportedException e) {

                Files.move(
                        temporario,
                        ARQUIVO.toAbsolutePath(),
                        StandardCopyOption.REPLACE_EXISTING
                );
            }

            log.info("Configuracao da impressora salva.");

        } finally {
            Files.deleteIfExists(temporario);
        }
    }

    public synchronized void validarConfiguracao() {

        normalizarModo(modo);
        validarPorta(porta);
        validarLargura(larguraBobina);

        if ("usb".equals(modo) && nome.isBlank()) {
            throw new IllegalArgumentException(
                    "Selecione uma impressora USB."
            );
        }

        if ("rede".equals(modo) && !enderecoValido(ip)) {
            throw new IllegalArgumentException(
                    "Informe um endereco IPv4 valido."
            );
        }
    }

    private static String normalizarModo(String valor) {

        String resultado = valor == null
                ? "arquivo"
                : valor.trim().toLowerCase(Locale.ROOT);

        if (!MODOS.contains(resultado)) {
            throw new IllegalArgumentException(
                    "Modo de impressao invalido."
            );
        }

        return resultado;
    }

    private static String normalizarTexto(
            String valor, int limite) {

        String resultado = valor == null
                ? ""
                : valor.trim();

        if (resultado.length() > limite) {
            throw new IllegalArgumentException(
                    "Valor excede o tamanho permitido."
            );
        }

        if (resultado.chars().anyMatch(Character::isISOControl)) {
            throw new IllegalArgumentException(
                    "Valor contem caracteres invalidos."
            );
        }

        return resultado;
    }

    private static Integer validarPorta(Integer valor) {

        if (valor == null) {
            return 9100;
        }

        if (valor < 1 || valor > 65535) {
            throw new IllegalArgumentException(
                    "A porta deve estar entre 1 e 65535."
            );
        }

        return valor;
    }

    private static Integer validarLargura(Integer valor) {

        if (valor == null) {
            return 80;
        }

        if (valor != 58 && valor != 80) {
            throw new IllegalArgumentException(
                    "A bobina deve possuir 58 ou 80 mm."
            );
        }

        return valor;
    }

    private static boolean enderecoValido(String endereco) {

        if (endereco == null || endereco.isBlank()) {
            return false;
        }

        String[] partes = endereco.split("\\.", -1);

        if (partes.length != 4) {
            return false;
        }

        for (String parte : partes) {

            if (!parte.matches("[0-9]{1,3}")) {
                return false;
            }

            if (Integer.parseInt(parte) > 255) {
                return false;
            }
        }

        return true;
    }

    public synchronized String getModo() {
        return modo;
    }

    public synchronized void setModo(String modo) {
        this.modo = normalizarModo(modo);
    }

    public synchronized String getNome() {
        return nome;
    }

    public synchronized void setNome(String nome) {
        this.nome = normalizarTexto(nome, 250);
    }

    public synchronized String getIp() {
        return ip;
    }

    public synchronized void setIp(String ip) {
        this.ip = normalizarTexto(ip, 253);
    }

    public synchronized Integer getPorta() {
        return porta;
    }

    public synchronized void setPorta(Integer porta) {
        this.porta = validarPorta(porta);
    }

    public synchronized Integer getLarguraBobina() {
        return larguraBobina;
    }

    public synchronized void setLarguraBobina(
            Integer larguraBobina) {

        this.larguraBobina = validarLargura(larguraBobina);
    }

    public synchronized int getLarguraCaracteres() {
        return larguraBobina == 58 ? 32 : 48;
    }
}