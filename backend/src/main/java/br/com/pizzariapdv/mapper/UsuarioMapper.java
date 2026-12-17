package br.com.pizzariapdv.mapper;
import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.dto.UsuarioResponse;
public final class UsuarioMapper {
    private UsuarioMapper() {}
    public static UsuarioResponse resposta(Usuario u) {
        return new UsuarioResponse(u.getId(), u.getEmpresaId(), u.getNome(), u.getEmail(), u.getPerfil(), u.getAtivo(), u.getCriadoEm());
    }
}
