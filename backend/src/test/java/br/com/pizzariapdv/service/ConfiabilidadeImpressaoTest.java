package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.ConfiguracaoImpressao;
import br.com.pizzariapdv.model.FilaImpressao;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static br.com.pizzariapdv.service.TransporteImpressaoService.EstadoEnvio.*;

class ConfiabilidadeImpressaoTest {
    @TempDir Path pasta;

    @Test void gravaArquivosSeparadosPorEmpresa() throws Exception {
        var transporte = new TransporteImpressaoService(pasta.toString());
        assertEquals(ENVIADO, transporte.enviar(7L, 1L, "Pedido A", "arquivo", null, null, null, 1).estado());
        assertEquals(ENVIADO, transporte.enviar(7L, 2L, "Pedido B", "arquivo", null, null, null, 1).estado());
        assertEquals("Pedido A\n\n", Files.readString(pasta.resolve("empresa-1/impressao-7.txt")));
        assertEquals("Pedido B\n\n", Files.readString(pasta.resolve("empresa-2/impressao-7.txt")));
    }

    @Test void reenvioIdenticoNaoDuplicaCupom() throws Exception {
        var transporte = new TransporteImpressaoService(pasta.toString());
        assertEquals(ENVIADO, transporte.enviar(7L, 1L, "Pedido", "arquivo", null, null, null, 1).estado());
        assertEquals(ENVIADO, transporte.enviar(7L, 1L, "Pedido", "arquivo", null, null, null, 1).estado());
        try (var arquivos = Files.list(pasta.resolve("empresa-1"))) { assertEquals(1L, arquivos.count()); }
    }

    @Test void arquivoDiferenteNuncaSobrescrito() throws Exception {
        var transporte = new TransporteImpressaoService(pasta.toString());
        transporte.enviar(7L, 1L, "Original", "arquivo", null, null, null, 1);
        assertEquals(INCERTO, transporte.enviar(7L, 1L, "Alterado", "arquivo", null, null, null, 1).estado());
        assertEquals("Original\n\n", Files.readString(pasta.resolve("empresa-1/impressao-7.txt")));
    }

    @Test void destinoInvalidoNaoGravaDocumento() throws Exception {
        var transporte = new TransporteImpressaoService(pasta.toString());
        assertEquals(FALHA, transporte.enviar(7L, 1L, "Pedido", "arquivo", null, null, null, 6).estado());
        try (var arquivos = Files.list(pasta)) { assertEquals(0L, arquivos.count()); }
    }

    @Test void erroAmbiguoDeTransporteNaoViraReenvioAutomatico() {
        var processamento = mock(ProcessamentoImpressaoService.class);
        var transporte = mock(TransporteImpressaoService.class);
        var configuracoes = mock(ConfiguracaoImpressaoService.class);
        var item = new FilaImpressao();
        item.setId(7L); item.setEmpresaId(1L); item.setTentativas(1);
        item.setSetor("COZINHA"); item.setConteudo("Pedido"); item.setQuantidadeVias(1);
        var config = new ConfiguracaoImpressao();
        config.setAtivo(true); config.setModo("REDE"); config.setIp("127.0.0.1");
        config.setPorta(9100); config.setCorteAutomatico(true);
        when(processamento.reservarProxima()).thenReturn(Optional.of(item), Optional.empty());
        when(configuracoes.resolver(1L, "COZINHA")).thenReturn(config);
        when(transporte.enviar(7L, 1L, "Pedido", "REDE", config.getNomeImpressora(), "127.0.0.1", 9100, 1, true))
                .thenThrow(new IllegalStateException("envio interrompido"));
        new ExecutorImpressaoService(processamento, transporte, configuracoes).processarFila();
        verify(processamento).registrarIncerto(7L, 1L, 1, "envio interrompido");
        verify(processamento, never()).registrarFalha(anyLong(), anyLong(), anyInt(), anyString());
        verify(processamento, never()).registrarEnviado(anyLong(), anyLong(), anyInt(), anyString());
    }
}
