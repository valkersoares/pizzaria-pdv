package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.*;
import br.com.pizzariapdv.mapper.UsuarioMapper;
import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.repository.UsuarioRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import java.nio.charset.StandardCharsets;

@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional
public class UsuarioService {
    private final UsuarioRepository repo;
    private final EmpresaAtual empresa;
    private final PasswordEncoder encoder;
    private final BloqueioFinanceiroService bloqueio;

    public UsuarioService(UsuarioRepository repo, EmpresaAtual empresa, PasswordEncoder encoder,
            BloqueioFinanceiroService bloqueio) {
        this.repo = repo;
        this.empresa = empresa;
        this.encoder = encoder;
        this.bloqueio = bloqueio;
    }

    private void validarAdministrador(boolean escrita) {
        Long empresaId = empresa.idObrigatorio();
        if (escrita) bloqueio.bloquear(empresaId);
        Long operador = empresa.usuarioId();
        if (operador == null || !repo.existsByIdAndEmpresaIdAndPerfilAndAtivoTrue(
                operador, empresaId, "ADMIN")) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Administrador ativo necessário.");
        }
    }

    private Usuario localizar(Long id) {
        return repo.findByIdAndEmpresaId(id, empresa.idObrigatorio())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuário não encontrado."));
    }
    @Transactional(readOnly = true)
    public List<UsuarioResponse> listar() {
        validarAdministrador(false);
        return repo.findByEmpresaId(empresa.idObrigatorio()).stream()
            .sorted(Comparator.comparing(Usuario::getNome, String.CASE_INSENSITIVE_ORDER))
            .map(UsuarioMapper::resposta).toList();
    }
    @Transactional(readOnly = true)
    public UsuarioResponse buscar(Long id) {
        validarAdministrador(false);
        return UsuarioMapper.resposta(localizar(id));
    }
    public UsuarioResponse criar(UsuarioRequest dados) {
        validarAdministrador(true);
        Usuario u = new Usuario();
        u.setEmpresaId(empresa.idObrigatorio());
        aplicar(u, dados, true);
        return UsuarioMapper.resposta(repo.save(u));
    }
    public UsuarioResponse atualizar(Long id, UsuarioRequest dados) {
        validarAdministrador(true);
        Usuario u = localizar(id);
        aplicar(u, dados, false);
        return UsuarioMapper.resposta(repo.save(u));
    }
    public void desativar(Long id) {
        validarAdministrador(true);
        Usuario u = localizar(id);
        protegerProprio(u, u.getPerfil(), false);
        u.setAtivo(false);
        repo.save(u);
    }
    private void aplicar(Usuario u, UsuarioRequest d, boolean novo) {
        String nome = limpar(d.nome());
        String email = limpar(d.email()).toLowerCase(Locale.ROOT);
        String perfil = limpar(d.perfil()).toUpperCase(Locale.ROOT);
        if (nome.isEmpty() || nome.length() > 150) erro("Informe um nome válido de até 150 caracteres.");
        if (email.length() > 150 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) erro("Informe um e-mail válido.");
        if (!PermissaoPerfilService.PERFIS.contains(perfil)) erro("Perfil inválido.");
        if (repo.findAllByEmpresaIdAndEmailIgnoreCase(u.getEmpresaId(), email).stream().anyMatch(x -> !Objects.equals(x.getId(), u.getId())))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "E-mail já cadastrado nesta empresa.");
        boolean ativo = d.ativo() == null ? !Boolean.FALSE.equals(u.getAtivo()) : d.ativo();
        protegerProprio(u, perfil, ativo);
        if (novo || (d.senha() != null && !d.senha().isEmpty())) {
            String senha = d.senha();
            if (senha == null || senha.isBlank() || senha.length() < 8 || senha.getBytes(StandardCharsets.UTF_8).length > 72)
                erro("A senha deve ter pelo menos 8 caracteres e no máximo 72 bytes UTF-8.");
            u.setSenha(encoder.encode(senha));
        }
        u.setNome(nome); u.setEmail(email); u.setPerfil(perfil); u.setAtivo(ativo);
    }
    private void protegerProprio(Usuario u, String perfil, boolean ativo) {
        if (u.getId() != null && Objects.equals(u.getId(), empresa.usuarioId()) && (!ativo || !"ADMIN".equals(perfil)))
            erro("Não é permitido desativar ou retirar seu próprio perfil de administrador.");
    }
    private static String limpar(String s) { return s == null ? "" : s.trim(); }
    private static void erro(String mensagem) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem); }
}
