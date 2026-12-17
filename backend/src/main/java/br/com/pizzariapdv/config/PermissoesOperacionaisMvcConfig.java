package br.com.pizzariapdv.config;

import br.com.pizzariapdv.model.OperacaoPermissao;
import br.com.pizzariapdv.service.PermissaoPerfilService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class PermissoesOperacionaisMvcConfig implements WebMvcConfigurer {
    private final PermissaoPerfilService permissoes;
    public PermissoesOperacionaisMvcConfig(PermissaoPerfilService permissoes) {
        this.permissoes = permissoes;
    }
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
                Object pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
                if (pattern == null) return true;
                OperacaoPermissao operacao = identificar(request.getMethod(), pattern.toString());
                if (operacao == null) return true;
                try {
                    permissoes.exigir(operacao);
                    return true;
                } catch (AccessDeniedException e) {
                    response.setStatus(403);
                    response.setContentType("application/json;charset=UTF-8");
                    response.getWriter().write("{\"erro\":\"Operação bloqueada ou exige autorização gerencial.\"}");
                    return false;
                }
            }
        }).addPathPatterns("/api/caixa/**", "/api/impressora/**", "/api/produtos", "/api/produtos/**");
    }
    static OperacaoPermissao identificar(String metodo, String rota) {
        if ("POST".equals(metodo)) {
            return switch (rota) {
                case "/api/caixa/abrir" -> OperacaoPermissao.ABRIR_CAIXA;
                case "/api/impressora/fila/{id}/reimprimir", "/api/impressora/fila/{id}/tentar-novamente", "/api/impressora/fila/{id}/recuperar", "/api/impressora/imprimir/{pedidoId}", "/api/impressora/cozinha/{pedidoId}", "/api/impressora/entrega/{pedidoId}" -> OperacaoPermissao.REIMPRIMIR;
                case "/api/produtos" -> OperacaoPermissao.ALTERAR_PRECO;
                default -> null;
            };
        }
        if (("PUT".equals(metodo) || "PATCH".equals(metodo)) && "/api/produtos/{id}".equals(rota)) return OperacaoPermissao.ALTERAR_PRECO;
        return null;
    }
}
