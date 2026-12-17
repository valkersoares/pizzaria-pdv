package br.com.pizzariapdv.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class AuditoriaDescontoRepository {
    private final JdbcTemplate jdbc;

    public AuditoriaDescontoRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrar(Long empresa, Long pedido, Long operador,
                          BigDecimal antes, BigDecimal depois, String descricao) {
        int linhas = jdbc.update("""
            INSERT INTO auditoria_descontos
                (empresa_id, pedido_id, usuario_id, anterior, atual, descricao, criado_em)
            SELECT p.empresa_id, p.id, u.id, ?, ?, ?, ?
            FROM pedidos p JOIN usuarios u ON u.empresa_id = p.empresa_id
            WHERE p.empresa_id = ? AND p.id = ? AND u.id = ? AND u.ativo = true
            """, antes, depois, descricao, LocalDateTime.now(), empresa, pedido, operador);
        if (linhas != 1) throw new IllegalStateException("Operador ou pedido inválido para auditoria.");
    }
}
