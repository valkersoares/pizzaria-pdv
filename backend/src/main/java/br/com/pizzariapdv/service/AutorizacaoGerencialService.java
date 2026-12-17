package br.com.pizzariapdv.service;
import br.com.pizzariapdv.dto.AutorizacaoGerencialRequest;
import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.UsuarioRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.*;
@Service
public class AutorizacaoGerencialService {
 private final JdbcTemplate jdbc;
 private final UsuarioRepository usuarios;
 private final EmpresaAtual atual;
 private final PasswordEncoder encoder;

 public AutorizacaoGerencialService(JdbcTemplate jdbc, UsuarioRepository usuarios, EmpresaAtual atual, PasswordEncoder encoder) {
 this.jdbc=jdbc; this.usuarios=usuarios; this.atual=atual; this.encoder=encoder;
 }
 // Emissao chamada pela API apos controle de tentativas.
 @Transactional
 public UUID emitir(AutorizacaoGerencialRequest d) {
 if(d==null || d.operacao()==null || d.contextoHash()==null || !d.contextoHash().matches("[a-f0-9]{64}") || d.motivo()==null || d.motivo().isBlank() || d.motivo().length()>500 || d.email()==null || d.email().length()>150 || d.senha()==null || d.senha().isEmpty() || d.senha().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Dados invalidos");
 Long empresa=atual.idObrigatorio(), solicitante=atual.usuarioId();
 if(solicitante==null) throw negado();
 // Consulta direta ao estado atual, sem confiar no perfil da sessao.
 Usuario operador=usuarios.findByIdAndEmpresaId(solicitante,empresa).filter(u->Boolean.TRUE.equals(u.getAtivo())).orElseThrow(this::negado);
 if(!"ATENDENTE".equals(operador.getPerfil())) throw negado();
 String nivel=jdbc.query("SELECT nivel FROM permissoes_perfil WHERE empresa_id=? AND perfil=? AND operacao=?", (rs,n)->rs.getString(1),empresa,operador.getPerfil(),d.operacao().name()).stream().findFirst().orElseGet(()->switch(d.operacao()){case CANCELAR_PEDIDO,ESTORNAR_PAGAMENTO,APLICAR_DESCONTO,FECHAR_CAIXA,SANGRIA,SUPRIMENTO,REIMPRIMIR -> "AUTORIZACAO"; default -> "BLOQUEADO";});
 if(!"AUTORIZACAO".equals(nivel)) throw negado();
 var candidatos=usuarios.findAllByEmpresaIdAndEmailIgnoreCase(empresa,d.email().trim());
 if(candidatos.size()!=1) throw negado();
 Usuario gerente=candidatos.get(0);
 if(!Boolean.TRUE.equals(gerente.getAtivo()) || Objects.equals(gerente.getId(),solicitante) || !Set.of("ADMIN","GERENTE").contains(gerente.getPerfil()) || !encoder.matches(d.senha(),gerente.getSenha())) throw negado();
 if("GERENTE".equals(gerente.getPerfil()) && jdbc.query("SELECT nivel FROM permissoes_perfil WHERE empresa_id=? AND perfil=? AND operacao=?",(rs,n)->rs.getString(1),empresa,"GERENTE",d.operacao().name()).stream().anyMatch(v->!"PERMITIDO".equals(v))) throw negado();
 UUID id=UUID.randomUUID();
 jdbc.update("INSERT INTO autorizacoes_gerenciais(id,empresa_id,solicitante_id,autorizador_id,operacao,contexto_hash,motivo,expira_em) VALUES (?,?,?,?,?,?,?,CURRENT_TIMESTAMP + INTERVAL '2 minutes')",id,empresa,solicitante,gerente.getId(),d.operacao().name(),d.contextoHash(),d.motivo().trim());
 return id;
 }
 // Uso exclusivamente interno, dentro da transacao da operacao real.
 @Transactional(propagation=org.springframework.transaction.annotation.Propagation.MANDATORY)
 public void consumir(UUID id, OperacaoPermissao operacao, String contextoCalculadoNoServidor) {
 if(id==null || operacao==null || contextoCalculadoNoServidor==null || !contextoCalculadoNoServidor.matches("[a-f0-9]{64}")) throw negado();
 Long empresa=atual.idObrigatorio(), solicitante=atual.usuarioId();
 if(solicitante==null) throw negado();
 int alterados=jdbc.update("""
 UPDATE autorizacoes_gerenciais a SET utilizado_em=clock_timestamp()
 FROM usuarios s, usuarios g
 WHERE a.id=? AND a.empresa_id=? AND a.solicitante_id=? AND a.operacao=? AND a.contexto_hash=?
 AND a.utilizado_em IS NULL AND a.expira_em>clock_timestamp()
 AND s.id=a.solicitante_id AND s.empresa_id=a.empresa_id AND s.ativo=true AND s.perfil='ATENDENTE'
 AND g.id=a.autorizador_id AND g.empresa_id=a.empresa_id AND g.ativo=true AND g.perfil IN ('ADMIN','GERENTE')
 AND COALESCE((SELECT p.nivel FROM permissoes_perfil p WHERE p.empresa_id=a.empresa_id AND p.perfil=s.perfil AND p.operacao=a.operacao),
 CASE WHEN a.operacao IN ('CANCELAR_PEDIDO','ESTORNAR_PAGAMENTO','APLICAR_DESCONTO','FECHAR_CAIXA','SANGRIA','SUPRIMENTO','REIMPRIMIR') THEN 'AUTORIZACAO' ELSE 'BLOQUEADO' END)='AUTORIZACAO'
 AND (g.perfil='ADMIN' OR COALESCE((SELECT p.nivel FROM permissoes_perfil p WHERE p.empresa_id=a.empresa_id AND p.perfil=g.perfil AND p.operacao=a.operacao),'PERMITIDO')='PERMITIDO')
 """,id,empresa,solicitante,operacao.name(),contextoCalculadoNoServidor);
 if(alterados!=1) throw negado();
 }
 private ResponseStatusException negado(){return new ResponseStatusException(HttpStatus.FORBIDDEN,"Autorizacao nao concedida");}
}
