package br.com.pizzariapdv;

import br.com.pizzariapdv.dto.AutorizacaoGerencialRequest;
import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.AutorizacaoGerencialService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:postgresql://localhost:5432/pizzaria_pdv_teste_v4", "spring.jpa.hibernate.ddl-auto=validate", "spring.flyway.enabled=true", "impressao.fila.habilitada=false"})
@Transactional
class AutorizacaoFinanceiraIntegracaoTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired EmpresaRepository empresas;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;
    private EmpresaAtual atual;
    private AutorizacaoGerencialService service;
    private Long empresa;
    private Usuario operador, gerente;
    private static final String SENHA="Teste-local-01.6!", HASH="a".repeat(64);
    private static final OperacaoPermissao OP=OperacaoPermissao.ESTORNAR_PAGAMENTO;

    private Long novaEmpresa(){
        Empresa e=new Empresa(); e.setNome("IT-"+UUID.randomUUID());
        return empresas.saveAndFlush(e).getId();
    }
    private Usuario usuario(Long id,String perfil){
        Usuario u=new Usuario(); u.setEmpresaId(id); u.setNome("Teste financeiro");
        u.setEmail(UUID.randomUUID()+"@example.invalid"); u.setPerfil(perfil);
        u.setSenha(encoder.encode(SENHA)); return usuarios.saveAndFlush(u);
    }
    @BeforeEach void preparar(){
        assertEquals("pizzaria_pdv_teste_v4",jdbc.queryForObject("select current_database()",String.class));
        empresa=novaEmpresa(); operador=usuario(empresa,"ATENDENTE"); gerente=usuario(empresa,"GERENTE");
        atual=mock(EmpresaAtual.class); when(atual.idObrigatorio()).thenReturn(empresa);
        when(atual.usuarioId()).thenReturn(operador.getId());
        service=new AutorizacaoGerencialService(jdbc,usuarios,atual,encoder);
    }
    private UUID emitir(){return emitir(OP,gerente.getEmail(),SENHA);}
    private UUID emitir(OperacaoPermissao op,String email,String senha){
        return service.emitir(new AutorizacaoGerencialRequest(op,HASH,"Teste de auditoria",email,senha));
    }
    private void negado(org.junit.jupiter.api.function.Executable acao){
        assertEquals(HttpStatus.FORBIDDEN,assertThrows(ResponseStatusException.class,acao).getStatusCode());
    }
    private void consumir(UUID id){service.consumir(id,OP,HASH);}
    private boolean usado(UUID id){return Boolean.TRUE.equals(jdbc.queryForObject("select utilizado_em is not null from autorizacoes_gerenciais where id=?",Boolean.class,id));}
    @Test void registraAuditoriaEConsome(){
        UUID id=emitir(); assertFalse(usado(id));
        assertEquals(gerente.getId(),jdbc.queryForObject("select autorizador_id from autorizacoes_gerenciais where id=?",Long.class,id));
        assertEquals(operador.getId(),jdbc.queryForObject("select solicitante_id from autorizacoes_gerenciais where id=?",Long.class,id));
        consumir(id); assertTrue(usado(id));
    }
    @Test void naoReutiliza(){UUID id=emitir(); consumir(id); negado(()->consumir(id));}
    @Test void rejeitaContextoDiferente(){UUID id=emitir(); negado(()->service.consumir(id,OP,"b".repeat(64))); assertFalse(usado(id));}
    @Test void rejeitaOperacaoDiferente(){UUID id=emitir(); negado(()->service.consumir(id,OperacaoPermissao.SANGRIA,HASH)); assertFalse(usado(id));}
    @Test void rejeitaExpirada(){UUID modelo=emitir(), id=UUID.randomUUID(); jdbc.update("""
            INSERT INTO autorizacoes_gerenciais(id,empresa_id,solicitante_id,autorizador_id,operacao,contexto_hash,motivo,criado_em,expira_em)
            SELECT ?,empresa_id,solicitante_id,autorizador_id,operacao,contexto_hash,motivo,
                   clock_timestamp()-interval '3 minutes',clock_timestamp()-interval '1 second'
            FROM autorizacoes_gerenciais WHERE id=?
            """,id,modelo); negado(()->consumir(id));}
    @Test void rejeitaOutroOperador(){UUID id=emitir(); when(atual.usuarioId()).thenReturn(usuario(empresa,"ATENDENTE").getId()); negado(()->consumir(id));}
    @Test void rejeitaOutraEmpresa(){UUID id=emitir(); Long outra=novaEmpresa(); when(atual.idObrigatorio()).thenReturn(outra); when(atual.usuarioId()).thenReturn(usuario(outra,"ATENDENTE").getId()); negado(()->consumir(id));}
    @Test void rejeitaSenhaIncorreta(){negado(()->emitir(OP,gerente.getEmail(),"incorreta"));}
    @Test void rejeitaGerenteExterno(){Usuario externo=usuario(novaEmpresa(),"GERENTE"); negado(()->emitir(OP,externo.getEmail(),SENHA));}
    @Test void rejeitaAutoAutorizacao(){negado(()->emitir(OP,operador.getEmail(),SENHA));}
    @Test void rejeitaGerenteDesativadoDepoisDaEmissao(){UUID id=emitir(); gerente.setAtivo(false); usuarios.saveAndFlush(gerente); negado(()->consumir(id));}
    @Test void emiteParaOperacoesFinanceiras(){for(OperacaoPermissao op:new OperacaoPermissao[]{OperacaoPermissao.CANCELAR_PEDIDO,OperacaoPermissao.APLICAR_DESCONTO,OperacaoPermissao.SANGRIA,OperacaoPermissao.SUPRIMENTO,OperacaoPermissao.FECHAR_CAIXA}){UUID id=emitir(op,gerente.getEmail(),SENHA); service.consumir(id,op,HASH); assertTrue(usado(id));}}
}
