package br.com.pizzariapdv.model;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "item_sabores")
public class ItemSabor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "item_pedido_id", nullable = false)
    @JsonBackReference
    private ItemPedido itemPedido;

    @Column(name = "sabor_id", nullable = false)
    private Long saborId;

    /** 1.0 = pizza inteira · 0.5 = meio a meio · 0.33 = três sabores */
    @Column(nullable = false, precision = 4, scale = 2)
    private BigDecimal fracao = BigDecimal.ONE;

    @PrePersist
    public void prePersist() {
        if (fracao == null) fracao = BigDecimal.ONE;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public ItemPedido getItemPedido() { return itemPedido; }
    public void setItemPedido(ItemPedido itemPedido) { this.itemPedido = itemPedido; }

    public Long getSaborId() { return saborId; }
    public void setSaborId(Long saborId) { this.saborId = saborId; }

    public BigDecimal getFracao() { return fracao; }
    public void setFracao(BigDecimal fracao) { this.fracao = fracao; }
}
