package br.com.pizzariapdv.model;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

@Entity
@Table(name = "pagamentos")
public class Pagamento {

    // =====================================================
    // IDENTIFICACAO
    // =====================================================

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long empresaId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pedido_id", nullable = false)
    @JsonBackReference
    private Pedido pedido;

    // =====================================================
    // RASTREABILIDADE FINANCEIRA
    // =====================================================

    @Column(name = "usuario_id")
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long usuarioId;

    @Column(name = "turno_caixa_id")
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long turnoCaixaId;

    // =====================================================
    // DADOS DO PAGAMENTO
    // =====================================================

    // DINHEIRO / PIX / DEBITO / CREDITO / VOUCHER

    @Column(nullable = false, length = 20)
    private String forma;

    /**
     * Valor liquido aplicado ao pedido.
     *
     * Positivo: recebimento.
     * Negativo: estorno.
     */
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal valor = BigDecimal.ZERO;

    /**
     * Troco entregue ao cliente.
     *
     * Nao deve ser descontado novamente do valor
     * liquido do pagamento.
     */
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal troco = BigDecimal.ZERO;

    @Column(name = "pago_em", nullable = false)
    private LocalDateTime pagoEm;

    // =====================================================
    // CONTROLE DE ESTORNOS
    // =====================================================

    @Column(name = "pagamento_original_id")
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long pagamentoOriginalId;

    @Column(name = "motivo_estorno", length = 500)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String motivoEstorno;

    // =====================================================
    // CONTROLE DE IDEMPOTENCIA
    // =====================================================

    @Column(name = "chave_idempotencia", length = 100)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String chaveIdempotencia;

    @Column(name = "sequencia_operacao")
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Integer sequenciaOperacao;

    // =====================================================
    // CONSTANTES FINANCEIRAS
    // =====================================================

    private static final BigDecimal VALOR_MAXIMO =
        new BigDecimal("99999999.99");

    // =====================================================
    // INICIALIZACAO
    // =====================================================

    @PrePersist
    public void prePersist() {

        if (pagoEm == null) {
            pagoEm = LocalDateTime.now();
        }

        if (troco == null) {
            troco = BigDecimal.ZERO;
        }

        validarDadosFinanceiros();
    }

    @PreUpdate
    public void preUpdate() {

        validarDadosFinanceiros();
    }

    // =====================================================
    // VALIDACAO MONETARIA
    // =====================================================

    private BigDecimal normalizarValor(
        BigDecimal valor,
        String campo
    ) {

        if (valor == null) {
            throw new IllegalStateException(
                campo + " nao informado."
            );
        }

        BigDecimal normalizado;

        try {

            normalizado = valor.setScale(
                2,
                RoundingMode.UNNECESSARY
            );

        } catch (ArithmeticException e) {

            throw new IllegalStateException(
                campo + " deve possuir no maximo duas casas decimais."
            );
        }

        if (normalizado.abs().compareTo(VALOR_MAXIMO) > 0) {

            throw new IllegalStateException(
                campo + " excede o limite monetario permitido."
            );
        }

        return normalizado;
    }

    // =====================================================
    // VALIDACOES FINANCEIRAS
    // =====================================================

    private void validarDadosFinanceiros() {

        // -------------------------------------------------
        // PEDIDO E EMPRESA
        // -------------------------------------------------

        if (pedido == null) {

            throw new IllegalStateException(
                "Pagamento sem pedido vinculado."
            );
        }

        if (pedido.getEmpresaId() == null
                || pedido.getEmpresaId() <= 0) {

            throw new IllegalStateException(
                "Pedido sem empresa valida."
            );
        }

        if (empresaId == null) {

            empresaId = pedido.getEmpresaId();
        }

        if (!empresaId.equals(pedido.getEmpresaId())) {

            throw new IllegalStateException(
                "Pagamento e pedido pertencem a empresas diferentes."
            );
        }

        // -------------------------------------------------
        // FORMA DE PAGAMENTO
        // -------------------------------------------------

        if (forma == null || forma.isBlank()) {

            throw new IllegalStateException(
                "Forma de pagamento nao informada."
            );
        }

        forma = forma.trim().toUpperCase(
            java.util.Locale.ROOT
        );

        switch (forma) {

            case "DINHEIRO":
            case "PIX":
            case "DEBITO":
            case "CREDITO":
            case "VOUCHER":
                break;

            default:

                throw new IllegalStateException(
                    "Forma de pagamento invalida."
                );
        }

        // -------------------------------------------------
        // VALOR E TROCO
        // -------------------------------------------------

        valor = normalizarValor(
            valor,
            "Valor do pagamento"
        );

        troco = normalizarValor(
            troco,
            "Troco"
        );

        if (valor.signum() == 0) {

            throw new IllegalStateException(
                "O valor do pagamento nao pode ser zero."
            );
        }

        if (troco.signum() < 0) {

            throw new IllegalStateException(
                "O troco nao pode ser negativo."
            );
        }

        if (valor.signum() < 0
                && troco.signum() != 0) {

            throw new IllegalStateException(
                "Estornos nao podem possuir troco."
            );
        }

        if (!"DINHEIRO".equals(forma)
                && troco.signum() != 0) {

            throw new IllegalStateException(
                "Somente pagamentos em dinheiro podem possuir troco."
            );
        }

        // -------------------------------------------------
        // IDENTIFICACAO DO OPERADOR
        // -------------------------------------------------

        if (usuarioId != null && usuarioId <= 0) {

            throw new IllegalStateException(
                "Identificador do operador invalido."
            );
        }

        // -------------------------------------------------
        // TURNO DE CAIXA
        // -------------------------------------------------

        if (turnoCaixaId != null && turnoCaixaId <= 0) {

            throw new IllegalStateException(
                "Identificador do turno de caixa invalido."
            );
        }

        // -------------------------------------------------
        // PAGAMENTO ORIGINAL
        // -------------------------------------------------

        if (pagamentoOriginalId != null) {

            if (pagamentoOriginalId <= 0) {

                throw new IllegalStateException(
                    "Identificador do pagamento original invalido."
                );
            }

            if (valor.signum() >= 0) {

                throw new IllegalStateException(
                    "Somente estornos podem referenciar um pagamento original."
                );
            }

            if (pagamentoOriginalId.equals(id)) {

                throw new IllegalStateException(
                    "Um pagamento nao pode referenciar a si mesmo."
                );
            }
        }

        // -------------------------------------------------
        // MOTIVO DO ESTORNO
        // -------------------------------------------------

        if (motivoEstorno != null) {

            motivoEstorno = motivoEstorno.trim();

            if (motivoEstorno.isBlank()) {

                throw new IllegalStateException(
                    "Motivo do estorno invalido."
                );
            }

            if (motivoEstorno.length() > 500) {

                throw new IllegalStateException(
                    "O motivo do estorno deve possuir ate 500 caracteres."
                );
            }

            if (valor.signum() >= 0) {

                throw new IllegalStateException(
                    "Somente estornos podem possuir motivo de estorno."
                );
            }
        }

        // -------------------------------------------------
        // IDEMPOTENCIA
        // -------------------------------------------------

        if (chaveIdempotencia != null) {

            chaveIdempotencia = chaveIdempotencia.trim();

            if (chaveIdempotencia.isBlank()) {

                throw new IllegalStateException(
                    "Chave de idempotencia invalida."
                );
            }

            if (chaveIdempotencia.length() > 100) {

                throw new IllegalStateException(
                    "A chave de idempotencia deve possuir ate 100 caracteres."
                );
            }

            if (sequenciaOperacao == null
                    || sequenciaOperacao < 1) {

                throw new IllegalStateException(
                    "Sequencia da operacao invalida."
                );
            }

        } else if (sequenciaOperacao != null) {

            throw new IllegalStateException(
                "Sequencia informada sem chave de idempotencia."
            );
        }
    }

    // =====================================================
    // GETTERS E SETTERS
    // =====================================================

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getEmpresaId() {
        return empresaId;
    }

    public void setEmpresaId(Long empresaId) {
        this.empresaId = empresaId;
    }

    public Pedido getPedido() {
        return pedido;
    }

    public void setPedido(Pedido pedido) {

        this.pedido = pedido;

        if (pedido != null && empresaId == null) {

            this.empresaId = pedido.getEmpresaId();
        }
    }

    public Long getUsuarioId() {
        return usuarioId;
    }

    public void setUsuarioId(Long usuarioId) {
        this.usuarioId = usuarioId;
    }

    public Long getTurnoCaixaId() {
        return turnoCaixaId;
    }

    public void setTurnoCaixaId(Long turnoCaixaId) {
        this.turnoCaixaId = turnoCaixaId;
    }

    public String getForma() {
        return forma;
    }

    public void setForma(String forma) {
        this.forma = forma;
    }

    public BigDecimal getValor() {
        return valor;
    }

    public void setValor(BigDecimal valor) {
        this.valor = valor;
    }

    public BigDecimal getTroco() {
        return troco;
    }

    public void setTroco(BigDecimal troco) {
        this.troco = troco;
    }

    public LocalDateTime getPagoEm() {
        return pagoEm;
    }

    public void setPagoEm(LocalDateTime pagoEm) {
        this.pagoEm = pagoEm;
    }

    public Long getPagamentoOriginalId() {
        return pagamentoOriginalId;
    }

    public void setPagamentoOriginalId(
        Long pagamentoOriginalId
    ) {
        this.pagamentoOriginalId = pagamentoOriginalId;
    }

    public String getMotivoEstorno() {
        return motivoEstorno;
    }

    public void setMotivoEstorno(String motivoEstorno) {
        this.motivoEstorno = motivoEstorno;
    }

    public String getChaveIdempotencia() {
        return chaveIdempotencia;
    }

    public void setChaveIdempotencia(
        String chaveIdempotencia
    ) {
        this.chaveIdempotencia = chaveIdempotencia;
    }

    public Integer getSequenciaOperacao() {
        return sequenciaOperacao;
    }

    public void setSequenciaOperacao(
        Integer sequenciaOperacao
    ) {
        this.sequenciaOperacao = sequenciaOperacao;
    }
}