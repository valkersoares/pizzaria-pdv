package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.ConfiguracaoImpressao;
import br.com.pizzariapdv.model.FilaImpressao;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

@Service
public class TesteImpressaoService {

    private final FilaImpressaoService fila;
    private final ConfiguracaoImpressaoService configuracoes;

    public TesteImpressaoService(
            FilaImpressaoService fila,
            ConfiguracaoImpressaoService configuracoes) {

        this.fila = fila;
        this.configuracoes = configuracoes;
    }

    @Transactional
    public FilaImpressao testar(
            Long empresaId,
            String setor) {

        ConfiguracaoImpressao config =
                configuracoes.resolver(empresaId, setor);

        if (!Boolean.TRUE.equals(config.getAtivo())) {
            throw new IllegalArgumentException(
                    "A impressora deste setor esta desativada.");
        }

        int largura = config.getLarguraCaracteres();

        String separador = "=".repeat(largura);

        String data = LocalDateTime.now().format(
                DateTimeFormatter.ofPattern(
                        "dd/MM/yyyy HH:mm:ss"));

        StringBuilder texto = new StringBuilder();

        texto.append(separador).append("\n");
        texto.append("PIZZARIA PDV PRO\n");
        texto.append("TESTE DE IMPRESSAO\n");
        texto.append(separador).append("\n");

        texto.append("SETOR: ")
                .append(setor).append("\n");

        texto.append("CONEXAO: ")
                .append(config.getModo()).append("\n");

        texto.append("BOBINA: ")
                .append(config.getLarguraBobina())
                .append(" mm\n");

        texto.append("DATA: ")
                .append(data).append("\n");

        texto.append(separador).append("\n");

        texto.append("TESTE DE CARACTERES\n");
        texto.append("ABCDEFGHIJKLMNOPQRSTUVWXYZ\n");
        texto.append("abcdefghijklmnopqrstuvwxyz\n");
        texto.append("0123456789\n");
        texto.append("R$ 123,45\n");
        texto.append("Acentos: á é í ó ú ã õ ç\n");

        texto.append(separador).append("\n");
        texto.append("DOCUMENTO DE TESTE\n");
        texto.append("SEM VALOR FISCAL\n");
        texto.append(separador).append("\n");

        return fila.registrar(
                empresaId,
                null,
                "TESTE",
                setor,
                "TESTE:" + setor + ":" + UUID.randomUUID(),
                texto.toString(),
                1,
                config.getQuantidadeVias());
    }
}