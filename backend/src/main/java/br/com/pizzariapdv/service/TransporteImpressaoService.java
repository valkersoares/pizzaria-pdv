package br.com.pizzariapdv.service;

import org.springframework.stereotype.Service;

import javax.print.Doc;
import javax.print.DocFlavor;
import javax.print.DocPrintJob;
import javax.print.PrintService;
import javax.print.PrintServiceLookup;
import javax.print.SimpleDoc;
import javax.print.attribute.HashPrintRequestAttributeSet;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.charset.Charset;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Locale;

@Service
public class TransporteImpressaoService {

    private static final int TIMEOUT_CONEXAO = 3000;
    // ESC/POS Epson: tabela 2 (PC850). Validar no modelo instalado.
    private static final Charset CODIFICACAO = Charset.forName("IBM850");
    private static final byte[] TABELA_CARACTERES = {0x1B, 0x74, 0x02};

    private static final byte[] ESC_INIT = {
            0x1B, 0x40
    };

    private static final byte[] ALINHAR_ESQUERDA = {
            0x1B, 0x61, 0x00
    };

    private static final byte[] AVANCAR = {
            0x0A, 0x0A, 0x0A, 0x0A
    };

    private static final byte[] CORTAR = {
            0x1D, 0x56, 0x42, 0x00
    };

    // =====================================================
    // RESULTADO DO ENVIO
    // =====================================================

    public enum EstadoEnvio {
        ENVIADO,
        FALHA,
        INCERTO
    }

    public record ResultadoEnvio(
            EstadoEnvio estado,
            String destino,
            String mensagem) {
    }

    // =====================================================
    // ENVIO CENTRALIZADO
    // =====================================================

    public ResultadoEnvio enviar(
            Long impressaoId,
            Long empresaId,
            String conteudo,
            String modo,
            String nome,
            String ip,
            Integer porta,
            Integer quantidadeVias) {
        return enviar(impressaoId, empresaId, conteudo, modo, nome, ip,
                porta, quantidadeVias, true);
    }

    public ResultadoEnvio enviar(
            Long impressaoId, Long empresaId, String conteudo,
            String modo, String nome, String ip, Integer porta,
            Integer quantidadeVias, boolean corteAutomatico) {

        if (impressaoId == null || impressaoId <= 0
                || empresaId == null || empresaId <= 0) {

            return falha(null, "Identificacao invalida.");
        }

        if (conteudo == null || conteudo.isBlank()) {
            return falha(null, "Documento vazio.");
        }

        String modoFinal = modo == null
                ? "ARQUIVO"
                : modo.trim().toUpperCase(Locale.ROOT);

        int vias = quantidadeVias == null
                ? 1
                : quantidadeVias;

        if (vias < 1 || vias > 5) {
            return falha(null, "Quantidade de vias invalida.");
        }

        return switch (modoFinal) {

            case "USB" ->
                    imprimirUsb(conteudo, nome, vias, corteAutomatico);

            case "REDE" ->
                    imprimirRede(conteudo, ip, porta, vias, corteAutomatico);

            case "ARQUIVO" ->
                    salvarArquivo(
                            impressaoId,
                            empresaId,
                            conteudo,
                            vias);

            default ->
                    falha(null, "Modo de impressao invalido.");
        };
    }

    // =====================================================
    // IMPRESSAO USB
    // =====================================================

    private ResultadoEnvio imprimirUsb(
            String conteudo,
            String nome,
            int vias, boolean corteAutomatico) {

        if (nome == null || nome.isBlank()) {
            return falha(null, "Impressora USB nao configurada.");
        }

        boolean envioIniciado = false;

        try {

            PrintService impressora = null;

            for (PrintService disponivel :
                    PrintServiceLookup.lookupPrintServices(
                            null, null)) {

                if (disponivel.getName()
                        .equalsIgnoreCase(nome)) {

                    impressora = disponivel;
                    break;
                }
            }

            if (impressora == null) {

                return falha(
                        nome,
                        "Impressora nao encontrada.");
            }

            DocFlavor formato =
                    DocFlavor.BYTE_ARRAY.AUTOSENSE;

            if (!impressora.isDocFlavorSupported(formato)) {

                return falha(
                        nome,
                        "Formato de impressao nao suportado.");
            }

            byte[] dados = montarBytes(conteudo, vias, corteAutomatico);

            DocPrintJob trabalho =
                    impressora.createPrintJob();

            Doc documento = new SimpleDoc(
                    dados,
                    formato,
                    null);

            envioIniciado = true;

            trabalho.print(
                    documento,
                    new HashPrintRequestAttributeSet());

            return enviado(
                    nome,
                    "Documento enviado ao spooler.");

        } catch (Exception e) {

            return envioIniciado
                    ? incerto(nome, mensagemErro(e))
                    : falha(nome, mensagemErro(e));
        }
    }

    // =====================================================
    // IMPRESSAO POR REDE
    // =====================================================

    private ResultadoEnvio imprimirRede(
            String conteudo,
            String ip,
            Integer porta,
            int vias, boolean corteAutomatico) {

        if (ip == null || ip.isBlank()) {
            return falha(null, "IP nao configurado.");
        }

        int portaFinal = porta == null
                ? 9100
                : porta;

        if (portaFinal < 1 || portaFinal > 65535) {
            return falha(ip, "Porta invalida.");
        }

        String destino = ip + ":" + portaFinal;

        boolean envioIniciado = false;

        try (Socket socket = new Socket()) {

            byte[] dados = montarBytes(conteudo, vias, corteAutomatico);

            socket.connect(
                    new InetSocketAddress(ip, portaFinal),
                    TIMEOUT_CONEXAO);

            OutputStream saida =
                    socket.getOutputStream();

            envioIniciado = true;

            saida.write(dados);
            saida.flush();

            return enviado(
                    destino,
                    "Documento enviado pela rede.");

        } catch (Exception e) {

            return envioIniciado
                    ? incerto(destino, mensagemErro(e))
                    : falha(destino, mensagemErro(e));
        }
    }

    // =====================================================
    // MODO ARQUIVO
    // =====================================================

    private ResultadoEnvio salvarArquivo(
            Long impressaoId,
            Long empresaId,
            String conteudo,
            int vias) {

        Path destino = null;

        boolean gravacaoIniciada = false;

        try {

            Path pasta = Path.of(
                    "cupons",
                    "empresa-" + empresaId);

            Files.createDirectories(pasta);

            destino = pasta.resolve(
                    "impressao-" + impressaoId + ".txt");

            StringBuilder documento =
                    new StringBuilder();

            for (int via = 1; via <= vias; via++) {

                if (vias > 1) {

                    documento.append("VIA ")
                            .append(via)
                            .append(" DE ")
                            .append(vias)
                            .append("\n\n");
                }

                documento.append(conteudo)
                        .append("\n\n");
            }

            String texto = documento.toString();

            if (Files.exists(destino)) {

                String existente = Files.readString(
                        destino,
                        StandardCharsets.UTF_8);

                if (existente.equals(texto)) {

                    return enviado(
                            destino.toString(),
                            "Documento ja salvo.");
                }

                return incerto(
                        destino.toString(),
                        "Arquivo existente com conteudo diferente.");
            }

            gravacaoIniciada = true;

            Files.writeString(
                    destino,
                    texto,
                    StandardCharsets.UTF_8,
                    StandardOpenOption.CREATE_NEW,
                    StandardOpenOption.WRITE);

            return enviado(
                    destino.toString(),
                    "Documento salvo em arquivo.");

        } catch (Exception e) {

            String local = destino == null
                    ? null
                    : destino.toString();

            return gravacaoIniciada
                    ? incerto(local, mensagemErro(e))
                    : falha(local, mensagemErro(e));
        }
    }

    // =====================================================
    // COMANDOS ESC/POS
    // =====================================================

    private byte[] montarBytes(
            String conteudo,
            int vias, boolean corteAutomatico) {

        ByteArrayOutputStream saida =
                new ByteArrayOutputStream();

        for (int via = 1; via <= vias; via++) {

            saida.writeBytes(ESC_INIT);

            saida.writeBytes(ALINHAR_ESQUERDA);
            saida.writeBytes(TABELA_CARACTERES);

            if (vias > 1) {

                String identificacao =
                        "VIA " + via + " DE " + vias + "\n\n";

                saida.writeBytes(
                        identificacao.getBytes(CODIFICACAO));
            }

            saida.writeBytes(
                    conteudo.replace("\r\n", "\n").replace('\r', '\n')
                            .replace('\t', ' ')
                            .replaceAll("[\\p{Cc}&&[^\n]]", "")
                            .getBytes(CODIFICACAO));

            saida.writeBytes(AVANCAR);

            if (corteAutomatico) {
                saida.writeBytes(CORTAR);
            }
        }

        return saida.toByteArray();
    }

    // =====================================================
    // RESULTADOS PADRONIZADOS
    // =====================================================

    private ResultadoEnvio enviado(
            String destino,
            String mensagem) {

        return new ResultadoEnvio(
                EstadoEnvio.ENVIADO,
                destino,
                mensagem);
    }

    private ResultadoEnvio falha(
            String destino,
            String mensagem) {

        return new ResultadoEnvio(
                EstadoEnvio.FALHA,
                destino,
                mensagem);
    }

    private ResultadoEnvio incerto(
            String destino,
            String mensagem) {

        return new ResultadoEnvio(
                EstadoEnvio.INCERTO,
                destino,
                mensagem);
    }

    private String mensagemErro(Exception e) {

        return e.getMessage() == null
                ? e.getClass().getSimpleName()
                : e.getMessage();
    }
}