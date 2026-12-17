package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.dto.ConferenciaTurno.Cabecalho;
import java.util.Optional;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ConferenciaTurnoRepository {
    private final JdbcTemplate jdbc;

    public ConferenciaTurnoRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Optional<Cabecalho> buscar(Long empresa, Long id) {
        return jdbc.query("""
            SELECT a.id, a.criado_em AS inicio, a.valor AS inicial,
                   concat(coalesce(ua.nome,'Usuário'), ' #', a.usuario_id) AS abriu,
                   f.criado_em AS fim, f.valor AS informado,
                   concat(coalesce(uf.nome,'Usuário'), ' #', f.usuario_id) AS fechou,
                   f.descricao AS observacao, prox.criado_em AS proxima
            FROM movimentacoes_caixa a
            LEFT JOIN LATERAL (
                SELECT n.criado_em FROM movimentacoes_caixa n
                WHERE n.empresa_id=a.empresa_id AND n.tipo='ABERTURA' AND n.id>a.id
                ORDER BY n.id LIMIT 1
            ) prox ON true
            LEFT JOIN LATERAL (
                SELECT m.* FROM movimentacoes_caixa m
                WHERE m.empresa_id=a.empresa_id AND m.tipo='FECHAMENTO'
                  AND (m.turno_caixa_id=a.id OR (m.turno_caixa_id IS NULL
                       AND m.criado_em>=a.criado_em
                       AND (prox.criado_em IS NULL OR m.criado_em<prox.criado_em)))
                ORDER BY (m.turno_caixa_id IS NULL), m.id LIMIT 1
            ) f ON true
            LEFT JOIN usuarios ua ON ua.empresa_id=a.empresa_id AND ua.id=a.usuario_id
            LEFT JOIN usuarios uf ON uf.empresa_id=a.empresa_id AND uf.id=f.usuario_id
            WHERE a.empresa_id=? AND a.id=? AND a.tipo='ABERTURA'
            """, new DataClassRowMapper<>(Cabecalho.class), empresa, id).stream().findFirst();
    }
}
