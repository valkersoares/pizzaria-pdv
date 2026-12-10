package br.com.pizzariapdv.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Conditional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration
@EnableScheduling
@ConditionalOnProperty(
        name = "impressao.fila.habilitada",
        havingValue = "true",
        matchIfMissing = false
)
public class AgendamentoImpressaoConfig {
}