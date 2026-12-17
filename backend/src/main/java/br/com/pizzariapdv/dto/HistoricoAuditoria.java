package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;

public record HistoricoAuditoria<T>(List<T> registros, int pagina, int tamanho, boolean temProxima, long total,
        BigDecimal valorCancelado, BigDecimal valorEstornado, ResumoFinanceiro financeiro) {
    public record ResumoFinanceiro(BigDecimal sangrias, BigDecimal suprimentos,
            BigDecimal descontos, BigDecimal reducoes) {}

    public record Financeiro(String ordem, LocalDateTime criadoEm, String operacao, Long usuarioId,
            String operador, Long turnoId, Long pedidoId, BigDecimal valor, String descricao,
            BigDecimal anterior, BigDecimal atual, Long pagamentoId, String forma) {}

    public record Cancelamento(Long pedidoId, Long usuarioId, String operador, String modalidade,
            String motivo, BigDecimal valorPedido, BigDecimal valorRecebido, BigDecimal valorEstornado,
            String situacaoFinanceira, boolean reservasLiberadas, LocalDateTime canceladoEm) {}

    public record Permissao(Long usuarioId, String operador, String perfil, String operacao, String nivelAnterior,
            String nivelNovo, LocalDateTime criadoEm) {}

    public record Autorizacao(Long solicitanteId, Long autorizadorId, String solicitante, String autorizador, String operacao, String motivo,
            OffsetDateTime criadoEm, OffsetDateTime expiraEm, OffsetDateTime utilizadoEm, String situacao) {}
}
