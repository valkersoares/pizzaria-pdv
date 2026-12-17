package br.com.pizzariapdv.service;

import java.io.ByteArrayOutputStream;
import java.nio.charset.Charset;

final class CupomEscPos {
    private CupomEscPos() {}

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

    static byte[] montarBytes(
            String conteudo,
            int vias, boolean corteAutomatico) {

        ByteArrayOutputStream saida =
                new ByteArrayOutputStream();

        byte[] documento = conteudo.replace("\r\n", "\n").replace('\r', '\n')
                            .replace('\t', ' ')
                            .replaceAll("[\\p{Cc}&&[^\n]]", "")
                            .getBytes(CODIFICACAO);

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

            saida.writeBytes(documento);

            saida.writeBytes(AVANCAR);

            if (corteAutomatico) {
                saida.writeBytes(CORTAR);
            }
        }

        return saida.toByteArray();
    }

}
