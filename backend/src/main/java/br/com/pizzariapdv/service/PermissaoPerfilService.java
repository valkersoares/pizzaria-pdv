package br.com.pizzariapdv.service;
import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.dto.*;
import br.com.pizzariapdv.repository.*;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
@Service
public class PermissaoPerfilService {
 @org.springframework.beans.factory.annotation.Autowired
 private AutorizacaoGerencialService autorizacoes;
 private final PermissaoPerfilRepository repo;
 private final UsuarioRepository usuarios;
 private final EmpresaAtual atual;
 static final List<String> PERFIS=List.of("ADMIN","GERENTE","ATENDENTE","COZINHA");
 public PermissaoPerfilService(PermissaoPerfilRepository repo,UsuarioRepository usuarios,EmpresaAtual atual) {this.repo=repo;this.usuarios=usuarios;this.atual=atual;}
 private Usuario operador() { Long id=atual.usuarioId(); if(id==null) throw new AccessDeniedException("Sessao invalida"); return usuarios.findByIdAndEmpresaId(id,atual.idObrigatorio()).filter(u->Boolean.TRUE.equals(u.getAtivo()) && PERFIS.contains(u.getPerfil())).orElseThrow(()->new AccessDeniedException("Usuario sem acesso")); }
 private Usuario admin() { Usuario u=operador(); if(!"ADMIN".equals(u.getPerfil())) throw new AccessDeniedException("Acesso administrativo necessario"); return u; }
 private NivelPermissao padrao(String perfil,OperacaoPermissao op) {
 if("ADMIN".equals(perfil)||"GERENTE".equals(perfil)) return NivelPermissao.PERMITIDO;
 if("COZINHA".equals(perfil)) return op==OperacaoPermissao.ACOMPANHAR_PRODUCAO?NivelPermissao.PERMITIDO:NivelPermissao.BLOQUEADO;
 if(!"ATENDENTE".equals(perfil)) return NivelPermissao.BLOQUEADO;
 return switch(op) {case REGISTRAR_PEDIDO, RECEBER_PAGAMENTO, ABRIR_CAIXA -> NivelPermissao.PERMITIDO; case CANCELAR_PEDIDO, ESTORNAR_PAGAMENTO, APLICAR_DESCONTO, FECHAR_CAIXA, SANGRIA, SUPRIMENTO, REIMPRIMIR -> NivelPermissao.AUTORIZACAO; default -> NivelPermissao.BLOQUEADO;};
 }
 private NivelPermissao resolver(Long empresa,String perfil,OperacaoPermissao op) {return "ADMIN".equals(perfil)?NivelPermissao.PERMITIDO:repo.buscar(empresa,perfil,op).orElseGet(()->padrao(perfil,op));}
 @Transactional(readOnly = true)
 public List<PermissaoPerfilResponse> listar() {
     return montarGrade(admin().getEmpresaId(), null);
 }

 @Transactional(readOnly = true)
 public List<PermissaoPerfilResponse> minhas() {
     Usuario usuario = operador();
     return montarGrade(usuario.getEmpresaId(), usuario.getPerfil());
 }

 private List<PermissaoPerfilResponse> montarGrade(Long empresa, String filtro) {
     Map<String, Map<String, NivelPermissao>> regras = new HashMap<>();
     if (!"ADMIN".equals(filtro)) {
         for (var regra : repo.listarRegras(empresa, filtro)) {
             regras.computeIfAbsent(regra.perfil(), k -> new HashMap<>())
                     .put(regra.operacao(), regra.nivel());
         }
     }
     List<PermissaoPerfilResponse> lista = new ArrayList<>();
     for (String perfil : filtro == null ? PERFIS : List.of(filtro)) {
         var configuradas = regras.getOrDefault(perfil, Map.of());
         for (var op : OperacaoPermissao.values()) {
             NivelPermissao nivel = "ADMIN".equals(perfil) ? NivelPermissao.PERMITIDO
                     : configuradas.getOrDefault(op.name(), padrao(perfil, op));
             lista.add(new PermissaoPerfilResponse(perfil, op, nivel));
         }
     }
     return lista;
 }

 @Transactional
 public List<PermissaoPerfilResponse> atualizar(AlteracaoPermissoes dados) {
     Long empresa = atual.idObrigatorio();
     repo.bloquearEmpresa(empresa);
     Usuario administrador = admin();
     if (dados == null || dados.perfil() == null || !PERFIS.contains(dados.perfil())
             || "ADMIN".equals(dados.perfil()) || dados.alteracoes() == null
             || dados.alteracoes().isEmpty() || dados.alteracoes().size() > OperacaoPermissao.values().length) {
         throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Perfil ou alterações inválidas.");
     }
     String perfil = dados.perfil();
     var vistas = EnumSet.noneOf(OperacaoPermissao.class);
     for (var item : dados.alteracoes()) {
         if (item == null || item.operacao() == null || item.anterior() == null
                 || item.novo() == null || !vistas.add(item.operacao())) {
             throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Regra incompleta ou repetida.");
         }
         if (resolver(empresa, perfil, item.operacao()) != item.anterior()) {
             throw new ResponseStatusException(HttpStatus.CONFLICT, "Permissões alteradas por outro operador.");
         }
     }
     for (var item : dados.alteracoes()) {
         if (item.anterior() == item.novo()) continue;
         repo.salvar(empresa, perfil, item.operacao(), item.novo());
         repo.auditar(empresa, administrador.getId(), perfil, item.operacao(), item.anterior(), item.novo());
     }
     return montarGrade(empresa, null);
 }

 @Transactional
 public PermissaoPerfilResponse alterar(String perfil, OperacaoPermissao op, NivelPermissao nivel) {
     Long empresa = atual.idObrigatorio();
     repo.bloquearEmpresa(empresa);
     Usuario u = admin();
     if (perfil == null || !PERFIS.contains(perfil) || "ADMIN".equals(perfil)
             || op == null || nivel == null) {
         throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Perfil ou nivel invalido");
     }
     var anterior = resolver(empresa, perfil, op);
     if (anterior != nivel) {
         repo.salvar(empresa, perfil, op, nivel);
         repo.auditar(empresa, u.getId(), perfil, op, anterior, nivel);
     }
     return new PermissaoPerfilResponse(perfil, op, nivel);
 }

 @Transactional(readOnly=true) public void exigir(OperacaoPermissao op) {Usuario u=operador(); if(resolver(u.getEmpresaId(),u.getPerfil(),op)!=NivelPermissao.PERMITIDO) throw new AccessDeniedException("Operacao bloqueada ou exige autorizacao");}
 @Transactional(propagation=org.springframework.transaction.annotation.Propagation.MANDATORY)
 public void exigirCancelamento(UUID token, Long pedidoId, String motivo) {
 Usuario u=operador();
 var nivel=resolver(u.getEmpresaId(),u.getPerfil(),OperacaoPermissao.CANCELAR_PEDIDO);
 if(nivel==NivelPermissao.PERMITIDO) return;
 if(nivel!=NivelPermissao.AUTORIZACAO || !"ATENDENTE".equals(u.getPerfil()) || token==null) throw new AccessDeniedException("Operacao bloqueada ou exige autorizacao gerencial");
 autorizacoes.consumir(token,OperacaoPermissao.CANCELAR_PEDIDO,contextoCancelamento(pedidoId,motivo));
 }
 public static String contextoCancelamento(Long pedidoId,String motivo) {
 try {
 return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(("CANCELAR_PEDIDO\n"+pedidoId+"\n"+motivo).getBytes(java.nio.charset.StandardCharsets.UTF_8)));
 } catch(java.security.NoSuchAlgorithmException e) {throw new IllegalStateException(e);}
 }
 public static String contextoFinanceiro(OperacaoPermissao op, Object... campos) {
 StringBuilder texto = new StringBuilder(op.name());
 for (Object campo : campos) {
 String v = campo == null ? null : campo instanceof java.math.BigDecimal d ? d.stripTrailingZeros().toPlainString() : campo.toString();
 texto.append("\n").append(v == null ? "-1:" : v.getBytes(java.nio.charset.StandardCharsets.UTF_8).length+":"+v);
 }
 try { return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(texto.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8))); }
 catch(java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
 }
 @Transactional(propagation=org.springframework.transaction.annotation.Propagation.MANDATORY)
 public void exigirFinanceiro(OperacaoPermissao op, String cabecalho, Object... campos) {
 Usuario u=operador();
 var nivel=resolver(u.getEmpresaId(),u.getPerfil(),op);
 if(nivel==NivelPermissao.PERMITIDO) return;
 if(nivel!=NivelPermissao.AUTORIZACAO || !"ATENDENTE".equals(u.getPerfil())) throw new AccessDeniedException("Operacao bloqueada");
 var atributos=org.springframework.web.context.request.RequestContextHolder.getRequestAttributes();
 if(!(atributos instanceof org.springframework.web.context.request.ServletRequestAttributes req)) throw new AccessDeniedException("Autorizacao necessaria");
 UUID token;
 try { token=UUID.fromString(req.getRequest().getHeader(cabecalho)); }
 catch(IllegalArgumentException | NullPointerException e) { throw new AccessDeniedException("Autorizacao necessaria"); }
 autorizacoes.consumir(token,op,contextoFinanceiro(op,campos));
 }
}
