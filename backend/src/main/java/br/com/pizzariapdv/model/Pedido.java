package br.com.pizzariapdv.model;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pedidos")
public class Pedido {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(name = "cliente_id")
    private Long clienteId;

    @Column(name = "cliente_nome", length = 120)
    private String clienteNome;

    @Column(name = "mesa_id")
    private Long mesaId;

    @Column(name = "entregador_id")
    private Long entregadorId;

    // DELIVERY / BALCAO / MESA
    @Column(nullable = false, length = 20)
    private String tipo;

    // ABERTO / EM_PREPARO / PRONTO / EM_ENTREGA
    // FINALIZADO / CANCELADO
    @Column(nullable = false, length = 20)
    private String status = "ABERTO";

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal subtotal = BigDecimal.ZERO;

    @Column(name = "taxa_entrega", nullable = false,
            precision = 10, scale = 2)
    private BigDecimal taxaEntrega = BigDecimal.ZERO;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal desconto = BigDecimal.ZERO;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    private String observacao;

    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm;

    @Column(name = "finalizado_em")
    private LocalDateTime finalizadoEm;

    // Controle operacional da entrega ao cliente
    @Column(name = "entregue_em")
    private LocalDateTime entregueEm;

    @OneToMany(
            mappedBy = "pedido",
            cascade = CascadeType.ALL,
            orphanRemoval = true
    )
    @JsonManagedReference
    private List<ItemPedido> itens = new ArrayList<>();

    @OneToMany(
            mappedBy = "pedido",
            cascade = CascadeType.ALL,
            orphanRemoval = true
    )
    @JsonManagedReference
    private List<Pagamento> pagamentos = new ArrayList<>();

    @PrePersist
    public void prePersist() {

        if (criadoEm == null)
            criadoEm = LocalDateTime.now();

        if (status == null || status.isBlank())
            status = "ABERTO";

        if (subtotal == null)
            subtotal = BigDecimal.ZERO;

        if (taxaEntrega == null)
            taxaEntrega = BigDecimal.ZERO;

        if (desconto == null)
            desconto = BigDecimal.ZERO;

        if (total == null)
            total = BigDecimal.ZERO;
    }

    /**
     * Recalcula subtotal e total a partir dos itens.
     */
    public void recalcularTotais() {

        BigDecimal soma = BigDecimal.ZERO;

        for (ItemPedido item : itens) {
            if (item.getTotal() != null) {
                soma = soma.add(item.getTotal());
            }
        }

        this.subtotal = soma;

        BigDecimal t = soma
                .add(taxaEntrega == null
                        ? BigDecimal.ZERO
                        : taxaEntrega)
                .subtract(desconto == null
                        ? BigDecimal.ZERO
                        : desconto);

        this.total = t.compareTo(BigDecimal.ZERO) < 0
                ? BigDecimal.ZERO
                : t;
    }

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

    public Long getClienteId() {
        return clienteId;
    }

    public void setClienteId(Long clienteId) {
        this.clienteId = clienteId;
    }

    public String getClienteNome() {
        return clienteNome;
    }

    public void setClienteNome(String clienteNome) {
        this.clienteNome = clienteNome;
    }

    public Long getMesaId() {
        return mesaId;
    }

    public void setMesaId(Long mesaId) {
        this.mesaId = mesaId;
    }

    public Long getEntregadorId() {
        return entregadorId;
    }

    public void setEntregadorId(Long entregadorId) {
        this.entregadorId = entregadorId;
    }

    public String getTipo() {
        return tipo;
    }

    public void setTipo(String tipo) {
        this.tipo = tipo;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public BigDecimal getSubtotal() {
        return subtotal;
    }

    public void setSubtotal(BigDecimal subtotal) {
        this.subtotal = subtotal;
    }

    public BigDecimal getTaxaEntrega() {
        return taxaEntrega;
    }

    public void setTaxaEntrega(BigDecimal taxaEntrega) {
        this.taxaEntrega = taxaEntrega;
    }

    public BigDecimal getDesconto() {
        return desconto;
    }

    public void setDesconto(BigDecimal desconto) {
        this.desconto = desconto;
    }

    public BigDecimal getTotal() {
        return total;
    }

    public void setTotal(BigDecimal total) {
        this.total = total;
    }

    public String getObservacao() {
        return observacao;
    }

    public void setObservacao(String observacao) {
        this.observacao = observacao;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public void setCriadoEm(LocalDateTime criadoEm) {
        this.criadoEm = criadoEm;
    }

    public LocalDateTime getFinalizadoEm() {
        return finalizadoEm;
    }

    public void setFinalizadoEm(LocalDateTime finalizadoEm) {
        this.finalizadoEm = finalizadoEm;
    }

    // Controle de entrega

    public LocalDateTime getEntregueEm() {
        return entregueEm;
    }

    public void setEntregueEm(LocalDateTime entregueEm) {
        this.entregueEm = entregueEm;
    }

    public List<ItemPedido> getItens() {
        return itens;
    }

    public void setItens(List<ItemPedido> itens) {

        this.itens = itens == null
                ? new ArrayList<>()
                : itens;

        for (ItemPedido item : this.itens) {
            item.setPedido(this);
        }
    }

    public List<Pagamento> getPagamentos() {
        return pagamentos;
    }

    public void setPagamentos(List<Pagamento> pagamentos) {

        this.pagamentos = pagamentos == null
                ? new ArrayList<>()
                : pagamentos;

        for (Pagamento p : this.pagamentos) {
            p.setPedido(this);
        }
    }
}