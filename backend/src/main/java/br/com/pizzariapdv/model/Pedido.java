package br.com.pizzariapdv.model;

import com.fasterxml.jackson.annotation.JsonManagedReference;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pedidos")
public class Pedido {

    // =====================================================
    // IDENTIFICAÇÃO
    // =====================================================

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(name = "cliente_id")
    private Long clienteId;

    @Column(name = "cliente_nome", length = 120)
    private String clienteNome;

    @Column(name = "cliente_telefone", length = 30)
    private String clienteTelefone;

    @Column(name = "endereco_entrega", length = 500)
    private String enderecoEntrega;

    @Column(name = "mesa_id")
    private Long mesaId;

    @Column(name = "entregador_id")
    private Long entregadorId;

    // =====================================================
    // TIPO E STATUS
    // =====================================================

    // DELIVERY / BALCAO / MESA

    @Column(nullable = false, length = 20)
    private String tipo;

    // ABERTO / EM_PREPARO / PRONTO / EM_ENTREGA
    // FINALIZADO / CANCELADO

    @Column(nullable = false, length = 20)
    private String status = "ABERTO";

    // =====================================================
    // VALORES FINANCEIROS
    // =====================================================

    /**
     * Soma dos valores líquidos dos itens,
     * considerando os descontos individuais.
     */
    @Column(
        nullable = false,
        precision = 10,
        scale = 2
    )
    private BigDecimal subtotal = BigDecimal.ZERO;

    @Column(name = "quantidade_pessoas", nullable = false)
    private Integer quantidadePessoas = 1;

    @Column(name = "taxa_servico_percentual", nullable = false, precision = 5, scale = 2)
    private BigDecimal taxaServicoPercentual = BigDecimal.ZERO;

    @Column(name = "taxa_servico_valor", nullable = false, precision = 10, scale = 2)
    private BigDecimal taxaServicoValor = BigDecimal.ZERO;

    @Column(
        name = "taxa_entrega",
        nullable = false,
        precision = 10,
        scale = 2
    )
    private BigDecimal taxaEntrega = BigDecimal.ZERO;

    /**
     * Desconto geral aplicado ao pedido.
     * Não inclui os descontos individuais dos itens.
     */
    @Column(
        nullable = false,
        precision = 10,
        scale = 2
    )
    private BigDecimal desconto = BigDecimal.ZERO;

    /**
     * Subtotal líquido + taxa de serviço + taxa de entrega - desconto geral.
     */
    @Column(
        nullable = false,
        precision = 10,
        scale = 2
    )
    private BigDecimal total = BigDecimal.ZERO;

    // =====================================================
    // OBSERVAÇÃO
    // =====================================================

    private String observacao;

    // =====================================================
    // CONTROLE DE DATAS
    // =====================================================

    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm;

    @Column(name = "finalizado_em")
    private LocalDateTime finalizadoEm;

    // Controle operacional da entrega ao cliente.

    @Column(name = "entregue_em")
    private LocalDateTime entregueEm;

    @Column(name = "aguardando_envio_desde")
    private LocalDateTime aguardandoEnvioDesde;

    @Column(name = "despachado_em")
    private LocalDateTime despachadoEm;

    // =====================================================
    // RELACIONAMENTOS
    // =====================================================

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

    // =====================================================
    // INICIALIZAÇÃO
    // =====================================================

    @PrePersist
    public void prePersist() {

        if (criadoEm == null) {
            criadoEm = LocalDateTime.now();
        }

        if (status == null || status.isBlank()) {
            status = "ABERTO";
        }

        if (subtotal == null) {
            subtotal = BigDecimal.ZERO;
        }

        if (taxaEntrega == null) {
            taxaEntrega = BigDecimal.ZERO;
        }

        if (desconto == null) {
            desconto = BigDecimal.ZERO;
        }

        if (total == null) {
            total = BigDecimal.ZERO;
        }
        validarValoresFinanceiros();
    }

    @PreUpdate
    public void validarAtualizacao() {
        validarValoresFinanceiros();
    }

    private void validarValoresFinanceiros() {
        if (quantidadePessoas == null || quantidadePessoas < 1) {
            throw new IllegalArgumentException("Quantidade de pessoas deve ser maior ou igual a 1.");
        }
        taxaServicoPercentual = validarPercentual(taxaServicoPercentual);
        taxaServicoValor = validarMoeda(taxaServicoValor);
        subtotal = validarMoeda(subtotal);
        taxaEntrega = validarMoeda(taxaEntrega);
        desconto = validarMoeda(desconto);
        total = validarMoeda(total);
    }

    private BigDecimal validarMoeda(BigDecimal valor) {
        if (valor == null || valor.signum() < 0) {
            throw new IllegalArgumentException("Valor monetario invalido.");
        }
        BigDecimal normalizado = normalizarValor(valor);
        if (normalizado.compareTo(new BigDecimal("99999999.99")) > 0) {
            throw new IllegalArgumentException("Valor monetario acima do limite permitido.");
        }
        return normalizado;
    }

    private BigDecimal validarPercentual(BigDecimal valor) {
        if (valor == null || valor.signum() < 0 || valor.compareTo(new BigDecimal("100")) > 0) {
            throw new IllegalArgumentException("Percentual de servico deve estar entre 0 e 100.");
        }
        return normalizarValor(valor);
    }

    // =====================================================
    // NORMALIZAÇÃO MONETÁRIA
    // =====================================================

    private BigDecimal normalizarValor(BigDecimal valor) {

        return (valor == null ? BigDecimal.ZERO : valor)
            .setScale(2, RoundingMode.HALF_UP);
    }

    // =====================================================
    // SUBTOTAL BRUTO
    // =====================================================

    /**
     * Soma dos valores dos itens antes dos descontos.
     *
     * Campo calculado, não persistido no banco.
     */
    @Transient
    public BigDecimal getSubtotalBruto() {

        BigDecimal soma = BigDecimal.ZERO;

        if (itens != null) {

            for (ItemPedido item : itens) {

                if (item != null) {

                    soma = soma.add(
                        item.getValorBruto()
                    );
                }
            }
        }

        return normalizarValor(soma);
    }

    // =====================================================
    // DESCONTOS INDIVIDUAIS
    // =====================================================

    /**
     * Soma dos descontos individuais dos produtos.
     *
     * Campo calculado, não persistido no banco.
     */
    @Transient
    public BigDecimal getDescontoItens() {

        BigDecimal soma = BigDecimal.ZERO;

        if (itens != null) {

            for (ItemPedido item : itens) {

                if (item != null) {

                    soma = soma.add(
                        normalizarValor(
                            item.getDescontoValor()
                        )
                    );
                }
            }
        }

        return normalizarValor(soma);
    }

    // =====================================================
    // DESCONTO TOTAL
    // =====================================================

    /**
     * Soma dos descontos individuais
     * com o desconto geral do pedido.
     *
     * Utilizado para apresentação financeira.
     */
    @Transient
    public BigDecimal getDescontoTotal() {

        return normalizarValor(
            getDescontoItens()
                .add(normalizarValor(desconto))
        );
    }

    // =====================================================
    // RECALCULAR TOTAIS DO PEDIDO
    // =====================================================

    /**
     * Consolida os valores líquidos dos itens.
     *
     * Os descontos individuais já devem estar
     * aplicados ao total de cada item.
     *
     * Não subtrai novamente os descontos individuais.
     */
    public void recalcularTotais() {

        BigDecimal soma = BigDecimal.ZERO;

        if (itens != null) {

            for (ItemPedido item : itens) {

                if (item != null) {

                    soma = soma.add(
                        normalizarValor(item.getTotal())
                    );
                }
            }
        }

        this.subtotal = normalizarValor(soma);

        BigDecimal taxa = normalizarValor(
            this.taxaEntrega
        );

        BigDecimal descontoGeral = normalizarValor(
            this.desconto
        );

        // Base: consumo liquido dos itens, antes do desconto geral.
        this.taxaServicoPercentual = validarPercentual(this.taxaServicoPercentual);
        this.taxaServicoValor = validarMoeda(this.subtotal
            .multiply(this.taxaServicoPercentual)
            .movePointLeft(2));

        BigDecimal valorFinal = this.subtotal
            .add(this.taxaServicoValor)
            .add(taxa)
            .subtract(descontoGeral);

        this.total = validarMoeda(valorFinal.max(BigDecimal.ZERO));
        validarValoresFinanceiros();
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

    public String getClienteTelefone() {
        return clienteTelefone;
    }

    public void setClienteTelefone(String clienteTelefone) {
        this.clienteTelefone = clienteTelefone;
    }

    public String getEnderecoEntrega() {
        return enderecoEntrega;
    }

    public void setEnderecoEntrega(String enderecoEntrega) {
        this.enderecoEntrega = enderecoEntrega;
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

    public Integer getQuantidadePessoas() {
        return quantidadePessoas;
    }

    public void setQuantidadePessoas(Integer quantidadePessoas) {
        if (quantidadePessoas == null || quantidadePessoas < 1) {
            throw new IllegalArgumentException("Quantidade de pessoas deve ser maior ou igual a 1.");
        }
        this.quantidadePessoas = quantidadePessoas;
    }

    public BigDecimal getTaxaServicoPercentual() {
        return taxaServicoPercentual;
    }

    public void setTaxaServicoPercentual(BigDecimal taxaServicoPercentual) {
        this.taxaServicoPercentual = validarPercentual(taxaServicoPercentual);
    }

    @com.fasterxml.jackson.annotation.JsonProperty(access = com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY)
    public BigDecimal getTaxaServicoValor() {
        return taxaServicoValor;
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

    public void setFinalizadoEm(
        LocalDateTime finalizadoEm
    ) {
        this.finalizadoEm = finalizadoEm;
    }

    // =====================================================
    // CONTROLE DE ENTREGA
    // =====================================================

    public LocalDateTime getAguardandoEnvioDesde() {
        return aguardandoEnvioDesde;
    }

    public void setAguardandoEnvioDesde(LocalDateTime aguardandoEnvioDesde) {
        this.aguardandoEnvioDesde = aguardandoEnvioDesde;
    }

    public LocalDateTime getDespachadoEm() {
        return despachadoEm;
    }

    public void setDespachadoEm(LocalDateTime despachadoEm) {
        this.despachadoEm = despachadoEm;
    }

    public LocalDateTime getEntregueEm() {
        return entregueEm;
    }

    public void setEntregueEm(
        LocalDateTime entregueEm
    ) {
        this.entregueEm = entregueEm;
    }

    // =====================================================
    // ITENS DO PEDIDO
    // =====================================================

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

    // =====================================================
    // PAGAMENTOS
    // =====================================================

    public List<Pagamento> getPagamentos() {
        return pagamentos;
    }

    public void setPagamentos(
        List<Pagamento> pagamentos
    ) {

        this.pagamentos = pagamentos == null
            ? new ArrayList<>()
            : pagamentos;

        for (Pagamento p : this.pagamentos) {
            p.setPedido(this);
        }
        
    }
}
