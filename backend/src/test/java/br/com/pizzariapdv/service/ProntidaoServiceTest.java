package br.com.pizzariapdv.service;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.CannotGetJdbcConnectionException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.StatementCallback;
import java.sql.ResultSet;
import java.sql.Statement;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ProntidaoServiceTest {
    @Test void consultaLeveComTimeoutEFechaResultado() throws Exception {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        Statement statement = mock(Statement.class);
        ResultSet rs = mock(ResultSet.class);
        when(statement.executeQuery("SELECT 1")).thenReturn(rs);
        when(rs.next()).thenReturn(true);
        when(rs.getInt(1)).thenReturn(1);
        when(jdbc.execute(org.mockito.ArgumentMatchers.<StatementCallback<Boolean>>any()))
                .thenAnswer(i -> i.<StatementCallback<Boolean>>getArgument(0).doInStatement(statement));
        assertTrue(new ProntidaoService(jdbc).bancoDisponivel());
        verify(statement).setQueryTimeout(2);
        verify(rs).close();
    }

    @Test void falhaDeConexaoRetornaIndisponivel() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.execute(org.mockito.ArgumentMatchers.<StatementCallback<Boolean>>any()))
                .thenThrow(new CannotGetJdbcConnectionException("detalhe interno"));
        assertFalse(new ProntidaoService(jdbc).bancoDisponivel());
    }

    @Test void resultadoInesperadoNaoIndicaProntidao() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.execute(org.mockito.ArgumentMatchers.<StatementCallback<Boolean>>any())).thenReturn(null);
        assertFalse(new ProntidaoService(jdbc).bancoDisponivel());
    }
}
