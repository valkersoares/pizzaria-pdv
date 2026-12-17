package br.com.pizzariapdv.service;
import br.com.pizzariapdv.config.ImpressoraConfig;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.transaction.annotation.Transactional;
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
@Service
@Transactional(readOnly = true)
public class ImpressoraService {
    private static final Logger log = LoggerFactory.getLogger(ImpressoraService.class);
    private static final byte[] ESC_INIT    = {0x1B, 0x40};
    private static final byte[] NEGRITO_ON  = {0x1B, 0x45, 0x01};
    private static final byte[] NEGRITO_OFF = {0x1B, 0x45, 0x00};
    private static final byte[] CENTRALIZA  = {0x1B, 0x61, 0x01};
    private static final byte[] ESQUERDA    = {0x1B, 0x61, 0x00};
    private static final byte[] CORTAR      = {0x1D, 0x56, 0x42, 0x00};
    private static final byte[] AVANCAR     = {0x0A, 0x0A, 0x0A, 0x0A};
    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final SaborRepository saborRepository;
    private final TamanhoRepository tamanhoRepository;
    private final AdicionalRepository adicionalRepository;
    private final ClienteRepository clienteRepository;
    private final EmpresaRepository empresaRepository;
    private final EntregadorRepository entregadorRepository;
    private final ImpressoraConfig config;
    private final EmpresaAtual empresaAtual;
    private final MesaRepository mesaRepository;
    private final ConfiguracaoImpressaoService configuracoes;
    public ImpressoraService(PedidoRepository pedidoRepository,
                             ProdutoRepository produtoRepository,
                             SaborRepository saborRepository,
                             TamanhoRepository tamanhoRepository,
                             AdicionalRepository adicionalRepository,
                             ClienteRepository clienteRepository,
                             EmpresaRepository empresaRepository,
                             ImpressoraConfig config, EmpresaAtual empresaAtual, EntregadorRepository entregadorRepository,
                             MesaRepository mesaRepository, ConfiguracaoImpressaoService configuracoes) {
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.saborRepository = saborRepository;
        this.tamanhoRepository = tamanhoRepository;
        this.adicionalRepository = adicionalRepository;
        this.clienteRepository = clienteRepository;
        this.empresaRepository = empresaRepository;
        this.config = config;
        this.entregadorRepository = entregadorRepository;
        this.empresaAtual = empresaAtual;
        this.mesaRepository = mesaRepository;
        this.configuracoes = configuracoes;
    }
    // =================================================================
    // CUPOM DO CLIENTE
    // =================================================================
    public String montarCupom(Long pedidoId) {
        return montarCupom(pedidoId, "CAIXA");
    }

    private String montarCupom(Long pedidoId, String setor) {
        final int largura = configuracoes.resolver(empresaAtual.idObrigatorio(), setor).getLarguraCaracteres();
        Pedido pedido = pedidoRepository.findByIdAndEmpresaId(pedidoId, empresaAtual.idObrigatorio())
                .orElseThrow(() -> new IllegalArgumentException("Pedido nao encontrado: " + pedidoId));
        StringBuilder t = new StringBuilder();
        String empresa = "Pizzaria do Bairro";
        if (pedido.getEmpresaId() != null) {
            Empresa e = empresaRepository.findById(pedido.getEmpresaId()).orElse(null);
            if (e != null && e.getNome() != null) {
                empresa = e.getNome();
            }
        }
        t.append(centro(empresa, largura)).append("\n");
        t.append(centro("COMPROVANTE NAO FISCAL", largura)).append("\n");
        t.append(repetir('=', largura)).append("\n");
        LocalDateTime dataVenda = pedido.getFinalizadoEm() != null ? pedido.getFinalizadoEm() : pedido.getCriadoEm();
        String quando = dataVenda == null ? "Data indisponivel" : dataVenda.format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        t.append("PEDIDO N. ").append(pedido.getId())
         .append(espacosAte(("PEDIDO N. " + pedido.getId()).length(), largura - quando.length() - 1))
         .append(quando).append("\n");
        String tipo = pedido.getTipo() == null ? "MESA" : pedido.getTipo();
        String tipoBonito = "BALCAO".equalsIgnoreCase(tipo) ? "Balcao"
                : "DELIVERY".equalsIgnoreCase(tipo) ? "Delivery" : "Mesa";
        t.append("Tipo: ").append(tipoBonito).append("\n");
        if (pedido.getMesaId() != null) {
            t.append("Mesa: ").append(numeroMesa(pedido)).append("\n");
        }
        if (pedido.getClienteNome() != null && !pedido.getClienteNome().isBlank()) {
            t.append("Cliente: ").append(pedido.getClienteNome()).append("\n");
        }
        else if (pedido.getClienteId() != null) {
            Cliente c = clienteRepository.findById(pedido.getClienteId())
                            .filter(registro -> pedido.getEmpresaId().equals(registro.getEmpresaId())).orElse(null);
            if (c != null && c.getNome() != null) {
                t.append("Cliente: ").append(c.getNome()).append("\n");
            }
        }
        if ("DELIVERY".equalsIgnoreCase(tipo)) {
            if (pedido.getClienteTelefone() != null && !pedido.getClienteTelefone().isBlank()) {
                t.append("Telefone: ").append(pedido.getClienteTelefone()).append("\n");
            }
            if (pedido.getEnderecoEntrega() != null && !pedido.getEnderecoEntrega().isBlank()) {
                t.append("Entrega: ").append(pedido.getEnderecoEntrega()).append("\n");
            }
        }
        t.append(repetir('-', largura)).append("\n");
        List<ItemPedido> itens = pedido.getItens();
        if (itens != null) {
            for (ItemPedido item : itens) {
                String nome = "Item";
                if (item.getProdutoId() != null) {
                    Produto p = produtoRepository.findById(item.getProdutoId())
                            .filter(registro -> pedido.getEmpresaId().equals(registro.getEmpresaId())).orElse(null);
                    if (p != null && p.getNome() != null) nome = p.getNome();
                }
                String tamanho = "";
                if (item.getTamanhoId() != null) {
                    Tamanho tam = tamanhoRepository.findById(item.getTamanhoId())
                            .filter(registro -> pedido.getEmpresaId().equals(registro.getEmpresaId())).orElse(null);
                    if (tam != null && tam.getNome() != null) tamanho = " (" + tam.getNome() + ")";
                }
                int qtd = item.getQuantidade() == null ? 1 : item.getQuantidade();
                String valor = dinheiro(item.getTotal());
                String esquerda = qtd + "x " + nome + tamanho;
                t.append(linhaValor(esquerda, valor, largura)).append("\n");
                acrescentarSabores(t, pedido, item);
                if (item.getAdicionais() != null) {
                    for (ItemAdicional ia : item.getAdicionais()) {
                        Adicional ad = adicionalRepository.findById(ia.getAdicionalId())
                            .filter(registro -> pedido.getEmpresaId().equals(registro.getEmpresaId())).orElse(null);
                        t.append("   + ").append(ia.getQuantidade()).append("x ")
                                .append(ad == null ? "Adicional #" + ia.getAdicionalId() : ad.getNome()).append("\n");
                    }
                }
                if (item.getObservacao() != null && !item.getObservacao().isBlank()) {
                    t.append("   Obs: ").append(item.getObservacao()).append("\n");
                }
            }
        }
        t.append(repetir('-', largura)).append("\n");
        t.append("Subtotal")
         .append(espacosAte("Subtotal".length(), largura - dinheiro(pedido.getSubtotal()).length()))
         .append(dinheiro(pedido.getSubtotal())).append("\n");
        if (pedido.getTaxaEntrega() != null && pedido.getTaxaEntrega().doubleValue() > 0) {
            String v = dinheiro(pedido.getTaxaEntrega());
            t.append("Taxa de entrega")
             .append(espacosAte("Taxa de entrega".length(), largura - v.length()))
             .append(v).append("\n");
        }
        if (pedido.getDesconto() != null && pedido.getDesconto().doubleValue() > 0) {
            String v = dinheiro(pedido.getDesconto());
            t.append("Desconto")
             .append(espacosAte("Desconto".length(), largura - v.length() - 1))
             .append("-").append(v).append("\n");
        }
        t.append(repetir('=', largura)).append("\n");
        String total = dinheiro(pedido.getTotal());
        t.append("TOTAL")
         .append(espacosAte("TOTAL".length(), largura - total.length()))
         .append(total).append("\n");
        t.append(repetir('=', largura)).append("\n");
        acrescentarObservacao(t, pedido);
        if (pedido.getPagamentos() != null && !pedido.getPagamentos().isEmpty()) {
            t.append(repetir('-', largura)).append("\n");
            t.append("MOVIMENTOS DE PAGAMENTO\n");
            java.math.BigDecimal liquido = java.math.BigDecimal.ZERO;
            for (Pagamento pagamento : pedido.getPagamentos()) {
                String forma = (pagamento.getPagamentoOriginalId() != null ? "ESTORNO " : "") + pagamento.getForma();
                if (pagamento.getValor() != null) liquido = liquido.add(pagamento.getValor());
                String valor = dinheiro(pagamento.getValor());
                t.append(linhaValor(forma, valor, largura)).append("\n");
                if (pagamento.getTroco() != null && pagamento.getTroco().signum() > 0) {
                    t.append("Troco: ").append(dinheiro(pagamento.getTroco())).append("\n");
                }
            }
            t.append(linhaValor("Total recebido liquido", dinheiro(liquido), largura)).append("\n");
        }
        t.append("Situacao: ").append(pedido.getStatus()).append("\n");
        t.append(centro("Obrigado pela preferencia!", largura)).append("\n");
        t.append(centro("Volte sempre", largura)).append("\n");
        t.append("\n\n\n");
        return ajustarLinhas(t.toString(), largura);
    }
    // =================================================================
    // VIA DA COZINHA
    // =================================================================
    /** Via da cozinha: so o que precisa ser preparado, sem valores. */
    public String montarCupomCozinha(Long pedidoId) {
        final int largura = configuracoes.resolver(empresaAtual.idObrigatorio(), "COZINHA").getLarguraCaracteres();
        Pedido pedido = pedidoRepository.findByIdAndEmpresaId(pedidoId, empresaAtual.idObrigatorio())
                .orElseThrow(() -> new IllegalArgumentException("Pedido nao encontrado: " + pedidoId));
        StringBuilder t = new StringBuilder();
        t.append(centro("COZINHA", largura)).append("\n");
        t.append(repetir('=', largura)).append("\n");
        String quando = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM HH:mm"));
        t.append("PEDIDO N. ").append(pedido.getId())
         .append(espacosAte(("PEDIDO N. " + pedido.getId()).length(), largura - quando.length() - 1))
         .append(quando).append("\n");
        if (pedido.getMesaId() != null) {
            t.append("MESA: ").append(numeroMesa(pedido)).append("\n");
        }
        String tipo = pedido.getTipo() == null ? "MESA" : pedido.getTipo();
        if ("BALCAO".equalsIgnoreCase(tipo)) t.append("BALCAO\n");
        if ("DELIVERY".equalsIgnoreCase(tipo)) t.append("DELIVERY\n");
        if (pedido.getClienteNome() != null && !pedido.getClienteNome().isBlank()) {
            t.append("Cliente: ").append(pedido.getClienteNome()).append("\n");
        }
        t.append(repetir('-', largura)).append("\n");
        if (pedido.getItens() != null) {
            for (ItemPedido item : pedido.getItens()) {
                acrescentarItemCozinha(t, pedido, item);
            }
        }
        t.append(repetir('-', largura)).append("\n");
        acrescentarObservacao(t, pedido);
        t.append(centro("PREPARAR", largura)).append("\n");
        t.append("\n\n\n");
        return ajustarLinhas(t.toString(), largura);
    }
    // =================================================================
    // IMPRESSAO
    // =================================================================
    public String imprimir(Long pedidoId) {
        String cupom = montarCupom(pedidoId);
        return enviar(cupom);
    }
    /** Monta a via da cozinha e envia para a impressora. */
    public String imprimirCozinha(Long pedidoId) {
        String texto = montarCupomCozinha(pedidoId);
        return enviar(texto);
    }
    public String montarViaEntrega(Long pedidoId) {
        Pedido p = pedidoRepository.findByIdAndEmpresaId(pedidoId, empresaAtual.idObrigatorio())
                .orElseThrow(() -> new IllegalArgumentException("Pedido nao encontrado"));
        if (!"DELIVERY".equals(p.getTipo()) || "CANCELADO".equals(p.getStatus()))
            throw new IllegalArgumentException("Pedido indisponivel para entrega");
        int largura = configuracoes.resolver(p.getEmpresaId(), "DELIVERY").getLarguraCaracteres();
        String entregador = p.getEntregadorId() == null ? "Nao atribuido / equipe propria" :
                entregadorRepository.findByIdAndEmpresaId(p.getEntregadorId(), p.getEmpresaId())
                        .map(Entregador::getNome).orElse("Nao identificado");
        String texto = centro("VIA DE ENTREGA", largura) + "\n" +
                "Entregador: " + entregador + "\n" + repetir('=', largura) + "\n" + montarCupom(pedidoId, "DELIVERY");
        return ajustarLinhas(texto, largura);
    }
    public String imprimirEntrega(Long pedidoId) {
        return enviar(montarViaEntrega(pedidoId));
    }
    /** Cupom de teste, sem precisar de pedido. */
    public String imprimirTeste() {
        final int largura = config.getLarguraCaracteres();
        StringBuilder t = new StringBuilder();
        t.append(centro("SISTEMA PDV", largura)).append("\n");
        t.append(repetir('=', largura)).append("\n");
        t.append(centro("TESTE DE IMPRESSAO", largura)).append("\n");
        t.append(repetir('-', largura)).append("\n");
        String quando = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss"));
        t.append("Data: ").append(quando).append("\n");
        t.append("Modo: ").append(config.getModo()).append("\n");
        t.append("Impressora: ").append(config.getNome() == null || config.getNome().isEmpty()
                ? "(nao escolhida)" : config.getNome()).append("\n");
        t.append(repetir('-', largura)).append("\n");
        t.append(centro("Se voce esta lendo isto,", largura)).append("\n");
        t.append(centro("a impressora esta funcionando.", largura)).append("\n");
        t.append(repetir('=', largura)).append("\n");
        t.append("\n\n\n");
        return enviar(ajustarLinhas(t.toString(), largura));
    }
    /** Envia um texto pronto conforme a configuracao salva. */
    public String enviar(String texto) {
        String modo = config.getModo() == null ? "ARQUIVO" : config.getModo().toUpperCase();
        switch (modo) {
            case "USB":
                return imprimirWindows(texto);
            case "REDE":
                return imprimirRede(texto);
            default:
                return salvarArquivo(texto);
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
                    dados,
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
            String nome = "cupom-" + java.util.UUID.randomUUID() + ".txt";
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
            out.write(ESQUERDA);
            out.write(cupom.getBytes(StandardCharsets.UTF_8));
            out.write(AVANCAR);
            out.write(CORTAR);
        } catch (Exception e) {
            log.warn("Erro ao montar os comandos ESC/POS: {}", e.getMessage());
        }
        return out.toByteArray();
    }
    private String numeroMesa(Pedido pedido) {
        return mesaRepository.findById(pedido.getMesaId())
                .filter(m -> pedido.getEmpresaId().equals(m.getEmpresaId()))
                .map(m -> String.valueOf(m.getNumero()))
                .orElse("ID " + pedido.getMesaId());
    }

    private void acrescentarItemCozinha(StringBuilder t, Pedido pedido, ItemPedido item) {
        String nome = item.getProdutoId() == null ? "Item" : "Produto #" + item.getProdutoId();
        if (item.getProdutoId() != null) {
            Produto p = produtoRepository.findById(item.getProdutoId())
                    .filter(registro -> pedido.getEmpresaId().equals(registro.getEmpresaId())).orElse(null);
            if (p != null && p.getNome() != null) nome = p.getNome();
        }
        String tamanho = "";
        if (item.getTamanhoId() != null) {
            Tamanho tam = tamanhoRepository.findById(item.getTamanhoId())
                    .filter(registro -> pedido.getEmpresaId().equals(registro.getEmpresaId())).orElse(null);
            if (tam != null && tam.getNome() != null) tamanho = " (" + tam.getNome() + ")";
        }
        int qtd = item.getQuantidade() == null ? 1 : item.getQuantidade();
        t.append(qtd).append("x ").append(nome).append(tamanho).append("\n");
        acrescentarSabores(t, pedido, item);
        if (item.getAdicionais() != null) {
            for (ItemAdicional ia : item.getAdicionais()) {
                Adicional ad = adicionalRepository.findById(ia.getAdicionalId())
                    .filter(registro -> pedido.getEmpresaId().equals(registro.getEmpresaId())).orElse(null);
                t.append("   + ").append(ia.getQuantidade()).append("x ")
                        .append(ad == null ? "Adicional #" + ia.getAdicionalId() : ad.getNome()).append("\n");
            }
        }
        if (item.getObservacao() != null && !item.getObservacao().isBlank()) {
            t.append("   OBS: ").append(item.getObservacao()).append("\n");
        }
        t.append("\n");
    }

    String montarAlteracaoCozinha(Pedido pedido, ItemPedido item, String motivo) {
        boolean cancelado = motivo != null;
        StringBuilder t = new StringBuilder();
        t.append(cancelado ? "COZINHA - CANCELAMENTO DE ITEM" : "COZINHA - NOVO ITEM").append("\n");
        t.append("================================\n");
        t.append("PEDIDO N. ").append(pedido.getId()).append(" / ITEM ").append(item.getId()).append("\n");
        t.append("TIPO: ").append(pedido.getTipo()).append("\n");
        if (pedido.getMesaId() != null) t.append("MESA: ").append(numeroMesa(pedido)).append("\n");
        t.append(LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM HH:mm"))).append("\n");
        if (cancelado) t.append("NAO PREPARAR ESTE ITEM\nMOTIVO: ").append(motivo).append("\n");
        t.append("--------------------------------\n");
        acrescentarItemCozinha(t, pedido, item);
        t.append(cancelado ? "ITEM CANCELADO" : "PREPARAR SOMENTE ESTE LANCAMENTO").append("\n");
        return t.append("================================\n").toString();
    }

    private void acrescentarSabores(StringBuilder t, Pedido pedido, ItemPedido item) {
        if (item.getSabores() == null) return;
        for (ItemSabor registro : item.getSabores()) {
            String nome = saborRepository.findById(registro.getSaborId())
                    .filter(s -> pedido.getEmpresaId().equals(s.getEmpresaId()))
                    .map(Sabor::getNome).orElse("Sabor #" + registro.getSaborId());
            t.append("   Sabor: ").append(nome);
            if (registro.getFracao() != null) {
                t.append(" (").append(registro.getFracao().multiply(java.math.BigDecimal.valueOf(100))
                        .stripTrailingZeros().toPlainString()).append("%)");
            }
            t.append('\n');
        }
    }

    private void acrescentarObservacao(StringBuilder t, Pedido pedido) {
        if (pedido.getObservacao() == null) return;
        for (String linha : pedido.getObservacao().split("\\R")) {
            // O controlador acrescenta historico interno com data ISO entre colchetes.
            if (linha.stripLeading().matches("\\[\\d{4}-\\d{2}-\\d{2}T.*")) continue;
            if (!linha.isBlank()) t.append("Obs: ").append(linha).append('\n');
        }
    }

    private String linhaValor(String rotulo, String valor, int largura) {
        if (rotulo.length() + valor.length() + 1 <= largura) {
            return rotulo + espacos(largura - rotulo.length() - valor.length()) + valor;
        }
        return rotulo + "\n" + espacos(Math.max(0, largura - valor.length())) + valor;
    }
    private String ajustarLinhas(String texto, int largura) {
        StringBuilder resultado = new StringBuilder();
        String[] linhas = texto.split("\n", -1);
        for (int i = 0; i < linhas.length; i++) {
            String linha = linhas[i].replaceAll("[\\p{Cntrl}]", " ");
            while (linha.length() > largura) {
                int corte = linha.lastIndexOf(' ', largura);
                if (corte <= 0 || linha.substring(0, corte).isBlank()) corte = largura;
                if (Character.isHighSurrogate(linha.charAt(corte - 1))) corte--;
                resultado.append(linha.substring(0, corte).stripTrailing()).append('\n');
                linha = linha.substring(corte).stripLeading();
            }
            resultado.append(linha);
            if (i < linhas.length - 1) resultado.append('\n');
        }
        return resultado.toString();
    }
    private String centro(String texto, int largura) {
        if (texto == null) return "";
        if (texto.length() >= largura) return texto;
        int espaco = (largura - texto.length()) / 2;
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
    private String espacosAte(int tamanhoAtual, int coluna) {
        int n = coluna - tamanhoAtual;
        return n > 0 ? espacos(n) : " ";
    }
    private String dinheiro(java.math.BigDecimal v) {
        if (v == null) v = java.math.BigDecimal.ZERO;
        return "R$ " + v.setScale(2, java.math.RoundingMode.HALF_UP).toString().replace('.', ',');
    }
}
