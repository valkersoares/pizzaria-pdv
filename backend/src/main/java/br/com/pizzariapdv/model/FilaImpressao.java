package br.com.pizzariapdv.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "fila_impressao")
public class FilaImpressao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(name = "pedido_id")
    private Long pedidoId;

    @Column(name = "tipo_documento", nullable = false, length = 40)
    private String tipoDocumento;

    @Column(nullable = false, length = 20)
    private String setor;

    @Column(name = "chave_idempotencia", nullable = false, length = 180)
    private String chaveIdempotencia;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String conteudo;

    @Column(nullable = false, length = 20)
    private String status = "PENDENTE";

    @Column(nullable = false)
    private Integer tentativas = 0;

    @Column(name = "maximo_tentativas", nullable = false)
    private Integer maximoTentativas = 3;

    @Column(nullable = false)
    private Integer prioridade = 5;

    @Column(name = "quantidade_vias", nullable = false)
    private Integer quantidadeVias = 1;

    @Column(nullable = false)
    private Boolean reimpressao = false;

    @Column(name = "impressao_origem_id")
    private Long impressaoOrigemId;

    @Column(name = "impressora_destino", length = 250)
    private String impressoraDestino;

    @Column(name = "ultimo_erro", columnDefinition = "TEXT")
    private String ultimoErro;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    @Column(name = "proxima_tentativa_em")
    private LocalDateTime proximaTentativaEm;

    @Column(name = "processamento_iniciado_em")
    private LocalDateTime processamentoIniciadoEm;

    @Column(name = "enviado_em")
    private LocalDateTime enviadoEm;

    @Column(name = "cancelado_em")
    private LocalDateTime canceladoEm;

    // =====================================================
    // CONSTRUTOR
    // =====================================================

    public FilaImpressao() {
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

        if (status == null) {
            status = "PENDENTE";
        }

        if (tentativas == null) {
            tentativas = 0;
        }

        if (maximoTentativas == null) {
            maximoTentativas = 3;
        }

        if (prioridade == null) {
            prioridade = 5;
        }

        if (quantidadeVias == null) {
            quantidadeVias = 1;
        }

        if (reimpressao == null) {
            reimpressao = false;
        }

        if (proximaTentativaEm == null
                && "PENDENTE".equals(status)) {

            proximaTentativaEm = agora;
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

    public Long getPedidoId() {
        return pedidoId;
    }

    public void setPedidoId(Long pedidoId) {
        this.pedidoId = pedidoId;
    }

    public String getTipoDocumento() {
        return tipoDocumento;
    }

    public void setTipoDocumento(String tipoDocumento) {
        this.tipoDocumento = tipoDocumento;
    }

    public String getSetor() {
        return setor;
    }

    public void setSetor(String setor) {
        this.setor = setor;
    }

    public String getChaveIdempotencia() {
        return chaveIdempotencia;
    }

    public void setChaveIdempotencia(String chaveIdempotencia) {
        this.chaveIdempotencia = chaveIdempotencia;
    }

    public String getConteudo() {
        return conteudo;
    }

    public void setConteudo(String conteudo) {
        this.conteudo = conteudo;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Integer getTentativas() {
        return tentativas;
    }

    public void setTentativas(Integer tentativas) {
        this.tentativas = tentativas;
    }

    public Integer getMaximoTentativas() {
        return maximoTentativas;
    }

    public void setMaximoTentativas(Integer maximoTentativas) {
        this.maximoTentativas = maximoTentativas;
    }

    public Integer getPrioridade() {
        return prioridade;
    }

    public void setPrioridade(Integer prioridade) {
        this.prioridade = prioridade;
    }

    public Integer getQuantidadeVias() {
        return quantidadeVias;
    }

    public void setQuantidadeVias(Integer quantidadeVias) {
        this.quantidadeVias = quantidadeVias;
    }

    public Boolean getReimpressao() {
        return reimpressao;
    }

    public void setReimpressao(Boolean reimpressao) {
        this.reimpressao = reimpressao;
    }

    public Long getImpressaoOrigemId() {
        return impressaoOrigemId;
    }

    public void setImpressaoOrigemId(Long impressaoOrigemId) {
        this.impressaoOrigemId = impressaoOrigemId;
    }

    public String getImpressoraDestino() {
        return impressoraDestino;
    }

    public void setImpressoraDestino(String impressoraDestino) {
        this.impressoraDestino = impressoraDestino;
    }

    public String getUltimoErro() {
        return ultimoErro;
    }

    public void setUltimoErro(String ultimoErro) {
        this.ultimoErro = ultimoErro;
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

    public LocalDateTime getProximaTentativaEm() {
        return proximaTentativaEm;
    }

    public void setProximaTentativaEm(
            LocalDateTime proximaTentativaEm) {

        this.proximaTentativaEm = proximaTentativaEm;
    }

    public LocalDateTime getProcessamentoIniciadoEm() {
        return processamentoIniciadoEm;
    }

    public void setProcessamentoIniciadoEm(
            LocalDateTime processamentoIniciadoEm) {

        this.processamentoIniciadoEm = processamentoIniciadoEm;
    }

    public LocalDateTime getEnviadoEm() {
        return enviadoEm;
    }

    public void setEnviadoEm(LocalDateTime enviadoEm) {
        this.enviadoEm = enviadoEm;
    }

    public LocalDateTime getCanceladoEm() {
        return canceladoEm;
    }

    public void setCanceladoEm(LocalDateTime canceladoEm) {
        this.canceladoEm = canceladoEm;
    }
}