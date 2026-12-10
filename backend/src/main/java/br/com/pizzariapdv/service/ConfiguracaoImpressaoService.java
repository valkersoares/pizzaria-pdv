package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.ConfiguracaoImpressao;
import br.com.pizzariapdv.repository.ConfiguracaoImpressaoRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

@Service
public class ConfiguracaoImpressaoService {

    private static final Set<String> SETORES = Set.of(
            "GERAL",
            "CAIXA",
            "COZINHA",
            "DELIVERY"
    );

    private static final Set<String> MODOS = Set.of(
            "ARQUIVO",
            "USB",
            "REDE"
    );

    private final ConfiguracaoImpressaoRepository repository;

    public ConfiguracaoImpressaoService(
            ConfiguracaoImpressaoRepository repository) {

        this.repository = repository;
    }

    // =====================================================
    // LISTAR CONFIGURACOES DA EMPRESA
    // =====================================================

    @Transactional(readOnly = true)
    public List<ConfiguracaoImpressao> listar(Long empresaId) {

        validarEmpresa(empresaId);

        return repository
                .findByEmpresaIdOrderBySetorAsc(empresaId);
    }

    // =====================================================
    // BUSCAR CONFIGURACAO ESPECIFICA
    // =====================================================

    @Transactional(readOnly = true)
    public Optional<ConfiguracaoImpressao> buscar(
            Long empresaId,
            String setor) {

        validarEmpresa(empresaId);

        String setorFinal = validarSetor(setor);

        return repository.findByEmpresaIdAndSetor(
                empresaId,
                setorFinal);
    }

    // =====================================================
    // RESOLVER IMPRESSORA DO SETOR
    // =====================================================

    @Transactional(readOnly = true)
    public ConfiguracaoImpressao resolver(
            Long empresaId,
            String setor) {

        validarEmpresa(empresaId);

        String setorFinal = validarSetor(setor);

        Optional<ConfiguracaoImpressao> especifica =
                repository.findByEmpresaIdAndSetor(
                        empresaId,
                        setorFinal);

        if (especifica.isPresent()) {
            return especifica.get();
        }

        if (!"GERAL".equals(setorFinal)) {

            Optional<ConfiguracaoImpressao> geral =
                    repository.findByEmpresaIdAndSetor(
                            empresaId,
                            "GERAL");

            if (geral.isPresent()) {
                return geral.get();
            }
        }

        return criarPadrao(empresaId);
    }

    // =====================================================
    // SALVAR CONFIGURACAO
    // =====================================================

    @Transactional
    public ConfiguracaoImpressao salvar(
            Long empresaId,
            String setor,
            ConfiguracaoImpressao dados) {

        validarEmpresa(empresaId);

        String setorFinal = validarSetor(setor);

        if (dados == null) {
            throw new IllegalArgumentException(
                    "Configuracao nao informada.");
        }

        String modo = normalizar(dados.getModo());

        if (!MODOS.contains(modo)) {
            throw new IllegalArgumentException(
                    "Modo de impressao invalido.");
        }

        String descricao = limpar(dados.getDescricao());

        if (descricao == null || descricao.length() > 100) {
            throw new IllegalArgumentException(
                    "Descricao da impressora invalida.");
        }

        String nome = limpar(dados.getNomeImpressora());
        String ip = limpar(dados.getIp());

        Integer porta = dados.getPorta() == null
                ? 9100
                : dados.getPorta();

        Integer largura = dados.getLarguraBobina() == null
                ? 80
                : dados.getLarguraBobina();

        Integer vias = dados.getQuantidadeVias() == null
                ? 1
                : dados.getQuantidadeVias();

        if (porta < 1 || porta > 65535) {
            throw new IllegalArgumentException(
                    "Porta de impressao invalida.");
        }

        if (largura != 58 && largura != 80) {
            throw new IllegalArgumentException(
                    "A bobina deve possuir 58 ou 80 mm.");
        }

        if (vias < 1 || vias > 5) {
            throw new IllegalArgumentException(
                    "A quantidade de vias deve ser entre 1 e 5.");
        }

        if ("USB".equals(modo)) {

            if (nome == null || nome.length() > 250) {
                throw new IllegalArgumentException(
                        "Informe uma impressora USB valida.");
            }

            validarCaracteres(nome);

            ip = null;
        }

        if ("REDE".equals(modo)) {

            if (!ipValido(ip)) {
                throw new IllegalArgumentException(
                        "Informe um endereco IPv4 valido.");
            }

            nome = null;
        }

        if ("ARQUIVO".equals(modo)) {

            nome = null;
            ip = null;
        }

        validarCaracteres(descricao);

        ConfiguracaoImpressao configuracao =
                repository.findByEmpresaIdAndSetor(
                        empresaId,
                        setorFinal)
                .orElseGet(ConfiguracaoImpressao::new);

        configuracao.setEmpresaId(empresaId);
        configuracao.setSetor(setorFinal);
        configuracao.setDescricao(descricao);
        configuracao.setModo(modo);
        configuracao.setNomeImpressora(nome);
        configuracao.setIp(ip);
        configuracao.setPorta(porta);
        configuracao.setLarguraBobina(largura);
        configuracao.setQuantidadeVias(vias);

        configuracao.setImpressaoAutomatica(
                dados.getImpressaoAutomatica() == null
                        || dados.getImpressaoAutomatica());

        configuracao.setCorteAutomatico(
                dados.getCorteAutomatico() == null
                        || dados.getCorteAutomatico());

        configuracao.setAtivo(
                dados.getAtivo() == null
                        || dados.getAtivo());

        return repository.saveAndFlush(configuracao);
    }

    // =====================================================
    // ATIVAR OU DESATIVAR IMPRESSORA
    // =====================================================

    @Transactional
    public ConfiguracaoImpressao alterarAtivo(
            Long empresaId,
            String setor,
            boolean ativo) {

        validarEmpresa(empresaId);

        String setorFinal = validarSetor(setor);

        ConfiguracaoImpressao configuracao =
                repository.findByEmpresaIdAndSetor(
                        empresaId,
                        setorFinal)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Configuracao nao encontrada."));

        configuracao.setAtivo(ativo);

        return repository.saveAndFlush(configuracao);
    }

    // =====================================================
    // CONFIGURACAO PADRAO SEGURA
    // =====================================================

    private ConfiguracaoImpressao criarPadrao(
            Long empresaId) {

        ConfiguracaoImpressao configuracao =
                new ConfiguracaoImpressao();

        configuracao.setEmpresaId(empresaId);
        configuracao.setSetor("GERAL");
        configuracao.setDescricao("Impressora principal");
        configuracao.setModo("ARQUIVO");
        configuracao.setPorta(9100);
        configuracao.setLarguraBobina(80);
        configuracao.setQuantidadeVias(1);
        configuracao.setImpressaoAutomatica(true);
        configuracao.setCorteAutomatico(true);
        configuracao.setAtivo(true);

        return configuracao;
    }

    // =====================================================
    // VALIDACOES
    // =====================================================

    private void validarEmpresa(Long empresaId) {

        if (empresaId == null || empresaId <= 0) {
            throw new IllegalArgumentException(
                    "Empresa invalida.");
        }
    }

    private String validarSetor(String setor) {

        String valor = normalizar(setor);

        if (!SETORES.contains(valor)) {
            throw new IllegalArgumentException(
                    "Setor de impressao invalido.");
        }

        return valor;
    }

    private boolean ipValido(String ip) {

        if (ip == null) {
            return false;
        }

        String[] partes = ip.split("\\.", -1);

        if (partes.length != 4) {
            return false;
        }

        for (String parte : partes) {

            if (!parte.matches("[0-9]{1,3}")) {
                return false;
            }

            int numero = Integer.parseInt(parte);

            if (numero < 0 || numero > 255) {
                return false;
            }
        }

        return true;
    }

    private void validarCaracteres(String texto) {

        if (texto != null
                && texto.chars().anyMatch(
                        Character::isISOControl)) {

            throw new IllegalArgumentException(
                    "Caracteres invalidos na configuracao.");
        }
    }

    private String normalizar(String valor) {

        return valor == null
                ? ""
                : valor.trim().toUpperCase(Locale.ROOT);
    }

    private String limpar(String valor) {

        if (valor == null || valor.isBlank()) {
            return null;
        }

        return valor.trim();
    }
}