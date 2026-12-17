import { useEffect, useState } from "react";
import { Plus, RefreshCw, Pencil, Search } from "lucide-react";
import { usuarioLogado, mensagemErro } from "../services/api";
import {
  listarUsuarios,
  salvarUsuario,
  desativarUsuario,
} from "../services/usuarioService";
import UsuarioFormulario, {
  PERFIS,
} from "../components/usuarios/UsuarioFormulario";
import Acessos from "../components/usuarios/Acessos";
import {Link} from "react-router-dom";
const normalizar=t=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export default function Usuarios() {
  const atual = usuarioLogado();
  const admin = String(atual?.perfil || "").toUpperCase() === "ADMIN";
  const [lista, setLista] = useState([]),
    [busca, setBusca] = useState(""),
    [perfil, setPerfil] = useState(""),
    [situacao, setSituacao] = useState(""),
    [modal, setModal] = useState(null),
    [ocupado, setOcupado] = useState(false),
    [carregando, setCarregando] = useState(true),
    [erro, setErro] = useState(""),
    [erroForm, setErroForm] = useState(""),
    [aviso, setAviso] = useState("");
  const proprio = (u) =>
    String(u?.id) === String(atual?.id) ||
    (!!u?.email && u.email.toLowerCase() === atual?.email?.toLowerCase());
  async function carregar() {
    setCarregando(true);
    setErro("");
    try {
      const usuarios=await listarUsuarios();
      if(!Array.isArray(usuarios)) throw new Error("Lista inválida");
      setLista(usuarios.sort((a,b)=>Number(b.ativo)-Number(a.ativo)||a.nome.localeCompare(b.nome,"pt-BR")));
    } catch (e) {
      setLista([]);
      setErro(mensagemErro(e));
    } finally {
      setCarregando(false);
    }
  }
  useEffect(() => {
    if (admin) carregar();
  }, [admin]);
  function abrir(u) {
    setErroForm("");
    setAviso("");
    setModal({ usuario: u });
  }
  async function salvar(d) {
    const antes=modal.usuario;
    const mudancas=[];
    if(antes&&antes.perfil!==d.perfil) mudancas.push(PERFIS[antes.perfil]+" → "+PERFIS[d.perfil]);
    if(!antes&&d.perfil==="ADMIN") mudancas.push("Conceder acesso de administrador");
    if(antes&&antes.ativo!==d.ativo) mudancas.push(d.ativo?"Ativar conta":"Desativar conta");
    if(antes&&d.senha) mudancas.push("Redefinir senha");
    if(mudancas.length&&!window.confirm([d.nome,...mudancas,"Confirmar alterações?"].join("\n")))return;
    setOcupado(true);
    setErroForm("");
    try {
      await salvarUsuario(modal.usuario?.id, d);
      setModal(null);
      setAviso("Usuário salvo.");
      await carregar();
    } catch (e) {
      setErroForm(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }
  async function alternar(u) {
    if (
      proprio(u) ||
      !window.confirm(
        `${u.ativo ? "Desativar" : "Ativar"} a conta de ${u.nome}?`,
      )
    )
      return;
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      if (u.ativo) await desativarUsuario(u.id);
      else
        await salvarUsuario(u.id, {
          nome: u.nome,
          email: u.email,
          perfil: u.perfil,
          ativo: true,
          senha: null,
        });
      setAviso("Situação atualizada.");
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  }
  if (!admin)
    return (
      <section className="usr-page ac177">
        <p role="alert">Acesso exclusivo do administrador.</p>
      </section>
    );
  const filtrados = lista.filter(
    (u) =>
      normalizar("#"+u.id+" "+u.nome+" "+u.email).includes(normalizar(busca.trim())) &&
      (!perfil || u.perfil === perfil) &&
      (!situacao || String(u.ativo) === situacao),
  );
  return (
    <section className="usr-page ac177">
      <Acessos aba="usuarios">
        <button onClick={carregar} disabled={carregando||ocupado}><RefreshCw size={15}/>Atualizar</button>
        <button className="usr-primary" onClick={()=>abrir(null)} disabled={ocupado||carregando}><Plus size={16}/>Novo usuário</button>
      </Acessos>
      <div className="usr-stats">
        {[
          ["Total", lista.length],
          ["Ativos", lista.filter((u) => u.ativo).length],
          ["Inativos", lista.filter((u) => !u.ativo).length],
          ["Administradores ativos", lista.filter((u) => u.ativo && u.perfil === "ADMIN").length],
        ].map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <strong>{carregando?"…":v}</strong>
          </div>
        ))}
      </div>
      <div className="usr-panel">
        <div className="usr-filters">
          <label className="usr-search">
            <Search size={17} />
            <input
              aria-label="Pesquisar usuários"
              placeholder="Nome, e-mail ou #ID"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </label>
          <select
            aria-label="Filtrar perfil"
            value={perfil}
            onChange={(e) => setPerfil(e.target.value)}
          >
            <option value="">Todos os perfis</option>
            {Object.entries(PERFIS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar situação"
            value={situacao}
            onChange={(e) => setSituacao(e.target.value)}
          >
            <option value="">Todas as situações</option>
            <option value="true">Ativos</option>
            <option value="false">Inativos</option>
          </select>
          <button disabled={!busca&&!perfil&&!situacao} onClick={()=>{setBusca("");setPerfil("");setSituacao("");}}>
            Limpar filtros
          </button>
        </div>
        {erro && (
          <p className="usr-error" role="alert">
            {erro}
          </p>
        )}
        {aviso && (
          <p className="usr-aviso" role="status">
            {aviso}
          </p>
        )}
        <div className="usr-table">
          <table>
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Perfil</th>
                <th>Cadastro</th><th>Situação</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {carregando ? (
                <tr>
                  <td colSpan={5}>Carregando...</td>
                </tr>
              ) : filtrados.length === 0 ? (
                <tr>
                  <td colSpan={5}>Nenhum usuário encontrado.</td>
                </tr>
              ) : (
                filtrados.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>
                        {u.nome}
                        {proprio(u) ? " (você)" : ""}
                      </strong>
                      <small>#{u.id} · {u.email}</small>
                    </td>
                    <td><Link to={"/permissoes?perfil="+u.perfil} title="Ver permissões deste perfil">{PERFIS[u.perfil] || u.perfil}</Link></td>
                    <td>{u.criadoEm?new Date(u.criadoEm).toLocaleDateString("pt-BR"):"—"}</td>
                    <td>
                      <span className={u.ativo ? "usr-on" : "usr-off"}>
                        {u.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td>
                      <div className="usr-actions">
                        <button disabled={ocupado} onClick={() => abrir(u)}>
                          <Pencil size={14} /> Editar
                        </button>
                        <button
                          disabled={ocupado || proprio(u)}
                          onClick={() => alternar(u)}
                        >
                          {u.ativo ? "Desativar" : "Ativar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="usr-count">
          {filtrados.length} de {lista.length} usuários
        </div>
      </div>
      {modal && (
        <UsuarioFormulario
          usuario={modal.usuario}
          proprio={modal.usuario && proprio(modal.usuario)}
          salvar={salvar}
          fechar={() => setModal(null)}
          ocupado={ocupado}
          erro={erroForm}
        />
      )}
    </section>
  );
}
