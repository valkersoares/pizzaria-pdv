package br.com.pizzariapdv.setup;

import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class InicializacaoService {

    private static final int MESAS_PADRAO = 5;

    @Value("${pdv.setup.habilitado:true}")
    private boolean habilitado = true;

    private final EmpresaRepository empresaRepository;
    private final UsuarioRepository usuarioRepository;
    private final CategoriaRepository categoriaRepository;
    private final MesaRepository mesaRepository;
    private final TamanhoRepository tamanhoRepository;
    private final PasswordEncoder passwordEncoder;

    public InicializacaoService(EmpresaRepository empresaRepository,
                                UsuarioRepository usuarioRepository,
                                CategoriaRepository categoriaRepository,
                                MesaRepository mesaRepository,
                                TamanhoRepository tamanhoRepository,
                                PasswordEncoder passwordEncoder) {
        this.empresaRepository = empresaRepository;
        this.usuarioRepository = usuarioRepository;
        this.categoriaRepository = categoriaRepository;
        this.mesaRepository = mesaRepository;
        this.tamanhoRepository = tamanhoRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /** O sistema ja foi configurado? */
    public boolean jaConfigurado() {
        return empresaRepository.count() > 0 && usuarioRepository.count() > 0;
    }

    @Transactional
    public Map<String, Object> configurar(Map<String, Object> corpo) {
        if (!habilitado) {
            throw new IllegalStateException("Inicializacao desabilitada neste ambiente.");
        }
        if (jaConfigurado()) {
            throw new IllegalStateException("O sistema ja foi configurado.");
        }

        String nomeEmpresa = texto(corpo, "nomeEmpresa");
        String email = texto(corpo, "email");
        String senha = texto(corpo, "senha");

        if (nomeEmpresa == null || nomeEmpresa.isBlank()) {
            throw new IllegalArgumentException("Informe o nome da pizzaria.");
        }
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Informe o e-mail do administrador.");
        }
        if (senha == null || senha.length() < 6) {
            throw new IllegalArgumentException("A senha precisa ter pelo menos 6 caracteres.");
        }

        // 1. Empresa
        Empresa empresa = new Empresa();
        empresa.setNome(nomeEmpresa.trim());
        empresa.setCnpj(texto(corpo, "cnpj"));
        empresa.setTelefone(texto(corpo, "telefone"));
        empresa.setEndereco(texto(corpo, "endereco"));
        empresa = empresaRepository.save(empresa);

        // 2. Usuario administrador
        Usuario admin = new Usuario();
        admin.setEmpresaId(empresa.getId());
        admin.setNome(valorOu(texto(corpo, "nomeAdmin"), "Administrador"));
        admin.setEmail(email.trim().toLowerCase());
        admin.setSenha(passwordEncoder.encode(senha));
        admin.setPerfil("ADMIN");
        admin.setAtivo(true);
        usuarioRepository.save(admin);

        // 3. Tamanhos de pizza
        List<String> tamanhosCriados = criarTamanhos(empresa.getId());

        // 4. Categorias de exemplo
        List<String> categoriasCriadas = criarCategorias(empresa.getId());

        // 5. Mesas padrao
        for (int i = 1; i <= MESAS_PADRAO; i++) {
            Mesa mesa = new Mesa();
            mesa.setEmpresaId(empresa.getId());
            mesa.setNumero(i);
            mesa.setCapacidade(4);
            mesa.setStatus("LIVRE");
            mesaRepository.save(mesa);
        }

        return Map.of(
                "mensagem", "Sistema configurado com sucesso.",
                "empresaId", empresa.getId(),
                "empresaNome", empresa.getNome(),
                "email", admin.getEmail(),
                "mesasCriadas", MESAS_PADRAO,
                "tamanhosCriados", tamanhosCriados.size(),
                "categoriasCriadas", categoriasCriadas.size()
        );
    }

    private List<String> criarTamanhos(Long empresaId) {
        List<String> criados = new ArrayList<>();
        Object[][] dados = {
                {"Broto", 6, "0.60"},
                {"Média", 8, "0.80"},
                {"Grande", 10, "1.00"},
                {"Família", 12, "1.30"},
        };
        for (Object[] d : dados) {
            try {
                Tamanho t = new Tamanho();
                t.setEmpresaId(empresaId);
                t.setNome((String) d[0]);
                t.setFatias((Integer) d[1]);
                t.setMultiplicador(new BigDecimal((String) d[2]));
                t.setAtivo(true);
                tamanhoRepository.save(t);
                criados.add(t.getNome());
            } catch (Exception e) {
                // se ja existir, segue em frente
            }
        }
        return criados;
    }

    private List<String> criarCategorias(Long empresaId) {
        List<String> criadas = new ArrayList<>();
        String[] nomes = {"Pizzas Salgadas", "Pizzas Doces", "Bebidas", "Sobremesas"};
        for (String nome : nomes) {
            try {
                Categoria c = new Categoria();
                c.setEmpresaId(empresaId);
                c.setNome(nome);
                c.setAtivo(true);
                categoriaRepository.save(c);
                criadas.add(nome);
            } catch (Exception e) {
                // se ja existir, segue em frente
            }
        }
        return criadas;
    }

    private String texto(Map<String, Object> c, String chave) {
        Object v = c.get(chave);
        return v == null ? null : String.valueOf(v).trim();
    }

    private String valorOu(String valor, String padrao) {
        return (valor == null || valor.isBlank()) ? padrao : valor;
    }
}
