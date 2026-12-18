package br.com.pizzariapdv.service;

import br.com.pizzariapdv.repository.UsuarioRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Optional;

@Service
public class SenhaService {
    private final UsuarioRepository repository;
    private final PasswordEncoder encoder;
    private final EmpresaAtual empresa;
    public SenhaService(UsuarioRepository repository, PasswordEncoder encoder, EmpresaAtual empresa) {
        this.repository = repository;
        this.encoder = encoder;
        this.empresa = empresa;
    }
    @Transactional
    public Optional<Map<String, Object>> definirSenha(Long id, String nova) {
        if (nova == null || nova.isBlank() || nova.length() < 8 || nova.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new SenhaInvalida();
        }
        return repository.findByIdAndEmpresaId(id, empresa.idObrigatorio()).map(usuario -> {
            usuario.setSenha(encoder.encode(nova));
            repository.save(usuario);
            return Map.<String, Object>of("id", usuario.getId(), "email", usuario.getEmail(), "mensagem", "Senha definida com seguranca (BCrypt)");
        });
    }
    public static class SenhaInvalida extends IllegalArgumentException {
        public SenhaInvalida() { super("A senha precisa de pelo menos 8 caracteres e no máximo 72 bytes UTF-8."); }
    }
}
