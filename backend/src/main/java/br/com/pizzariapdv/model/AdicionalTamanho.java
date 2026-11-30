package br.com.pizzariapdv.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "adicional_tamanhos",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_adicional_tamanho",
            columnNames = {
                "empresa_id",
                "adicional_id",
                "tamanho_id"
            }
        )
    }
)
public class AdicionalTamanho {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(name = "adicional_id", nullable = false)
    private Long adicionalId;

    @Column(name = "tamanho_id", nullable = false)
    private Long tamanhoId;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal preco = BigDecimal.ZERO;

    @Column(nullable = false)
    private Boolean ativo = true;

    @Column(name = "criado_em", updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    // =====================================================
    // CICLO DE VIDA
    // =====================================================

    @PrePersist
    public void prePersist() {

        aplicarPadroes();

        LocalDateTime agora = LocalDateTime.now();

        if (criadoEm == null) {
            criadoEm = agora;
        }

        atualizadoEm = agora;
    }

    @PreUpdate
    public void preUpdate() {

        aplicarPadroes();

        atualizadoEm = LocalDateTime.now();
    }

    private void aplicarPadroes() {

        if (preco == null) {
            preco = BigDecimal.ZERO;
        }

        if (ativo == null) {
            ativo = true;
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

    public Long getAdicionalId() {
        return adicionalId;
    }

    public void setAdicionalId(Long adicionalId) {
        this.adicionalId = adicionalId;
    }

    public Long getTamanhoId() {
        return tamanhoId;
    }

    public void setTamanhoId(Long tamanhoId) {
        this.tamanhoId = tamanhoId;
    }

    public BigDecimal getPreco() {
        return preco;
    }

    public void setPreco(BigDecimal preco) {
        this.preco = preco;
    }

    public Boolean getAtivo() {
        return ativo;
    }

    public void setAtivo(Boolean ativo) {
        this.ativo = ativo;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public void setCriadoEm(LocalDateTime criadoEm) {
        this.criadoEm = criadoEm;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }

    public void setAtualizadoEm(LocalDateTime atualizadoEm) {
        this.atualizadoEm = atualizadoEm;
    }
}