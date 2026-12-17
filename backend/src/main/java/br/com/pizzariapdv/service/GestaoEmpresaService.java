package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.GestaoEmpresa;
import br.com.pizzariapdv.dto.EmpresaRequest;
import br.com.pizzariapdv.mapper.EmpresaMapper;
import br.com.pizzariapdv.model.Empresa;
import br.com.pizzariapdv.repository.EmpresaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.Base64;
import java.io.ByteArrayInputStream;
import javax.imageio.ImageIO;

@Service
@PreAuthorize("hasRole('ADMIN')")
public class GestaoEmpresaService {
    private final EmpresaRepository empresas;
    private final EmpresaAtual sessao;

    public GestaoEmpresaService(EmpresaRepository empresas, EmpresaAtual sessao) {
        this.empresas=empresas;
        this.sessao=sessao;
    }

    private GestaoEmpresa resposta(Empresa e){
        return new GestaoEmpresa(e.getId(),e.getVersaoGestao(),
                new EmpresaRequest(e.getNome(),e.getCnpj(),e.getTelefone(),e.getEndereco()),
                EmpresaMapper.preferencias(e));
    }

    @Transactional(readOnly=true)
    public GestaoEmpresa consultar(){
        return resposta(empresas.findById(sessao.idObrigatorio())
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND)));
    }

    @Transactional
    public GestaoEmpresa salvar(GestaoEmpresa dto){
        Long id=sessao.idObrigatorio();
        if(!id.equals(dto.empresaId()))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        var op=dto.preferencias().operacao();
        if(op.semana().stream().anyMatch(d->d.aberto()&&d.inicio().equals(d.fim())))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Horários iguais.");
        if(op.logo()!=null&&!imagemValida(op.logo()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Logomarca inválida.");
        Empresa e=empresas.buscarParaAtualizacao(id)
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        if(!dto.versao().equals(e.getVersaoGestao()))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Cadastro alterado. Atualize a página.");
        EmpresaMapper.aplicar(e,dto.cadastro());
        EmpresaMapper.gravarPreferencias(e,dto.preferencias());
        return resposta(empresas.saveAndFlush(e));
    }

    private static boolean imagemValida(String logo){
        String prefixo="data:image/png;base64,";
        if(!logo.startsWith(prefixo))return false;
        try{
            byte[] bytes=Base64.getDecoder().decode(logo.substring(prefixo.length()));
            if(bytes.length>102400)return false;
            try(var entrada=ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))){
                var leitor=ImageIO.getImageReadersByFormatName("png").next();
                try{
                    leitor.setInput(entrada);
                    int w=leitor.getWidth(0),h=leitor.getHeight(0);
                    return w>0&&h>0&&w<=320&&h<=320&&leitor.read(0)!=null;
                }finally{leitor.dispose();}
            }
        }catch(Exception e){return false;}
    }
}
