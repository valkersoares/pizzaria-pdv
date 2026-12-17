import { useEffect, useRef, useState } from "react";

import {
  Banknote,
  CreditCard,
  QrCode,
  Ticket,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Wallet,
  Users,
  Minus,
} from "lucide-react";

import { createPortal } from "react-dom";

import { FORMAS_PAGAMENTO, mensagemErro } from "../../services/api";

import "../../styles/modal-pagamento.css";

// ==================================================
// FORMAS DE PAGAMENTO
// ==================================================

const ICONES = {
  DINHEIRO: Banknote,
  PIX: QrCode,
  DEBITO: CreditCard,
  CREDITO: CreditCard,
  VOUCHER: Ticket,
};

// ==================================================
// FUNCOES FINANCEIRAS
// ==================================================

function dinheiro(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function centavos(valor) {
  const texto = String(valor ?? "")
    .trim()
    .replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    return null;
  }

  const [inteiro, decimal = ""] = texto.split(".");

  const resultado = Number(inteiro) * 100 + Number(decimal.padEnd(2, "0"));

  if (
    !Number.isSafeInteger(resultado) ||
    resultado < 0 ||
    resultado > 9999999999
  ) {
    return null;
  }

  return resultado;
}

// ==================================================
// MODAL DE PAGAMENTO
// ==================================================

export default function ModalPagamento({
  total = 0,
  totalPagoAnterior = 0,
  saldoPendente = null,
  permitirParcial = false,
  pedidoId = null,
  modalidade = "BALCAO",
  ocupado = false,
  erro = "",
  aoFechar,
  aoConfirmar,
}) {
  const [pessoas, setPessoas] = useState(2);
  const [modo, setModo] = useState("SIMPLES");
  const [forma, setForma] = useState("PIX");
  const [recebido, setRecebido] = useState("");
  const [valorParcial, setValorParcial] = useState("");
  const [pagamentos, setPagamentos] = useState([]);
  const [erroLocal, setErroLocal] = useState("");
  const [processando, setProcessando] = useState(false);

  const bloqueio = useRef(false);
  const dialogoRef = useRef(null);
  const proximoId = useRef(1);

  const bloqueado = ocupado || processando;

  const parcialHabilitado = permitirParcial === true && modalidade === "MESA";

  // ==================================================
  // RESUMO FINANCEIRO
  // ==================================================

  const totalComandaCentavos = centavos(total);

  const pagoAnteriorCentavos = centavos(totalPagoAnterior);

  const totalCentavos = centavos(
    saldoPendente === null ? total : saldoPendente,
  );

  const totalValido =
    totalComandaCentavos !== null &&
    pagoAnteriorCentavos !== null &&
    totalCentavos !== null &&
    totalCentavos > 0 &&
    pagoAnteriorCentavos + totalCentavos === totalComandaCentavos;

  const totalPago = pagamentos.reduce(
    (soma, pagamento) => soma + pagamento.valor,
    0,
  );

  const restante = Math.max(0, (totalCentavos ?? 0) - totalPago);

  const simples = modo === "SIMPLES";
  const dividido = modo === "DIVIDIR";
  const faltam = pessoas - pagamentos.length;
  // Repartir apenas o saldo ainda em aberto, em centavos inteiros.
  const cota = faltam > 0 ? Math.ceil(restante / faltam) : 0;
  const valorAtual = simples ? totalCentavos : dividido ? cota : centavos(valorParcial);
  const rascunho = modo === "COMBINADO" && (valorParcial.trim() || recebido.trim());
  const moeda = valor => valor == null ? "—" : dinheiro(valor / 100);
  const escrever = valor => (valor / 100).toFixed(2).replace(".",",");
  const nome = id => FORMAS_PAGAMENTO.find(f=>f.valor===id)?.nome ?? id;
  const editarValor = texto => {setValorParcial(texto);setRecebido("");setErroLocal("");};
  const pronto = !simples && totalValido && restante===0;
  const maxPessoas = Math.min(99, totalCentavos || 0);
  const recebidoCentavos = centavos(recebido);
  const alerta = !totalValido ? "Confira os valores do pedido. O saldo não corresponde ao total menos o que já foi pago."
    : modo==="COMBINADO" && valorParcial && !valorAtual ? "Informe um valor positivo com até duas casas decimais."
    : modo==="COMBINADO" && valorAtual>restante ? "O valor da parte ultrapassa o saldo. Para dar troco, use o campo Dinheiro recebido."
    : forma==="DINHEIRO" && recebido && recebidoCentavos===null ? "Confira o valor em dinheiro."
    : forma==="DINHEIRO" && recebido && recebidoCentavos<valorAtual ? "Faltam "+moeda(valorAtual-recebidoCentavos)+" em dinheiro." : "";
  function voltar(){
    if(bloqueado || bloqueio.current) return;
    if((pagamentos.length || recebido || valorParcial) && !window.confirm("Sair e descartar os valores digitados nesta janela?")) return;
    aoFechar?.();
  }



  const trocoAtual =
    forma === "DINHEIRO" && recebidoCentavos !== null && valorAtual !== null
      ? Math.max(0, recebidoCentavos - valorAtual)
      : 0;

  const trocoAcumulado = pagamentos.reduce(
    (soma, pagamento) => soma + pagamento.recebido - pagamento.valor,
    0,
  );

  const podeAdicionar =
    totalValido &&
    valorAtual !== null &&
    valorAtual > 0 &&
    valorAtual <= restante &&
    (forma !== "DINHEIRO" ||
      (recebidoCentavos !== null && recebidoCentavos >= valorAtual));

  const podeConfirmar =
    totalValido &&
    !bloqueado &&
    (!simples
      ? pagamentos.length > 0 && totalPago === totalCentavos
      : forma !== "DINHEIRO" ||
        (recebidoCentavos !== null && recebidoCentavos >= totalCentavos));

  const podeRegistrarParcial =
    parcialHabilitado &&
    totalValido &&
    !bloqueado &&
    !simples && !rascunho && !recebido &&
    pagamentos.length > 0 &&
    totalPago > 0 &&
    totalPago < totalCentavos;

  // ==================================================
  // CONTROLE DO MODAL
  // ==================================================

  useEffect(() => {
    const elementoAnterior = document.activeElement;
    const overflowAnterior = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    dialogoRef.current?.focus();

    return () => {
      document.body.style.overflow = overflowAnterior;

      elementoAnterior?.focus?.();
    };
  }, []);

  useEffect(() => {
    function teclado(evento) {
      if (evento.key === "Escape" && !bloqueado && !bloqueio.current) {
        voltar();
      }

      if (evento.key === "Tab") {
        const elementos = Array.from(
          dialogoRef.current?.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]',
          ) || [],
        );

        if (!elementos.length) {
          evento.preventDefault();
          return;
        }

        const primeiro = elementos[0];
        const ultimo = elementos[elementos.length - 1];

        if (
          evento.shiftKey &&
          (document.activeElement === primeiro ||
            document.activeElement === dialogoRef.current)
        ) {
          evento.preventDefault();
          ultimo.focus();
        } else if (!evento.shiftKey && document.activeElement === ultimo) {
          evento.preventDefault();
          primeiro.focus();
        }
      }
    }

    document.addEventListener("keydown", teclado);

    return () => document.removeEventListener("keydown", teclado);
  }, [bloqueado, aoFechar, pagamentos, recebido, valorParcial]);

  // ==================================================
  // COMPOSICAO DOS PAGAMENTOS
  // ==================================================

  function trocarModo(novoModo) {
    if (bloqueado || novoModo === modo) return;

    if (
      (pagamentos.length > 0 || recebido || valorParcial) &&
      !window.confirm("Descartar a composição de pagamentos atual?")
    ) {
      return;
    }

    setModo(novoModo);
    setPagamentos([]);
    setRecebido("");
    setValorParcial("");
    setErroLocal("");
  }

  function escolherForma(novaForma) {
    if (bloqueado) return;

    setForma(novaForma);
    setRecebido("");
    setErroLocal("");
  }

  function adicionarPagamento() {
    if (bloqueado || !podeAdicionar || simples || pronto) return;

    const pagamento = {
      id: proximoId.current++,
      forma,
      valor: valorAtual,
      recebido: forma === "DINHEIRO" ? recebidoCentavos : valorAtual,
    };

    setPagamentos((lista) => [...lista, pagamento]);

    setValorParcial("");
    setRecebido("");
    setErroLocal("");
  }

  function removerPagamento(id) {
    if (bloqueado) return;

    setPagamentos((lista) => lista.filter((pagamento) => pagamento.id !== id));
    setRecebido("");
    setValorParcial("");

    setErroLocal("");
  }

  // ==================================================
  // CONFIRMACAO FINANCEIRA
  // ==================================================

  async function confirmar(parcial = false) {
    if (bloqueio.current || bloqueado) return;

    if (parcial && !podeRegistrarParcial) return;

    if (!parcial && !podeConfirmar) return;

    if (typeof aoConfirmar !== "function") {
      setErroLocal("Pagamento ainda não integrado.");
      return;
    }

    bloqueio.current = true;

    setProcessando(true);
    setErroLocal("");

    try {
      const lista =
        modo === "SIMPLES"
          ? [
              {
                forma,
                valor: totalCentavos / 100,
                valorRecebido:
                  forma === "DINHEIRO"
                    ? recebidoCentavos / 100
                    : totalCentavos / 100,
              },
            ]
          : pagamentos.map((pagamento) => ({
              forma: pagamento.forma,
              valor: pagamento.valor / 100,
              valorRecebido: pagamento.recebido / 100,
            }));

      await aoConfirmar(lista, {
        parcial,
      });
    } catch (e) {
      setErroLocal(mensagemErro(e));
    } finally {
      bloqueio.current = false;
      setProcessando(false);
    }
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return createPortal(
    <div className="mp-fundo">
      <section
        ref={dialogoRef}
        tabIndex={-1}
        className="mp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mp-titulo"
      >
        <header className="mp-head">
          <Wallet size={21}/><h2 id="mp-titulo">Receber pagamento</h2>
          <span>{modalidade==="MESA"?"Mesa":modalidade==="DELIVERY"?"Delivery":"Balcão"}{pedidoId ? " · Pedido #"+pedidoId : ""}</span>
          <button disabled={bloqueado} onClick={voltar} aria-label="Fechar"><X size={18}/></button>
        </header>
        <div className="mp-work">
          <main>
            <nav aria-label="Modo de recebimento">
              {[["SIMPLES","Uma forma"],["COMBINADO","Combinar"],["DIVIDIR","Dividir conta"]].map(([id,titulo])=>
                <button key={id} aria-pressed={modo===id} disabled={bloqueado || (id==="DIVIDIR" && maxPessoas<2)}
                  onClick={()=>trocarModo(id)}>{titulo}</button>)}
            </nav>
            {dividido && <div className="mp-split">
              <div><Users size={16}/> Pessoas
                <button aria-label="Menos pessoas" disabled={bloqueado || pessoas<=2 || !!pagamentos.length} onClick={()=>{setPessoas(pessoas-1);setRecebido("")}}><Minus size={15}/></button>
                <b>{pessoas}</b>
                <button aria-label="Mais pessoas" disabled={bloqueado || pessoas>=maxPessoas || !!pagamentos.length} onClick={()=>{setPessoas(pessoas+1);setRecebido("")}}><Plus size={15}/></button>
              </div>
              {!pronto && <p>Parte {pagamentos.length+1} de {pessoas} <strong>{moeda(cota)}</strong></p>}
            </div>}
            {pronto ? <div className="mp-ready"><CheckCircle2 size={30}/><strong>Saldo distribuído</strong>
              <span>Confira os valores e confirme o recebimento.</span></div> : <>
              <h3>Forma de pagamento</h3>
              <div className="mp-methods">
                {FORMAS_PAGAMENTO.map(item=>{
                  const Icone=ICONES[item.valor];
                  return <button key={item.valor} disabled={bloqueado} aria-pressed={forma===item.valor} onClick={()=>escolherForma(item.valor)}>
                    <Icone size={19}/>{item.valor==="CREDITO"?"Crédito":item.valor==="DEBITO"?"Débito":item.nome}
                  </button>;
                })}
              </div>
              {modo==="COMBINADO" && <div className="mp-field">
                <label htmlFor="mp-parte">Valor desta parte (R$)</label>
                <div><input id="mp-parte" inputMode="decimal" autoComplete="off" placeholder="0,00" value={valorParcial}
                  disabled={bloqueado} onChange={e=>editarValor(e.target.value)}/>
                  <button disabled={bloqueado || restante<2} onClick={()=>editarValor(escrever(Math.ceil(restante/2)))}>Metade</button>
                  <button disabled={bloqueado} onClick={()=>editarValor(escrever(restante))}>Restante</button>
                </div>
              </div>}
              {forma==="DINHEIRO" ? <>
                <div className="mp-field">
                  <label htmlFor="mp-especie">Dinheiro recebido (R$)</label>
                  <div><input id="mp-especie" inputMode="decimal" placeholder="0,00" autoComplete="off" value={recebido}
                    disabled={bloqueado || !valorAtual || valorAtual>restante} onChange={e=>setRecebido(e.target.value)}/>
                    <button disabled={bloqueado || !valorAtual || valorAtual>restante} onClick={()=>setRecebido(escrever(valorAtual))}>Valor exato</button>
                  </div>
                </div>
                {valorAtual>0 && valorAtual<=restante && <div className="mp-notas">
                  {[500,1000,2000,5000,10000,20000].filter(v=>v>valorAtual).slice(0,4).map(v=>
                    <button key={v} disabled={bloqueado} onClick={()=>setRecebido(escrever(v))}>R$ {v/100}</button>)}
                </div>}
                <div className="mp-cash" aria-live="polite">Troco desta parte <strong>{moeda(trocoAtual)}</strong></div>
              </> : simples && <div className="mp-tip">{forma==="PIX"?"Confira o crédito na conta antes de confirmar o Pix.":"Confira a aprovação do pagamento antes de confirmar."}</div>}
              {!simples && <button className="mp-add" disabled={!podeAdicionar || bloqueado} onClick={adicionarPagamento}>
                <Plus size={16}/> Incluir {nome(forma)}{valorAtual>0 ? " · "+moeda(valorAtual):""}
              </button>}
            </>}
          </main>
          <aside>
            <h3>Resumo da cobrança</h3>
            <p>Total do pedido <b>{moeda(totalComandaCentavos)}</b></p>
            <p>Já recebido <b>{moeda(pagoAnteriorCentavos)}</b></p>
            <div className="mp-due">Saldo a receber <strong>{moeda(totalCentavos)}</strong></div>
            {simples ? <p>{nome(forma)}<b>{moeda(totalCentavos)}</b></p> : <>
              <h4>Valores a confirmar</h4>
              {!pagamentos.length && <small>Inclua cada parte para montar o pagamento.</small>}
              {pagamentos.map((pag,i)=><div className="mp-entry" key={pag.id}>
                <div>{nome(pag.forma)}{pag.recebido>pag.valor && <small>Recebido {moeda(pag.recebido)} · Troco {moeda(pag.recebido-pag.valor)}</small>}</div>
                <b>{moeda(pag.valor)}</b>
                <button disabled={bloqueado} aria-label={"Remover pagamento "+(i+1)} onClick={()=>removerPagamento(pag.id)}><Trash2 size={15}/></button>
              </div>)}
              <p>Falta distribuir <b>{moeda(restante)}</b></p>
              {trocoAcumulado>0 && <p>Troco total <b>{moeda(trocoAcumulado)}</b></p>}
              {parcialHabilitado && totalPago>0 && restante>0 && <small>O pagamento parcial mantém a mesa aberta com saldo de {moeda(restante)}.</small>}
            </>}
          </aside>
        </div>
        {(erroLocal || erro || alerta) && <div className="mp-warning" role="alert">{erroLocal || erro || alerta}</div>}
        <footer className="mp-actions">
          <button disabled={bloqueado} onClick={voltar}>Voltar</button>
          {podeRegistrarParcial && <button className="mp-primary" onClick={()=>confirmar(true)}>Registrar parcial · {moeda(totalPago)}</button>}
          {!podeRegistrarParcial && <button className="mp-primary" disabled={!podeConfirmar} onClick={()=>confirmar(false)}>
            <CheckCircle2 size={17}/>{bloqueado?"Processando…":(parcialHabilitado?"Quitar comanda":"Confirmar pagamento")+" · "+moeda(totalCentavos)}
          </button>}
        </footer>
      </section>
    </div>,document.body);
}
