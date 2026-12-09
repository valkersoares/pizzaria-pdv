package br.com.pizzariapdv.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Locale;

@Entity
@Table(name = "movimentacoes_caixa")
public class MovimentacaoCaixa {

    // =====================================================
    // IDENTIFICACAO
    // =====================================================

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long empresaId;

    @Column(name = "usuario_id")
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long usuarioId;

    // =====================================================
    // CONTROLE DO TURNO DE CAIXA
    // =====================================================

    /**
     * Identificador da movimentacao de abertura
     * que representa o turno de caixa.
     *
     * A propria abertura nao precisa referenciar
     * outro registro.
     *
     * Registros historicos podem permanecer sem turno.
     */
    @Column(name = "turno_caixa_id")
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long turnoCaixaId;

    // =====================================================
    // DADOS DA MOVIMENTACAO
    // =====================================================

    // ABERTURA / SANGRIA / SUPRIMENTO / VENDA / FECHAMENTO

    @Column(nullable = false, length = 20)
    private String tipo;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal valor = BigDecimal.ZERO;

    private String descricao;

    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm;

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

        if (criadoEm == null) {

            criadoEm = LocalDateTime.now();
        }

        if (valor == null) {

            valor = BigDecimal.ZERO;
        }

        validarMovimentacao();
    }

    @PreUpdate
    public void preUpdate() {

        validarMovimentacao();
    }

    // =====================================================
    // NORMALIZACAO MONETARIA
    // =====================================================

    private BigDecimal normalizarValor(BigDecimal valor) {

        if (valor == null) {

            throw new IllegalStateException(
                "Valor da movimentacao nao informado."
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
                "O valor deve possuir no maximo duas casas decimais."
            );
        }

        if (normalizado.abs().compareTo(VALOR_MAXIMO) > 0) {

            throw new IllegalStateException(
                "O valor excede o limite monetario permitido."
            );
        }

        return normalizado;
    }

    // =====================================================
    // VALIDACOES DA MOVIMENTACAO
    // =====================================================

    private void validarMovimentacao() {

        // -------------------------------------------------
        // EMPRESA
        // -------------------------------------------------

        if (empresaId == null || empresaId <= 0) {

            throw new IllegalStateException(
                "Movimentacao sem empresa valida."
            );
        }

        // -------------------------------------------------
        // OPERADOR
        // -------------------------------------------------

        if (usuarioId != null && usuarioId <= 0) {

            throw new IllegalStateException(
                "Identificador do operador invalido."
            );
        }

        // -------------------------------------------------
        // TIPO DA MOVIMENTACAO
        // -------------------------------------------------

        if (tipo == null || tipo.isBlank()) {

            throw new IllegalStateException(
                "Tipo da movimentacao nao informado."
            );
        }

        tipo = tipo.trim().toUpperCase(Locale.ROOT);

        switch (tipo) {

            case "ABERTURA":
            case "SANGRIA":
            case "SUPRIMENTO":
            case "VENDA":
            case "FECHAMENTO":
                break;

            default:

                throw new IllegalStateException(
                    "Tipo de movimentacao de caixa invalido."
                );
        }

        // -------------------------------------------------
        // VALOR FINANCEIRO
        // -------------------------------------------------

        valor = normalizarValor(valor);

        if (valor.signum() < 0) {

            throw new IllegalStateException(
                "O valor da movimentacao nao pode ser negativo."
            );
        }

        if (("SANGRIA".equals(tipo)
                || "SUPRIMENTO".equals(tipo))
                && valor.signum() <= 0) {

            throw new IllegalStateException(
                "Sangrias e suprimentos devem possuir valor positivo."
            );
        }

        // -------------------------------------------------
        // TURNO DE CAIXA
        // -------------------------------------------------

        if (turnoCaixaId != null) {

            if (turnoCaixaId <= 0) {

                throw new IllegalStateException(
                    "Identificador do turno de caixa invalido."
                );
            }

            if ("ABERTURA".equals(tipo)) {

                throw new IllegalStateException(
                    "Uma abertura nao pode pertencer a outro turno."
                );
            }

            if (turnoCaixaId.equals(id)) {

                throw new IllegalStateException(
                    "Uma movimentacao nao pode referenciar a si mesma."
                );
            }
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

    public String getTipo() {

        return tipo;
    }

    public void setTipo(String tipo) {

        this.tipo = tipo;
    }

    public BigDecimal getValor() {

        return valor;
    }

    public void setValor(BigDecimal valor) {

        this.valor = valor;
    }

    public String getDescricao() {

        return descricao;
    }

    public void setDescricao(String descricao) {

        this.descricao = descricao;
    }

    public LocalDateTime getCriadoEm() {

        return criadoEm;
    }

    public void setCriadoEm(LocalDateTime criadoEm) {

        this.criadoEm = criadoEm;
    }
}