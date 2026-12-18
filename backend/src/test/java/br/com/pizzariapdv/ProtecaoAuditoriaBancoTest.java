package br.com.pizzariapdv;

import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import java.util.UUID;
import java.math.BigDecimal;
import java.sql.SQLException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:postgresql://localhost:5432/pizzaria_pdv_teste_v4",
    "spring.flyway.enabled=true", "spring.jpa.hibernate.ddl-auto=validate",
    "impressao.fila.habilitada=false"
})
@Transactional
class ProtecaoAuditoriaBancoTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired EmpresaRepository empresas;
    @Autowired UsuarioRepository usuarios;
    @Autowired PedidoRepository pedidos;
    @Autowired org.springframework.security.crypto.password.PasswordEncoder encoder;
    private Long empresa, usuario, gerente, pedido;

    @BeforeEach void preparar() {
        assertEquals("pizzaria_pdv_teste_v4",jdbc.queryForObject("select current_database()",String.class));
        Empresa e=new Empresa(); e.setNome("IT-"+UUID.randomUUID()); empresa=empresas.saveAndFlush(e).getId();
        usuario=criarUsuario("ATENDENTE"); gerente=criarUsuario("ADMIN");
        Pedido p=new Pedido(); p.setEmpresaId(empresa); p.setTipo("BALCAO");
        p.setSubtotal(new BigDecimal("20.00")); p.setTotal(new BigDecimal("20.00")); pedido=pedidos.saveAndFlush(p).getId();
    }
    private Long criarUsuario(String perfil) {
        Usuario u=new Usuario(); u.setEmpresaId(empresa); u.setNome("Auditoria IT");
        u.setEmail(UUID.randomUUID()+"@example.invalid"); u.setPerfil(perfil); u.setSenha(encoder.encode("Teste-local-Fase02!"));
        return usuarios.saveAndFlush(u).getId();
    }
    private Long inserir(String tabela) {
        return switch(tabela) {
            case "auditoria_descontos" -> jdbc.queryForObject("""
                INSERT INTO auditoria_descontos(empresa_id,pedido_id,usuario_id,anterior,atual,descricao)
                VALUES (?,?,?,0,1,'Teste') RETURNING id
                """,Long.class,empresa,pedido,usuario);
            case "auditoria_permissoes" -> jdbc.queryForObject("""
                INSERT INTO auditoria_permissoes(empresa_id,usuario_id,perfil,operacao,nivel_anterior,nivel_novo)
                VALUES (?,?,'ATENDENTE','SANGRIA','AUTORIZACAO','BLOQUEADO') RETURNING id
                """,Long.class,empresa,gerente);
            case "auditoria_cancelamentos" -> jdbc.queryForObject("""
                INSERT INTO auditoria_cancelamentos(empresa_id,pedido_id,usuario_id,operador,modalidade,motivo,
                    valor_pedido,valor_recebido,valor_estornado,situacao_financeira,reservas_liberadas)
                VALUES (?,?,?,'Teste','BALCAO','Teste',20,0,0,'SEM_PAGAMENTO',true) RETURNING id
                """,Long.class,empresa,pedido,usuario);
            default -> throw new IllegalArgumentException(tabela);
        };
    }
    private void rejeitado(Runnable comando) {
        DataAccessException ex=assertThrows(DataAccessException.class,comando::run);
        Throwable causa=ex.getMostSpecificCause();
        assertInstanceOf(SQLException.class,causa);
        assertEquals("55000",((SQLException)causa).getSQLState());
    }
    @ParameterizedTest
    @ValueSource(strings={"auditoria_descontos","auditoria_permissoes","auditoria_cancelamentos"})
    void bloqueiaAtualizacao(String tabela) {
        Long id=inserir(tabela);
        rejeitado(()->jdbc.update("UPDATE "+tabela+" SET id=id WHERE id=?",id));
    }
    @ParameterizedTest
    @ValueSource(strings={"auditoria_descontos","auditoria_permissoes","auditoria_cancelamentos"})
    void bloqueiaExclusao(String tabela) {
        Long id=inserir(tabela);
        rejeitado(()->jdbc.update("DELETE FROM "+tabela+" WHERE id=?",id));
    }
    @ParameterizedTest
    @ValueSource(strings={"auditoria_descontos","auditoria_permissoes","auditoria_cancelamentos","autorizacoes_gerenciais"})
    void bloqueiaTruncate(String tabela) {
        rejeitado(()->jdbc.execute("TRUNCATE TABLE "+tabela));
    }
    private UUID emitir() {
        UUID id=UUID.randomUUID();
        jdbc.update("""
            INSERT INTO autorizacoes_gerenciais(id,empresa_id,solicitante_id,autorizador_id,operacao,contexto_hash,motivo,expira_em)
            VALUES (?,?,?,?,'SANGRIA',?,'Teste',clock_timestamp()+interval '2 minutes')
            """,id,empresa,usuario,gerente,"a".repeat(64));
        return id;
    }
    @Test void permiteConsumoUmaVezMasBloqueiaReset() {
        UUID id=emitir();
        assertEquals(1,jdbc.update("UPDATE autorizacoes_gerenciais SET utilizado_em=clock_timestamp() WHERE id=?",id));
        rejeitado(()->jdbc.update("UPDATE autorizacoes_gerenciais SET utilizado_em=NULL WHERE id=?",id));
    }
    @Test void bloqueiaAlteracaoDaValidade() {
        UUID id=emitir();
        rejeitado(()->jdbc.update("UPDATE autorizacoes_gerenciais SET expira_em=expira_em+interval '1 hour' WHERE id=?",id));
    }
    @Test void bloqueiaExclusaoDaAutorizacao() {
        UUID id=emitir(); rejeitado(()->jdbc.update("DELETE FROM autorizacoes_gerenciais WHERE id=?",id));
    }
}
