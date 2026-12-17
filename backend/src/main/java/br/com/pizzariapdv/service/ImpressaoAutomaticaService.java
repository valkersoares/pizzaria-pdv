package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.ConfiguracaoImpressao;
import br.com.pizzariapdv.model.Pedido;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import br.com.pizzariapdv.model.ItemPedido;

@Service
public class ImpressaoAutomaticaService {

    private final FilaImpressaoService fila;
    private final ConfiguracaoImpressaoService configuracoes;
    private final ImpressoraService impressora;

    public ImpressaoAutomaticaService(
            FilaImpressaoService fila,
            ConfiguracaoImpressaoService configuracoes,
            ImpressoraService impressora) {

        this.fila = fila;
        this.configuracoes = configuracoes;
        this.impressora = impressora;
    }

    // =====================================================
    // NOVO PEDIDO
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarNovoPedido(Pedido pedido) {

        validarPedido(pedido);

        Long empresaId = pedido.getEmpresaId();
        Long pedidoId = pedido.getId();

        ConfiguracaoImpressao cozinha =
                configuracoes.resolver(empresaId, "COZINHA");

        if (cozinha.permiteImpressaoAutomatica()) {

            registrar(
                    pedido,
                    cozinha,
                    "COMANDA_COZINHA",
                    "COZINHA",
                    "PEDIDO:" + pedidoId + ":COZINHA:INICIAL",
                    impressora.montarCupomCozinha(pedidoId),
                    1);
        }

        ConfiguracaoImpressao caixa =
                configuracoes.resolver(empresaId, "CAIXA");

        if (caixa.permiteImpressaoAutomatica()) {

            String conteudo =
                    "COMPROVANTE DE PEDIDO\n"
                    + "NAO COMPROVA PAGAMENTO\n\n"
                    + impressora.montarCupom(pedidoId);

            registrar(
                    pedido,
                    caixa,
                    "COMPROVANTE_PEDIDO",
                    "CAIXA",
                    "PEDIDO:" + pedidoId + ":COMPROVANTE:INICIAL",
                    conteudo,
                    2);
        }
    }

    // =====================================================
    // VIA DE ENTREGA
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarNovoItem(Pedido pedido, ItemPedido item) {
        registrarAlteracao(pedido, item, null);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarCancelamentoItem(Pedido pedido, ItemPedido item, String motivo) {
        registrarAlteracao(pedido, item, motivo == null || motivo.isBlank() ? "Nao informado" : motivo.trim());
    }

    private void registrarAlteracao(Pedido pedido, ItemPedido item, String motivo) {
        validarPedido(pedido);
        if (item == null || item.getId() == null || item.getId() <= 0
                || item.getPedido() == null || !pedido.getId().equals(item.getPedido().getId())
                || !pedido.getEmpresaId().equals(item.getPedido().getEmpresaId())) {
            throw new IllegalArgumentException("Item invalido para impressao.");
        }
        ConfiguracaoImpressao cozinha = configuracoes.resolver(pedido.getEmpresaId(), "COZINHA");
        if (!cozinha.permiteImpressaoAutomatica()) return;

        boolean cancelado = motivo != null;
        String chave = "PEDIDO:" + pedido.getId() + ":ITEM:" + item.getId()
                + (cancelado ? ":CANCELAMENTO" : ":COZINHA");
        registrar(pedido, cozinha, cancelado ? "CANCELAMENTO_ITEM" : "COMANDA_COZINHA",
                "COZINHA", chave, impressora.montarAlteracaoCozinha(pedido, item, motivo), 1);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarDespacho(Pedido pedido) {

        validarPedido(pedido);

        if (!"DELIVERY".equals(pedido.getTipo())) {
            return;
        }

        ConfiguracaoImpressao delivery =
                configuracoes.resolver(
                        pedido.getEmpresaId(),
                        "DELIVERY");

        if (!delivery.permiteImpressaoAutomatica()) {
            return;
        }

        registrar(
                pedido,
                delivery,
                "VIA_ENTREGA",
                "DELIVERY",
                "PEDIDO:" + pedido.getId() + ":DESPACHO",
                impressora.montarViaEntrega(pedido.getId()),
                2);
    }

    // =====================================================
    // DOCUMENTOS OPERACIONAIS
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrarDocumento(
            Pedido pedido,
            String tipoDocumento,
            String setor,
            String chave,
            String conteudo,
            int prioridade) {

        validarPedido(pedido);

        ConfiguracaoImpressao configuracao =
                configuracoes.resolver(
                        pedido.getEmpresaId(),
                        setor);

        if (!configuracao.permiteImpressaoAutomatica()) {
            return;
        }

        registrar(
                pedido,
                configuracao,
                tipoDocumento,
                setor,
                chave,
                conteudo,
                prioridade);
    }

    // =====================================================
    // REGISTRAR NA FILA
    // =====================================================

    private void registrar(
            Pedido pedido,
            ConfiguracaoImpressao configuracao,
            String tipoDocumento,
            String setor,
            String chave,
            String conteudo,
            int prioridade) {

        fila.registrar(
                pedido.getEmpresaId(),
                pedido.getId(),
                tipoDocumento,
                setor,
                chave,
                ajustarLargura(
                        conteudo,
                        configuracao.getLarguraCaracteres()),
                prioridade,
                configuracao.getQuantidadeVias());
    }

    // =====================================================
    // AJUSTAR LARGURA DA BOBINA
    // =====================================================

    private String ajustarLargura(
            String conteudo,
            int largura) {

        if (conteudo == null || conteudo.isBlank()) {

            throw new IllegalArgumentException(
                    "Documento de impressao vazio.");
        }

        StringBuilder resultado = new StringBuilder();

        String texto = conteudo
                .replace("\r\n", "\n")
                .replace('\r', '\n')
                .replace('\t', ' ');

        for (String linha : texto.split("\n", -1)) {

            String restante = linha
                    .replaceAll("\\p{Cntrl}", "")
                    .stripTrailing();

            if (restante.matches("[-=]{3,}")) {

                resultado.append(
                        String.valueOf(restante.charAt(0))
                                .repeat(largura))
                        .append('\n');

                continue;
            }

            while (restante.length() > largura) {

                int corte = restante.lastIndexOf(
                        ' ',
                        largura);

                if (corte <= 0) {
                    corte = largura;
                }

                resultado.append(
                        restante.substring(0, corte)
                                .stripTrailing())
                        .append('\n');

                restante = restante.substring(corte)
                        .stripLeading();
            }

            resultado.append(restante)
                    .append('\n');
        }

        return resultado.toString();
    }

    // =====================================================
    // VALIDACAO
    // =====================================================

    private void validarPedido(Pedido pedido) {

        if (pedido == null
                || pedido.getId() == null
                || pedido.getEmpresaId() == null
                || pedido.getId() <= 0
                || pedido.getEmpresaId() <= 0) {

            throw new IllegalArgumentException(
                    "Pedido invalido para impressao.");
        }
    }
}