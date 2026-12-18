package br.com.pizzariapdv;

import br.com.pizzariapdv.controller.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import static org.junit.jupiter.api.Assertions.assertFalse;

class ContratoParametrosControllersTest {
    @ParameterizedTest
    @ValueSource(classes = {
            AdicionalTamanhoController.class,
            ConferenciaTurnoController.class,
            ConfiguracaoImpressaoController.class,
            EntregadorController.class,
            FilaImpressaoController.class,
            GrupoAdicionalController.class,
            GrupoAdicionalItemController.class,
            HistoricoAuditoriaController.class,
            ImpressoraController.class,
            PermissaoPerfilController.class,
            SaborController.class,
            SenhaController.class,
            UsuarioController.class
    })
    void parametrosHttpDevemTerNomeExplicito(Class<?> controller) {
        for (var metodo : controller.getDeclaredMethods()) {
            for (var parametro : metodo.getParameters()) {
                var caminho = parametro.getAnnotation(PathVariable.class);
                if (caminho != null) {
                    assertFalse(caminho.name().isBlank() && caminho.value().isBlank(), metodo.toString());
                }
                var consulta = parametro.getAnnotation(RequestParam.class);
                if (consulta != null) {
                    assertFalse(consulta.name().isBlank() && consulta.value().isBlank(), metodo.toString());
                }
            }
        }
    }
}
