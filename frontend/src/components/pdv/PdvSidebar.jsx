import Marca from "../Marca180";
import { useState } from "react";
import { Menu, LogOut, X, ChevronDown, PanelLeftClose } from "lucide-react";
import { obterMenuPorPerfil } from "../layout/menuConfig";

const setores = [
  ["Operacional", ["/caixa", "/mesas"]],
  ["Cadastros", ["/produtos", "/categorias"]],
  ["Administrativo", ["/dashboard", "/empresa", "/usuarios", "/permissoes", "/auditoria"]],
  ["Gerencial", ["/estoque", "/relatorios"]],
  ["Configurações", ["/impressora"]],
];

export default function PdvSidebar({
  moduloAtivo, usuario, nomeEmpresa, logo, aberto, bloqueado, saindo, erroLogout,
  aoSelecionar, aoVoltar, aoSair, aoFechar,
}) {
  const [compacto, definirCompacto] = useState(false);
  const travado = bloqueado || saindo;
  const [fechados, definirFechados] = useState({});
  const itens = obterMenuPorPerfil(usuario.perfil).flatMap(grupo => grupo.itens);
  const permitidos = new Map(itens.map(item => [item.para, item]));
  function alternar(nome) {
    definirFechados(anteriores => ({...anteriores, [nome]: !anteriores[nome]}));
  }
  const acao = compacto ? "Expandir menu" : "Recolher menu";
  const Alternar = compacto ? Menu : PanelLeftClose;
  return (
    <>
      {aberto && <button className="op-fundo" type="button" onClick={aoFechar} aria-label="Fechar painel"/>}
      <aside className="op-lateral" data-aberto={aberto} data-compacto={compacto} aria-label="Menu operacional">
        <div className="op-marca">
          <Marca compacta nome={nomeEmpresa} logo={logo} />
          <button className="op-toggle" type="button" onClick={() => definirCompacto(!compacto)}
            title={acao} aria-label={acao}><Alternar size={18}/></button>
          <button className="op-menu" type="button" aria-label="Fechar menu" onClick={aoFechar}><X size={20}/></button>
        </div>
        <nav aria-label="Setores">
          {setores.map(([titulo, rotas]) => {
            const links = rotas.map(rota => permitidos.get(rota)).filter(Boolean);
            if (!links.length) return null;
            const fechado = Boolean(fechados[titulo]);
            return (
              <section className="op-grupo" key={titulo}>
                <button className="op-grupo-titulo" type="button" aria-expanded={!fechado}
                  onClick={() => alternar(titulo)}>
                  {titulo}<ChevronDown size={14} aria-hidden="true"/>
                </button>
                <div className="op-links" data-fechado={fechado}>
                  {links.map(({para, rotulo, icone: Icone}) => {
                    const caixa = para === "/caixa";
                    const nome = para === "/mesas" ? "Cadastro de mesas" : rotulo;
                    return (
                      <button key={para} type="button" title={nome} aria-label={nome}
                        aria-current={(caixa ? moduloAtivo === "CAIXA" : moduloAtivo === para) ? "page" : undefined}
                        disabled={travado}
                        onClick={() => caixa ? aoSelecionar("CAIXA") : aoVoltar(para)}>
                        <Icone size={17} aria-hidden="true"/><span>{nome}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </nav>
        {erroLogout && <small role="alert">{erroLogout}</small>}
        <button type="button" aria-label="Sair" title="Sair" disabled={travado} onClick={aoSair}>
          <LogOut size={18}/><span>{saindo ? "Saindo…" : "Sair"}</span>
        </button>
      </aside>
    </>
  );
}
