package br.com.pizzariapdv.service;

import br.com.pizzariapdv.repository.EmpresaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Map;

@Service
@Transactional(readOnly = true)
public class PublicoService {
    private final EmpresaRepository repository;
    public PublicoService(EmpresaRepository repository) { this.repository = repository; }
    public Map<String, Object> empresa() {
        return repository.findAll().stream().findFirst()
                .<Map<String, Object>>map(e -> Map.of("nome", e.getNome()))
                .orElse(Map.of("nome", "Pizzaria PDV Pro"));
    }
}
