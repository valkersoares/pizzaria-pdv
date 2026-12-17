package br.com.pizzariapdv.repository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import br.com.pizzariapdv.model.*;
import java.util.Optional;
import java.util.List;
@Repository
public class PermissaoPerfilRepository {
 private final JdbcTemplate jdbc;
 public PermissaoPerfilRepository(JdbcTemplate jdbc) { this.jdbc=jdbc; }
 public record Regra(String perfil, String operacao, NivelPermissao nivel) {}

 public List<Regra> listarRegras(Long empresa, String perfil) {
     String sql = "SELECT perfil, operacao, nivel FROM permissoes_perfil WHERE empresa_id=?";
     Object[] parametros = new Object[]{empresa};
     if (perfil != null) {
         sql += " AND perfil=?";
         parametros = new Object[]{empresa, perfil};
     }
     return jdbc.query(sql, (rs, n) -> new Regra(rs.getString(1), rs.getString(2),
             NivelPermissao.valueOf(rs.getString(3))), parametros);
 }

 public Optional<NivelPermissao> buscar(Long empresa,String perfil,OperacaoPermissao op) {
 return jdbc.query("SELECT nivel FROM permissoes_perfil WHERE empresa_id=? AND perfil=? AND operacao=?", (rs,n)->NivelPermissao.valueOf(rs.getString(1)),empresa,perfil,op.name()).stream().findFirst();
 }
 public void bloquearEmpresa(Long empresa) { jdbc.queryForObject("SELECT id FROM empresas WHERE id=? FOR UPDATE",Long.class,empresa); }
 public void salvar(Long empresa,String perfil,OperacaoPermissao op,NivelPermissao nivel) {
 jdbc.update("INSERT INTO permissoes_perfil(empresa_id,perfil,operacao,nivel) VALUES (?,?,?,?) ON CONFLICT (empresa_id,perfil,operacao) DO UPDATE SET nivel=EXCLUDED.nivel",empresa,perfil,op.name(),nivel.name());
 }
 public void auditar(Long empresa,Long usuario,String perfil,OperacaoPermissao op,NivelPermissao anterior,NivelPermissao novo) {
 jdbc.update("INSERT INTO auditoria_permissoes(empresa_id,usuario_id,perfil,operacao,nivel_anterior,nivel_novo) VALUES (?,?,?,?,?,?)",empresa,usuario,perfil,op.name(),anterior.name(),novo.name());
 }
}
