package br.com.pizzariapdv.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "configuracoes_impressao",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_config_impressao_empresa_setor",
                        columnNames = {"empresa_id", "setor"}
                )
        }
)
public class ConfiguracaoImpressao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(nullable = false, length = 20)
    private String setor = "GERAL";

    @Column(nullable = false, length = 100)
    private String descricao;

    @Column(nullable = false, length = 20)
    private String modo = "ARQUIVO";

    @Column(name = "nome_impressora", length = 250)
    private String nomeImpressora;

    @Column(length = 45)
    private String ip;

    @Column(nullable = false)
    private Integer porta = 9100;

    @Column(name = "largura_bobina", nullable = false)
    private Integer larguraBobina = 80;

    @Column(name = "quantidade_vias", nullable = false)
    private Integer quantidadeVias = 1;

    @Column(name = "impressao_automatica", nullable = false)
    private Boolean impressaoAutomatica = true;

    @Column(name = "corte_automatico", nullable = false)
    private Boolean corteAutomatico = true;

    @Column(nullable = false)
    private Boolean ativo = true;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    // =====================================================
    // CONSTRUTOR
    // =====================================================

    public ConfiguracaoImpressao() {
    }

    // =====================================================
    // CONTROLE DE CRIACAO
    // =====================================================

    @PrePersist
    public void antesDeSalvar() {

        LocalDateTime agora = LocalDateTime.now();

        if (criadoEm == null) {
            criadoEm = agora;
        }

        atualizadoEm = agora;

        if (setor == null) {
            setor = "GERAL";
        }

        if (modo == null) {
            modo = "ARQUIVO";
        }

        if (porta == null) {
            porta = 9100;
        }

        if (larguraBobina == null) {
            larguraBobina = 80;
        }

        if (quantidadeVias == null) {
            quantidadeVias = 1;
        }

        if (impressaoAutomatica == null) {
            impressaoAutomatica = true;
        }

        if (corteAutomatico == null) {
            corteAutomatico = true;
        }

        if (ativo == null) {
            ativo = true;
        }
    }

    // =====================================================
    // CONTROLE DE ATUALIZACAO
    // =====================================================

    @PreUpdate
    public void antesDeAtualizar() {

        atualizadoEm = LocalDateTime.now();
    }

    // =====================================================
    // LARGURA DO DOCUMENTO
    // =====================================================

    @Transient
    public int getLarguraCaracteres() {

        return Integer.valueOf(58).equals(larguraBobina)
                ? 32
                : 48;
    }

    // =====================================================
    // CONTROLE OPERACIONAL
    // =====================================================

    @Transient
    public boolean permiteImpressaoAutomatica() {

        return Boolean.TRUE.equals(ativo)
                && Boolean.TRUE.equals(impressaoAutomatica);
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

    public String getSetor() {
        return setor;
    }

    public void setSetor(String setor) {
        this.setor = setor;
    }

    public String getDescricao() {
        return descricao;
    }

    public void setDescricao(String descricao) {
        this.descricao = descricao;
    }

    public String getModo() {
        return modo;
    }

    public void setModo(String modo) {
        this.modo = modo;
    }

    public String getNomeImpressora() {
        return nomeImpressora;
    }

    public void setNomeImpressora(String nomeImpressora) {
        this.nomeImpressora = nomeImpressora;
    }

    public String getIp() {
        return ip;
    }

    public void setIp(String ip) {
        this.ip = ip;
    }

    public Integer getPorta() {
        return porta;
    }

    public void setPorta(Integer porta) {
        this.porta = porta;
    }

    public Integer getLarguraBobina() {
        return larguraBobina;
    }

    public void setLarguraBobina(Integer larguraBobina) {
        this.larguraBobina = larguraBobina;
    }

    public Integer getQuantidadeVias() {
        return quantidadeVias;
    }

    public void setQuantidadeVias(Integer quantidadeVias) {
        this.quantidadeVias = quantidadeVias;
    }

    public Boolean getImpressaoAutomatica() {
        return impressaoAutomatica;
    }

    public void setImpressaoAutomatica(
            Boolean impressaoAutomatica) {

        this.impressaoAutomatica = impressaoAutomatica;
    }

    public Boolean getCorteAutomatico() {
        return corteAutomatico;
    }

    public void setCorteAutomatico(Boolean corteAutomatico) {
        this.corteAutomatico = corteAutomatico;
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