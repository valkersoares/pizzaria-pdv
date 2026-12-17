package br.com.pizzariapdv.service;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@Service
public class LimiteAutorizacaoGerencialService {
 private final JdbcTemplate jdbc;
 private final EmpresaAtual atual;
 public LimiteAutorizacaoGerencialService(JdbcTemplate jdbc, EmpresaAtual atual){this.jdbc=jdbc;this.atual=atual;}
 @Transactional(propagation=Propagation.REQUIRES_NEW)
 public boolean registrar(){
 Long empresa=atual.idObrigatorio(), usuario=atual.usuarioId();
 if(usuario==null) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
 // Limite por empresa e operador, persistente entre reinicios.
 int total=incrementar(empresa,0L,30);
 int individual=incrementar(empresa,usuario,5);
 return total<=30 && individual<=5;
 }
 private int incrementar(Long empresa,Long usuario,int limite){
 return jdbc.queryForObject("""
 INSERT INTO limites_autorizacao_gerencial(empresa_id,usuario_chave,inicio,tentativas)
 VALUES (?,?,clock_timestamp(),1)
 ON CONFLICT (empresa_id,usuario_chave) DO UPDATE SET
 tentativas=CASE WHEN limites_autorizacao_gerencial.inicio<=clock_timestamp()-INTERVAL '5 minutes' THEN 1 ELSE LEAST(limites_autorizacao_gerencial.tentativas+1,?) END,
 inicio=CASE WHEN limites_autorizacao_gerencial.inicio<=clock_timestamp()-INTERVAL '5 minutes' THEN clock_timestamp() ELSE limites_autorizacao_gerencial.inicio END
 RETURNING tentativas
 """,Integer.class,empresa,usuario,limite+1);
 }
}
