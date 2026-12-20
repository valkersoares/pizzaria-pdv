package br.com.pizzariapdv.config;

import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

/** Barreiras adicionais exclusivas do perfil prod. Nao provisiona nem modifica o banco. */
@Configuration(proxyBeanMethods = false)
@Profile("prod")
public class SegurancaProducaoConfig {
    private static final List<String> HISTORICOS = List.of(
            "auditoria_cancelamentos", "auditoria_permissoes", "auditoria_descontos",
            "pagamentos", "movimentacoes_caixa", "autorizacoes_gerenciais");

    @Bean
    static BeanFactoryPostProcessor validarConfiguracaoProducao(Environment ambiente) {
        return fabrica -> validar(ambiente);
    }

    static void validar(Environment ambiente) {
        exigir("spring.datasource.url", () -> ambiente.getRequiredProperty("spring.datasource.url")
                .startsWith("jdbc:postgresql:"));
        exigir("spring.datasource.username", () -> {
            String usuario = ambiente.getRequiredProperty("spring.datasource.username").trim();
            return !usuario.isEmpty() && !"postgres".equalsIgnoreCase(usuario);
        });
        exigir("spring.datasource.password", () -> !ambiente.getRequiredProperty("spring.datasource.password").isBlank());
        exigirValor(ambiente, "spring.jpa.hibernate.ddl-auto", "validate");
        exigirValor(ambiente, "spring.jpa.open-in-view", "false");
        exigirValor(ambiente, "spring.flyway.enabled", "false");
        exigirValor(ambiente, "spring.flyway.clean-disabled", "true");
        exigirValor(ambiente, "server.address", "127.0.0.1");
        exigirValor(ambiente, "server.servlet.session.cookie.secure", "true");
        exigirValor(ambiente, "server.servlet.session.cookie.http-only", "true");
        exigirValor(ambiente, "server.servlet.session.cookie.same-site", "lax");
        exigirValor(ambiente, "server.servlet.session.tracking-modes", "cookie");
        exigirValor(ambiente, "pdv.setup.habilitado", "false");
        exigirValor(ambiente, "server.error.include-message", "never");
        exigirValor(ambiente, "server.error.include-stacktrace", "never");
        exigirValor(ambiente, "server.error.include-binding-errors", "never");
        exigirValor(ambiente, "server.error.include-exception", "false");
    }

    private static void exigirValor(Environment ambiente, String chave, String esperado) {
        exigir(chave, () -> esperado.equalsIgnoreCase(ambiente.getRequiredProperty(chave).trim()));
    }

    private static void exigir(String chave, java.util.function.BooleanSupplier regra) {
        boolean valida;
        try { valida = regra.getAsBoolean(); }
        catch (RuntimeException e) { valida = false; }
        if (!valida) throw new IllegalStateException("Configuracao de producao invalida: " + chave);
    }

    @Bean
    SmartInitializingSingleton validarBancoProducao(JdbcTemplate jdbc) {
        return () -> verificarBanco(jdbc);
    }

    static void verificarBanco(JdbcTemplate jdbc) {
        verificar(!Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM pg_roles r
                 WHERE pg_has_role(r.oid, 'MEMBER')
                   AND (r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls))
                """, Boolean.class)), "papel com privilegios elevados");
        verificar(!Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT has_schema_privilege('public', 'CREATE')
                    OR has_database_privilege(current_database(), 'CREATE')
                    OR EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
                        WHERE n.nspname='public' AND pg_has_role(c.relowner, 'MEMBER'))
                """, Boolean.class)), "runtime proprietario ou com permissao DDL");
        verificar(Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM public.flyway_schema_history WHERE version='16' AND success)
                  AND NOT EXISTS (SELECT 1 FROM public.flyway_schema_history WHERE NOT success)
                """, Boolean.class)), "migracoes obrigatorias nao confirmadas");
        verificar(Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM public.empresas) AND EXISTS
                  (SELECT 1 FROM public.usuarios WHERE perfil='ADMIN' AND ativo=true)
                """, Boolean.class)), "inicializacao administrativa pendente");
        for (String tabela : HISTORICOS) {
            String nome = "public." + tabela;
            verificar(Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT has_table_privilege(?, 'SELECT') AND has_table_privilege(?, 'INSERT')
                       AND NOT has_table_privilege(?, 'DELETE') AND NOT has_table_privilege(?, 'TRUNCATE')
                       AND NOT has_table_privilege(?, 'UPDATE') AND NOT has_table_privilege(?, 'TRIGGER')
                    """, Boolean.class, nome, nome, nome, nome, nome, nome)), "permissoes de " + tabela);
            if ("autorizacoes_gerenciais".equals(tabela)) {
                verificar(Boolean.TRUE.equals(jdbc.queryForObject("""
                        SELECT has_column_privilege('public.autorizacoes_gerenciais','utilizado_em','UPDATE')
                           AND NOT EXISTS (SELECT 1 FROM pg_attribute a
                              WHERE a.attrelid='public.autorizacoes_gerenciais'::regclass
                                AND a.attnum>0 AND NOT a.attisdropped AND a.attname<>'utilizado_em'
                                AND has_column_privilege(a.attrelid,a.attnum,'UPDATE'))
                        """, Boolean.class)), "colunas de autorizacoes gerenciais");
            } else {
                verificar(!Boolean.TRUE.equals(jdbc.queryForObject(
                        "SELECT has_any_column_privilege(?, 'UPDATE')", Boolean.class, nome)),
                        "UPDATE por coluna em " + tabela);
            }
        }
    }

    private static void verificar(boolean ok, String motivo) {
        if (!ok) throw new IllegalStateException("Banco nao homologado para producao: " + motivo);
    }
}
