package br.com.pizzariapdv.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Index;

@Entity
@Table(
    name = "reservas_estoque",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uq_reservas_estoque_empresa_pedido_produto",
            columnNames = {
                "empresa_id",
                "pedido_id",
                "produto_id"
            }
        )
    },
    indexes = {
        @Index(
            name = "idx_reservas_estoque_empresa_produto",
            columnList = "empresa_id, produto_id"
        )
    }
)
public class ReservaEstoque {

    private static final BigDecimal QUANTIDADE_MAXIMA =
            new BigDecimal("9999999.999");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(
        name = "empresa_id",
        nullable = false,
        updatable = false
    )
    private Long empresaId;

    @Column(
        name = "pedido_id",
        nullable = false,
        updatable = false
    )
    private Long pedidoId;

    @Column(
        name = "produto_id",
        nullable = false,
        updatable = false
    )
    private Long produtoId;

    @Column(
        name = "quantidade",
        nullable = false,
        precision = 10,
        scale = 3
    )
    private BigDecimal quantidade;

    @Column(
        name = "criado_em",
        nullable = false,
        updatable = false
    )
    private LocalDateTime criadoEm;

    @Column(
        name = "atualizado_em",
        nullable = false
    )
    private LocalDateTime atualizadoEm;


    // ==================================================
    // CONSTRUTORES
    // ==================================================

    protected ReservaEstoque() {
    }

    public ReservaEstoque(
            Long empresaId,
            Long pedidoId,
            Long produtoId,
            BigDecimal quantidade) {

        this.empresaId = empresaId;
        this.pedidoId = pedidoId;
        this.produtoId = produtoId;
        this.quantidade = quantidade;

        validarDados();
    }


    // ==================================================
    // CICLO DE VIDA
    // ==================================================

    @PrePersist
    protected void antesDeInserir() {

        validarDados();

        LocalDateTime agora = LocalDateTime.now();

        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    @PreUpdate
    protected void antesDeAtualizar() {

        validarDados();

        this.atualizadoEm = LocalDateTime.now();
    }


    // ==================================================
    // VALIDACOES
    // ==================================================

    private void validarDados() {

        validarIdentificador(
                empresaId,
                "Empresa"
        );

        validarIdentificador(
                pedidoId,
                "Pedido"
        );

        validarIdentificador(
                produtoId,
                "Produto"
        );

        this.quantidade = validarQuantidade(
                this.quantidade
        );
    }

    private static void validarIdentificador(
            Long identificador,
            String campo) {

        if (identificador == null || identificador <= 0) {

            throw new IllegalArgumentException(
                    campo + " invalido para reserva de estoque."
            );
        }
    }

    private static BigDecimal validarQuantidade(
            BigDecimal quantidade) {

        if (quantidade == null) {

            throw new IllegalArgumentException(
                    "A quantidade reservada deve ser informada."
            );
        }

        if (quantidade.compareTo(BigDecimal.ZERO) <= 0) {

            throw new IllegalArgumentException(
                    "A quantidade reservada deve ser maior que zero."
            );
        }

        BigDecimal quantidadeNormalizada;

        try {

            quantidadeNormalizada = quantidade.setScale(
                    3,
                    RoundingMode.UNNECESSARY
            );

        } catch (ArithmeticException e) {

            throw new IllegalArgumentException(
                    "A quantidade reservada deve possuir "
                    + "no maximo tres casas decimais.",
                    e
            );
        }

        if (quantidadeNormalizada.compareTo(
                QUANTIDADE_MAXIMA) > 0) {

            throw new IllegalArgumentException(
                    "A quantidade reservada excede "
                    + "o limite permitido."
            );
        }

        return quantidadeNormalizada;
    }


    // ==================================================
    // GETTERS
    // ==================================================

    public Long getId() {
        return id;
    }

    public Long getEmpresaId() {
        return empresaId;
    }

    public Long getPedidoId() {
        return pedidoId;
    }

    public Long getProdutoId() {
        return produtoId;
    }

    public BigDecimal getQuantidade() {
        return quantidade;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }


    // ==================================================
    // ATUALIZACAO DA RESERVA
    // ==================================================

    public void setQuantidade(BigDecimal quantidade) {

        this.quantidade = validarQuantidade(quantidade);
    }
}