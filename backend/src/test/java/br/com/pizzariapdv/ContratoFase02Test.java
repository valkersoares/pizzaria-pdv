package br.com.pizzariapdv;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.orm.jpa.support.OpenEntityManagerInViewInterceptor;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:postgresql://localhost:5432/pizzaria_pdv_teste_v4",
    "spring.flyway.enabled=true", "spring.jpa.hibernate.ddl-auto=validate",
    "impressao.fila.habilitada=false"
})
class ContratoFase02Test {
    @Autowired @Qualifier("requestMappingHandlerMapping") RequestMappingHandlerMapping mappings;
    @Autowired ApplicationContext contexto;
    @Autowired Environment ambiente;

    @Test void rotasRegistradasCorrespondemAoInventario() throws Exception {
        var recurso=getClass().getResourceAsStream("/contrato-rotas-api.txt");
        assertNotNull(recurso);
        var esperadas=new TreeSet<String>();
        try (var leitor=new BufferedReader(new InputStreamReader(recurso,StandardCharsets.UTF_8))) {
            leitor.lines().filter(l->!l.isBlank()).forEach(esperadas::add);
        }
        var reais=new TreeSet<String>();
        mappings.getHandlerMethods().forEach((info,handler)-> {
            if (!handler.getBeanType().getPackageName().startsWith("br.com.pizzariapdv")) return;
            for (String caminho:info.getPatternValues()) {
                if (!caminho.startsWith("/api/")) continue;
                for (var metodo:info.getMethodsCondition().getMethods()) reais.add(metodo.name()+" "+caminho);
            }
        });
        assertFalse(esperadas.isEmpty());
        assertEquals(esperadas,reais);
    }

    @Test void osivDesligadoECarregamentoEmLotesConfigurado() {
        assertEquals("false",ambiente.getProperty("spring.jpa.open-in-view"));
        assertEquals("32",ambiente.getProperty("spring.jpa.properties.hibernate.default_batch_fetch_size"));
        assertTrue(contexto.getBeansOfType(OpenEntityManagerInViewInterceptor.class).isEmpty());
    }
}
