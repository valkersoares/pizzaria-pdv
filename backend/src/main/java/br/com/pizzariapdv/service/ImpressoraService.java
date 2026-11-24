package br.com.pizzariapdv.service;

import br.com.pizzariapdv.config.ImpressoraConfig;
import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.print.PrintService;
import javax.print.PrintServiceLookup;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Monta o cupom em texto e envia para a impressora termica.
 *
 * Modos suportados (configurados pela tela de impressora):
 *   USB    -> envia pela impressora do Windows (spooler)
 *   REDE   -> envia por socket TCP na porta 9100 (padrao ESC/POS)
 *   ARQUIVO-> grava o cupom em .txt na pasta cupons/
 *
 * Se a impressora nao responder, o cupom vira arquivo em vez de
 * derrubar a venda.
 *
 * A configuracao vem da classe ImpressoraConfig, que guarda a escolha
 * feita na tela em config/impressora.json.
 */
@Service
public class ImpressoraService {

    private static final Logger log = LoggerFactory.getLogger(ImpressoraService.class);

    private static final int LARGURA = 48;

    // Comandos ESC/POS
    private static final byte[] ESC_INIT       = {0x1B, 0x40};
    private static final byte[] NEGRITO_ON     = {0x1B, 0x45, 0x01};
    private static final byte[] NEGRITO_OFF    = {0x1B, 0x45, 0x00};
    private static final byte[] CENTRALIZA     = {0x1B, 0x61, 0x01};
    private static final byte[] ESQUERDA       = {0x1B, 0x61, 0x00};
    private static final byte[] CORTAR          = {0x1D, 0x56, 0x42, 0x00};
    private static final byte[] AVANCAR        = {0x0A, 0x0A, 0x0A, 0x0A};

    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final SaborRepository saborRepository;
    private final TamanhoRepository tamanhoRepository;
    private final AdicionalRepository adicionalRepository;
    private final ClienteRepository clienteRepository;
    private final EmpresaRepository empresaRepository;
    private final ImpressoraConfig config;

    public ImpressoraService(PedidoRepository pedidoRepository,
                             ProdutoRepository produtoRepository,
                             SaborRepository saborRepository,
                             TamanhoRepository tamanhoRepository,
                             AdicionalRepository adicionalRepository,
                             ClienteRepository clienteRepository,
                             EmpresaRepository empresaRepository,
                             ImpressoraConfig config) {
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.saborRepository = saborRepository;
        this.tamanhoRepository = tamanhoRepository;
        this.adicionalRepository = adicionalRepository;
        this.clienteRepository = clienteRepository;
        this.empresaRepository = empresaRepository;
        this.config = config;
    }

    // =================================================================
    // MONTAGEM DO CUPOM
    // =================================================================

    /** Monta o cupom do pedido em texto simples (sem comandos ESC/POS). */
    public String montarCupom(Long pedidoId) {
        Pedido pedido = pedidoRepository.findById(pedidoId)
                .orElseThrow(() -> new IllegalArgumentException("Pedido nao encontrado: " + pedidoId));

        StringBuilder t = new StringBuilder();

        String empresa = "Pizzaria do Bairro";
        if (pedido.getEmpresaId() != null) {
            Empresa e = empresaRepository.findById(pedido.getEmpresaId()).orElse(null);
            if (e != null && e.getNome() != null) {
                empresa = e.getNome();
            }
        }

        t.append(centro(empresa)).append("\n");
        t.append(centro("PIZZARIA PDV PRO")).append("\n");
        t.append(repetir('=', LARGURA)).append("\n");

        String quando = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        t.append("PEDIDO N. ").append(pedido.getId())
         .append(espacosAte(("PEDIDO N. " + pedido.getId()).length(), LARGURA - quando.length() - 1))
         .append(quando).append("\n");

        String tipo = pedido.getTipo() == null ? "MESA" : pedido.getTipo();
        String tipoBonito = "BALCAO".equalsIgnoreCase(tipo) ? "Balcao" : "Mesa";
        t.append("Tipo: ").append(tipoBonito).append("\n");

        if (pedido.getMesaId() != null) {
            t.append("Mesa: ").append(pedido.getMesaId()).append("\n");
        }
     // Nome digitado na hora (balcao), sem cadastro
        if (pedido.getClienteNome() != null && !pedido.getClienteNome().isBlank()) {
            t.append("Cliente: ").append(pedido.getClienteNome()).append("\n");
        }

        if (pedido.getClienteId() != null) {
            Cliente c = clienteRepository.findById(pedido.getClienteId()).orElse(null);
            if (c != null && c.getNome() != null) {
                t.append("Cliente: ").append(c.getNome()).append("\n");
            }
        }
        t.append(repetir('-', LARGURA)).append("\n");

        // itens
        List<ItemPedido> itens = pedido.getItens();
        if (itens != null) {
            for (ItemPedido item : itens) {
                String nome = "Item";
                if (item.getProdutoId() != null) {
                    Produto p = produtoRepository.findById(item.getProdutoId()).orElse(null);
                    if (p != null && p.getNome() != null) nome = p.getNome();
                }

                String tamanho = "";
                if (item.getTamanhoId() != null) {
                    Tamanho tam = tamanhoRepository.findById(item.getTamanhoId()).orElse(null);
                    if (tam != null && tam.getNome() != null) tamanho = " (" + tam.getNome() + ")";
                }

                int qtd = item.getQuantidade() == null ? 1 : item.getQuantidade();
                String valor = dinheiro(item.getTotal());

                String esquerda = qtd + "x " + nome + tamanho;
                t.append(esquerda)
                 .append(espacosAte(esquerda.length(), LARGURA - valor.length()))
                 .append(valor).append("\n");

                if (item.getObservacao() != null && !item.getObservacao().isBlank()) {
                    t.append("   Obs: ").append(item.getObservacao()).append("\n");
                }
            }
        }

        t.append(repetir('-', LARGURA)).append("\n");

        t.append("Subtotal")
         .append(espacosAte("Subtotal".length(), LARGURA - dinheiro(pedido.getSubtotal()).length()))
         .append(dinheiro(pedido.getSubtotal())).append("\n");

        if (pedido.getTaxaEntrega() != null && pedido.getTaxaEntrega().doubleValue() > 0) {
            String v = dinheiro(pedido.getTaxaEntrega());
            t.append("Taxa de entrega")
             .append(espacosAte("Taxa de entrega".length(), LARGURA - v.length()))
             .append(v).append("\n");
        }
        if (pedido.getDesconto() != null && pedido.getDesconto().doubleValue() > 0) {
            String v = dinheiro(pedido.getDesconto());
            t.append("Desconto")
             .append(espacosAte("Desconto".length(), LARGURA - v.length()))
             .append("-").append(v).append("\n");
        }

        t.append(repetir('=', LARGURA)).append("\n");
        String total = dinheiro(pedido.getTotal());
        t.append("TOTAL")
         .append(espacosAte("TOTAL".length(), LARGURA - total.length()))
         .append(total).append("\n");
        t.append(repetir('=', LARGURA)).append("\n");

        if (pedido.getObservacao() != null && !pedido.getObservacao().isBlank()) {
            t.append("Obs: ").append(pedido.getObservacao()).append("\n");
            t.append(repetir('-', LARGURA)).append("\n");
        }

        t.append(centro("Obrigado pela preferencia!")).append("\n");
        t.append(centro("Volte sempre")).append("\n");
        t.append("\n\n\n");

        return t.toString();
    }

    // =================================================================
    // IMPRESSAO
    // =================================================================

    /** Imprime o cupom do pedido conforme a configuracao salva. */
    public String imprimir(Long pedidoId) {
        String cupom = montarCupom(pedidoId);
        String modo = config.getModo() == null ? "arquivo" : config.getModo().toUpperCase();

        switch (modo) {
            case "USB":
                return imprimirWindows(cupom);
            case "REDE":
                return imprimirRede(cupom);
            default:
                return salvarArquivo(cupom);
        }
    }

    /** Cupom de teste, sem precisar de pedido. */
    public String imprimirTeste() {
        StringBuilder t = new StringBuilder();
        t.append(centro("PIZZARIA PDV PRO")).append("\n");
        t.append(repetir('=', LARGURA)).append("\n");
        t.append(centro("TESTE DE IMPRESSAO")).append("\n");
        t.append(repetir('-', LARGURA)).append("\n");
        String quando = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss"));
        t.append("Data: ").append(quando).append("\n");
        t.append("Modo: ").append(config.getModo()).append("\n");
        t.append("Impressora: ").append(config.getNome() == null || config.getNome().isEmpty()
                ? "(nao escolhida)" : config.getNome()).append("\n");
        t.append(repetir('-', LARGURA)).append("\n");
        t.append(centro("Se voce esta lendo isto,")).append("\n");
        t.append(centro("a impressora esta funcionando.")).append("\n");
        t.append(repetir('=', LARGURA)).append("\n");
        t.append("\n\n\n");

        String cupom = t.toString();
        String modo = config.getModo() == null ? "arquivo" : config.getModo().toUpperCase();

        switch (modo) {
            case "USB":
                return imprimirWindows(cupom);
            case "REDE":
                return imprimirRede(cupom);
            default:
                return salvarArquivo(cupom);
        }
    }

    // -----------------------------------------------------------------
    // USB -> spooler do Windows
    // -----------------------------------------------------------------
    private String imprimirWindows(String cupom) {
        String nome = config.getNome();
        if (nome == null || nome.isEmpty()) {
            return "Nenhuma impressora escolhida. Cupom salvo: " + salvarArquivo(cupom);
        }

        PrintService escolhida = null;
        for (PrintService ps : PrintServiceLookup.lookupPrintServices(null, null)) {
            if (ps.getName().equalsIgnoreCase(nome)) {
                escolhida = ps;
                break;
            }
        }

        if (escolhida == null) {
            return "Impressora \"" + nome + "\" nao encontrada no Windows. Cupom salvo: "
                    + salvarArquivo(cupom);
        }

        try {
            javax.print.DocPrintJob job = escolhida.createPrintJob();
            byte[] dados = montarBytes(cupom);

            javax.print.attribute.PrintRequestAttributeSet atributos =
                    new javax.print.attribute.HashPrintRequestAttributeSet();
            javax.print.Doc doc = new javax.print.SimpleDoc(
                    new java.io.ByteArrayInputStream(dados),
                    javax.print.DocFlavor.BYTE_ARRAY.AUTOSENSE, null);
            job.print(doc, atributos);

            log.info("Cupom enviado para a impressora do Windows: {}", nome);
            return "Cupom enviado para \"" + nome + "\".";
        } catch (Exception e) {
            log.warn("Falha ao imprimir em {}: {}", nome, e.getMessage());
            return "Falha em \"" + nome + "\": " + e.getMessage() + ". Cupom salvo: " + salvarArquivo(cupom);
        }
    }

    // -----------------------------------------------------------------
    // REDE -> socket TCP 9100
    // -----------------------------------------------------------------
    private String imprimirRede(String cupom) {
        String ip = config.getIp();
        int porta = config.getPorta() == null ? 9100 : config.getPorta();

        if (ip == null || ip.isEmpty()) {
            return "IP da impressora nao informado. Cupom salvo: " + salvarArquivo(cupom);
        }

        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(ip, porta), 3000);
            OutputStream out = socket.getOutputStream();
            out.write(montarBytes(cupom));
            out.flush();
            log.info("Cupom enviado por rede para {}:{}", ip, porta);
            return "Cupom enviado para " + ip + ":" + porta + ".";
        } catch (Exception e) {
            log.warn("Falha na impressora de rede {}:{} - {}", ip, porta, e.getMessage());
            return "Falha em " + ip + ":" + porta + ": " + e.getMessage()
                    + ". Cupom salvo: " + salvarArquivo(cupom);
        }
    }

    // -----------------------------------------------------------------
    // ARQUIVO
    // -----------------------------------------------------------------
    private String salvarArquivo(String cupom) {
        try {
            Path pasta = Paths.get("cupons");
            Files.createDirectories(pasta);
            String nome = "cupom-" + System.currentTimeMillis() + ".txt";
            Path destino = pasta.resolve(nome);
            Files.writeString(destino, cupom, StandardCharsets.UTF_8);
            log.info("Cupom salvo em {}", destino.toAbsolutePath());
            return "Modo arquivo: cupom salvo em " + destino.toAbsolutePath();
        } catch (Exception e) {
            log.error("Nao foi possivel salvar o cupom: {}", e.getMessage());
            return "Nao foi possivel salvar o cupom: " + e.getMessage();
        }
    }

    // -----------------------------------------------------------------
    private byte[] montarBytes(String cupom) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            out.write(ESC_INIT);
            out.write(CENTRALIZA);
            out.write(repetirCc("=", LARGURA).getBytes(StandardCharsets.UTF_8));
            out.write(0x0A);
            out.write(ESQUERDA);

            out.write(cupom.getBytes(StandardCharsets.UTF_8));

            out.write(AVANCAR);
            out.write(CORTAR);
        } catch (Exception e) {
            log.warn("Erro ao montar os comandos ESC/POS: {}", e.getMessage());
        }
        return out.toByteArray();
    }

    private String repetirCc(String s, int n) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n; i++) b.append(s);
        return b.toString();
    }

    // -----------------------------------------------------------------
    private String centro(String texto) {
        if (texto == null) return "";
        if (texto.length() >= LARGURA) return texto;
        int espaco = (LARGURA - texto.length()) / 2;
        return espacos(espaco) + texto;
    }

    private String repetir(char c, int n) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n; i++) b.append(c);
        return b.toString();
    }

    private String espacos(int n) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n; i++) b.append(' ');
        return b.toString();
    }

    /** Espacos para empurrar o proximo texto ate a coluna indicada. */
    private String espacosAte(int tamanhoAtual, int coluna) {
        int n = coluna - tamanhoAtual;
        return n > 0 ? espacos(n) : " ";
    }

    private String dinheiro(java.math.BigDecimal v) {
        if (v == null) v = java.math.BigDecimal.ZERO;
        return "R$ " + v.setScale(2, java.math.RoundingMode.HALF_UP).toString().replace('.', ',');
    }
}
