package br.com.pizzariapdv;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
@SpringBootTest(properties={
    "spring.datasource.url=jdbc:postgresql://localhost:5432/pizzaria_pdv_teste_v4",
    "spring.flyway.enabled=true", "spring.jpa.hibernate.ddl-auto=validate",
    "impressao.fila.habilitada=false"
})
class PizzariaPdvApplicationTests {
    @Test void contextLoads() {}
}
