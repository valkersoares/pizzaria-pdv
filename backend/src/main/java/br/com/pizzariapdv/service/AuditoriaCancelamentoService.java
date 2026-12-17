package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.repository.UsuarioRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
public class AuditoriaCancelamentoService {
    private final EntityManager em;
    private final EmpresaAtual empresaAtual;
    private final UsuarioRepository usuarios;

    public AuditoriaCancelamentoService(EntityManager em, EmpresaAtual empresaAtual,
            UsuarioRepository usuarios) {
        this.em = em;
        this.empresaAtual = empresaAtual;
        this.usuarios = usuarios;
    }

    public String validarMotivo(String motivo) {
        if (motivo == null || motivo.isBlank() || motivo.strip().length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Informe o motivo do cancelamento (ate 500 caracteres).");
        }
        return motivo.strip();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrar(Pedido pedido, String motivo, BigDecimal recebido,
            BigDecimal estornado, String situacao, LocalDateTime agora) {
        Long empresa = empresaAtual.idObrigatorio();
        Long operador = empresaAtual.usuarioId();
        if (!empresa.equals(pedido.getEmpresaId()) || operador == null
                || !"CANCELADO".equals(pedido.getStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cancelamento nao autorizado.");
        }
        String nome = usuarios.findByIdAndEmpresaId(operador, empresa)
                .filter(u -> Boolean.TRUE.equals(u.getAtivo()))
                .map(Usuario::getNome)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Operador invalido."));
        em.createNativeQuery("""
                INSERT INTO auditoria_cancelamentos
                (empresa_id, pedido_id, usuario_id, operador, modalidade, motivo,
                 valor_pedido, valor_recebido, valor_estornado, situacao_financeira,
                 reservas_liberadas, cancelado_em)
                VALUES (:empresa, :pedido, :usuario, :operador, :modalidade, :motivo,
                        :total, :recebido, :estornado, :situacao, true, :agora)
                """)
                .setParameter("empresa", empresa)
                .setParameter("pedido", pedido.getId())
                .setParameter("usuario", operador)
                .setParameter("operador", nome)
                .setParameter("modalidade", pedido.getTipo())
                .setParameter("motivo", validarMotivo(motivo))
                .setParameter("total", pedido.getTotal())
                .setParameter("recebido", recebido)
                .setParameter("estornado", estornado)
                .setParameter("situacao", situacao)
                .setParameter("agora", agora)
                .executeUpdate();
    }
}
