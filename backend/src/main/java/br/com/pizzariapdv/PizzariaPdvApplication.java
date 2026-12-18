package br.com.pizzariapdv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.PropertySource;
@SpringBootApplication
@PropertySource("classpath:pdv-defaults.properties")
public class PizzariaPdvApplication {
    public static void main(String[] args) {
        SpringApplication.run(PizzariaPdvApplication.class, args);
    }
}
