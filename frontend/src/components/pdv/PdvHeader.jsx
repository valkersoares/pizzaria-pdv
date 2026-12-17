import {emFuncionamento} from "../../services/gestaoEmpresa";
import { Menu, ShoppingCart, UtensilsCrossed, Bike, PackageCheck, Maximize, Minimize, RefreshCw } from "lucide-react";
import { podeAcessarRota } from "../layout/menuConfig";

const abas = [
  ["BALCAO", "Balcão", ShoppingCart],
  ["MESA", "Mesas", UtensilsCrossed],
  ["DELIVERY", "Delivery", Bike],
  ["RETIRADA", "Retirada", PackageCheck],
];

function formatarData(valor) {
  if (!valor) return "--/--/----";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "--/--/----";
  }

  return data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatarHora(valor) {
  if (!valor) return "--:--";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "--:--";
  }

  return data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function PdvHeader({
  operacao,
  nomeEmpresa = "Pizzaria PDV Pro",
  usuario = {},
  moduloAtivo = "BALCAO",
  agora = null,
  caixaAberto = null,
  telaCheia = false,
  suportaTelaCheia = false,
  menuAberto = false,
  atualizando = false,
  bloqueado = false,
  aoSelecionar, quantidadeRetirada,
  aoAbrirMenu,
  aoAlternarTelaCheia,
  aoAtualizar,
}) {

  const operador = usuario.nome || usuario.email || usuario.usuario || "Operador";
  const status = caixaAberto === true ? "aberto" : caixaAberto === false ? "fechado" : "indefinido";
  const aberto=emFuncionamento(operacao,agora);
  const Tela = telaCheia ? Minimize : Maximize;
  const acaoTela = telaCheia ? "Sair da tela cheia" : "Ativar tela cheia";
  return (
    <header className="op-topo">
      <div className="op-faixa">
        <button className="op-menu" type="button" aria-label="Abrir menu" aria-expanded={menuAberto}
          disabled={bloqueado} onClick={aoAbrirMenu}><Menu size={20}/></button>
        <strong className="op-empresa" title={nomeEmpresa}>
          {operacao?.logo&&<img src={operacao.logo} alt="" style={{width:28,height:28,objectFit:"contain",verticalAlign:"middle",marginRight:8}}/>}
          {nomeEmpresa}
          {aberto!==null&&<small style={{fontWeight:400,marginLeft:10,fontSize:12}}>{aberto?"No horário de atendimento":"Fora do horário de atendimento"}</small>}
        </strong>
        <span className="op-operador" title={operador}>{operador}</span>
        <span className={"op-caixa op-"+status} role="status">Caixa {status}</span>
        <time title={formatarData(agora)}><span>{formatarData(agora)} · </span>{formatarHora(agora)}</time>
        <button type="button" aria-label="Atualizar informações" title="Atualizar informações"
          disabled={bloqueado || atualizando} onClick={aoAtualizar}>
          <RefreshCw size={17} className={atualizando ? "op-girar" : ""}/>
        </button>
        {suportaTelaCheia && <button type="button" title={acaoTela} aria-label={acaoTela}
          disabled={bloqueado} onClick={aoAlternarTelaCheia}><Tela size={17}/></button>}
      </div>
      {podeAcessarRota("/pdv", usuario.perfil) &&
        <nav className="op-abas" aria-label="Atendimento">
          {abas.map(([id, nome, Icone]) => (
            <button type="button" key={id} aria-pressed={id === moduloAtivo}
              disabled={bloqueado} onClick={() => aoSelecionar(id)}>
              <Icone size={17}/>{nome}
              {id === "RETIRADA" && quantidadeRetirada > 0 &&
                <b>{Math.min(99, quantidadeRetirada)}{quantidadeRetirada > 99 ? "+" : ""}</b>}
            </button>
          ))}
          {moduloAtivo === "CAIXA" && <strong>Caixa</strong>}
        </nav>}
    </header>
  );
}
