package br.com.pizzariapdv.service;

import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.StatementCallback;
import org.springframework.stereotype.Service;

/** Sondagem leve, sem consultar dados de clientes nem abrir transacao de negocio. */
@Service
public class ProntidaoService {
    private final JdbcTemplate jdbc;

    public ProntidaoService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean bancoDisponivel() {
        try {
            return Boolean.TRUE.equals(jdbc.execute((StatementCallback<Boolean>) statement -> {
                statement.setQueryTimeout(2);
                try (var resultado = statement.executeQuery("SELECT 1")) {
                    return resultado.next() && resultado.getInt(1) == 1;
                }
            }));
        } catch (DataAccessException e) {
            // A sondagem publica nao retorna mensagens, SQL, host ou credenciais.
            return false;
        }
    }
}
