import { useEffect, useRef, useState } from "react";
import {
  Printer,
  Save,
  RefreshCw,
  Eye,
  Settings2,
  FileText,
} from "lucide-react";
import {logoValida} from "../components/Marca180";
import api, { empresaLogada, mensagemErro } from "../services/api";
import "../styles/impressao179.css";
import {BASE,FILA,setores,destino,titulo,data,vazio} from "../services/impressao179";
import useFila179 from "../hooks/useFila179";
import Fila179 from "./Fila179";
const usos={GERAL:"Padrão dos setores sem configuração própria",COZINHA:"Comandas, novos itens e cancelamentos",CAIXA:"Comprovantes de pedido e pagamento",DELIVERY:"Via de entrega"};
const normalizar = (d) => ({
  descricao: d.descricao || "Impressora",
  modo: d.modo || "ARQUIVO",
  nomeImpressora: d.nomeImpressora || "",
  ip: d.ip || "",
  porta: d.porta ?? 9100,
  larguraBobina: d.larguraBobina ?? 80,
  quantidadeVias: d.quantidadeVias ?? 1,
  ativo: d.ativo ?? true,
  impressaoAutomatica: d.impressaoAutomatica ?? true,
  corteAutomatico: d.corteAutomatico ?? true,
});
export default function Impressora() {
  const [aba, setAba] = useState("config");
  const [setor, setSetor] = useState("GERAL");
  const [configs, setConfigs] = useState([]);
  const [config, setConfig] = useState(null);
  const [salva, setSalva] = useState(null);
  const [dispositivos, setDispositivos] = useState([]);
  const [padrao, setPadrao] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const [ultimo,registrar]=useState(null);
  const [modeloTipo,tipo]=useState("COZINHA");
  const [falhaDispositivo,falhar]=useState(false);
  const [visual, setVisual] = useState(null);
  const fila=useFila179(aba==="fila",ocupado||!!visual);
  const modal=useRef(null);
  useEffect(()=>{
    if(!visual)return;
    const el=modal.current;
    el.showModal();
    return ()=>el.close();
  },[visual]);
  const lock = useRef(false);
  const alterado = JSON.stringify(config) !== JSON.stringify(salva);
  const herdado = setor !== "GERAL" && !configs.some((c) => c.setor === setor);
  const campo = (k, v) => setConfig((c) => ({ ...c, [k]: v }));
  const aviso = (texto, erro = false) => setMensagem({ texto, erro });
  useEffect(()=>{
    if(!alterado)return;
    const sair=e=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",sair);
    return ()=>window.removeEventListener("beforeunload",sair);
  },[alterado]);
  useEffect(()=>{
    if(!ultimo||!["PENDENTE","PROCESSANDO"].includes(ultimo.status))return;
    let ativo=true,vezes=0;
    const timer=setInterval(async()=>{
      if(++vezes>=15)clearInterval(timer);
      try{
        const {data}=await api.get(FILA+"/"+ultimo.id);
        if(ativo)registrar(prev=>prev?.id===data.id?data:prev);
      }catch{clearInterval(timer);}
    },2000);
    return ()=>{ativo=false;clearInterval(timer);};
  },[ultimo?.id,ultimo?.status]);
  async function executar(fn) {
    if (lock.current) return;
    lock.current = true;
    setOcupado(true);
    setMensagem(null);
    try {
      await fn();
    } catch (e) {
      aviso(mensagemErro(e), true);
    } finally {
      lock.current = false;
      setOcupado(false);
    }
  }
  async function carregarConfig(s) {
    const [a, b] = await Promise.all([api.get(BASE), api.get(`${BASE}/${s}`)]);
    setConfigs(a.data);
    const c = normalizar(b.data);
    setConfig(c);
    setSalva(c);
    setSetor(s);
    tipo(s==="GERAL"?"COZINHA":s);
  }
  async function dispositivosAtualizar() {
    try{
      const {data:d}=await api.get("/impressora/disponiveis",{timeout:10000});
      setDispositivos(Array.isArray(d.impressoras)?d.impressoras:[]);
      setPadrao(d.impressoraPadrao||"");falhar(!!d.erro);
    }catch{falhar(true);setDispositivos([]);setPadrao("");}
  }
  useEffect(() => {
    executar(async () => {
      await carregarConfig("GERAL");
      await dispositivosAtualizar();
    });
  }, []);
  function trocarSetor(s) {
    if (alterado && !window.confirm("Descartar alterações não salvas?")) return;
    executar(() => carregarConfig(s));
  }
  function trocarAba(a) {
    if (lock.current) return;
    setAba(a);
    if(a==="fila")fila.atualizar();
  }
  async function salvar(e) {
    e.preventDefault();
    await executar(async () => {
      const c = {
        ...config,
        descricao: config.descricao.trim(),
        nomeImpressora: config.nomeImpressora.trim(),
        ip: config.ip.trim(),
        porta: Number(config.porta),
        larguraBobina: Number(config.larguraBobina),
        quantidadeVias: Number(config.quantidadeVias),
      };
      if (!c.descricao || (c.modo === "USB" && !c.nomeImpressora))
        throw new Error("Informe a descrição e a impressora USB.");
      if (c.modo === "REDE" && !/^\d{1,3}(\.\d{1,3}){3}$/.test(c.ip))
        throw new Error("Informe um IPv4 válido.");
      if(c.modo==="REDE"&&c.ip.split(".").some(v=>Number(v)>255))throw Error("Cada parte do IP deve estar entre 0 e 255.");
      if(!window.confirm("Salvar em "+setores[setor]+"? Destino: "+destino(c)+". Documentos pendentes podem usar a nova configuração."))return;
      const {data:salvo}=await api.put(BASE+"/"+setor,c);
      if(salvo?.setor!==setor)throw Error("Atualize para conferir a gravação.");
      setConfigs(atuais=>[...atuais.filter(x=>x.setor!==setor),salvo]);
      setConfig(normalizar(salvo));setSalva(normalizar(salvo));
      aviso("Configuração salva.");
    });
  }
  function testar() {
    if(!window.confirm("Enviar teste para "+destino(salva)+" · "+salva.quantidadeVias+" via(s)?"))return;
    executar(async()=>{
      try{
        const {data:d}=await api.post(BASE+"/"+setor+"/teste",{}, {timeout:15000});
        if(!d?.id)throw Error();
        registrar(d);
      }catch(e){
        aviso(e.response?.status<500?mensagemErro(e):"Teste sem confirmação. Consulte a fila antes de repetir.",true);
      }
    });
  }
  function modelo(){
    const n=Number(config.larguraBobina)===58?32:48;
    const traco="-".repeat(n);
    const exemplos={
      COZINHA:["COMANDA DE COZINHA","Mesa 4 · Pedido #123",traco,"1 x Pizza Calabresa (grande)","    Borda de catupiry","    Sem cebola","2 x Refrigerante 2 L"],
      CAIXA:["COMPROVANTE DE PEDIDO","NAO COMPROVA PAGAMENTO",traco,"1 x Pizza Calabresa     R$ 49,90","2 x Refrigerante 2 L    R$ 24,00",traco,"TOTAL                   R$ 73,90"],
      DELIVERY:["VIA DE ENTREGA","Pedido #123 · Cliente exemplo","Rua Exemplo, 25 · Centro",traco,"Produtos                R$ 73,90","Entrega                  R$ 6,00","TOTAL                   R$ 79,90"]
    };
    return ["MODELO · SEM VALOR FISCAL","=".repeat(n),...exemplos[modeloTipo],traco,"DOCUMENTO DE EXEMPLO"].join("\n");
  }
  function ver(id){
    executar(async()=>{const {data:d}=await api.get(FILA+"/"+id);setVisual(d);});
  }
  const logo=logoValida(empresaLogada()?.operacao?.logo);
  const marcaVisual=visual?.id ? visual.tipoDocumento?.startsWith("COMPROVANTE_") : visual?.caixa;
  function imprimir(texto, largura = 80, comprovante=false) {
    const w = window.open("", "_blank", "width=520,height=720");
    if (!w) {
      aviso("Permita a abertura de janelas para imprimir.", true);
      return;
    }
    const d = w.document;
    d.title = "Documento de impressão";
    const css = d.createElement("style");
    css.textContent = `@page{margin:3mm}body{margin:0;color:#000;background:#fff}pre{width:${largura === 58 ? 50 : 72}mm;max-width:100%;margin:auto;font:9pt monospace;white-space:pre-wrap;overflow-wrap:anywhere}`;
    d.head.append(css);
    const pre = d.createElement("pre");
    pre.textContent = texto;
    if(logo && comprovante){
      const img=d.createElement("img");
      img.style.cssText="display:block;margin:0 auto 3mm;max-width:36mm;max-height:18mm";
      img.src=logo;
      d.body.append(img,pre);
      w.focus();
      img.decode().catch(()=>img.remove()).then(()=>{if(!w.closed)w.print();});
      return;
    }
    d.body.append(pre);
    w.focus();
    w.setTimeout(() => w.print(), 250);
  }
  function acao(item, op) {
    if (lock.current) return;
    const perguntas = {
      reimprimir:
        "Solicitar uma via adicional? Se houver uma solicitação sem confirmação, a mesma chave será reutilizada.",
      cancelar: "Cancelar este documento da fila?",
      recuperar:
        "Confirma que verificou a impressora e que o documento NÃO saiu? Uma nova via será criada.",
      "tentar-novamente": "Tentar enviar novamente?",
    };
    if (!window.confirm(perguntas[op])) return;
    executar(async () => {
      let registro;
      try {
        const resposta = await api.post(
          `${FILA}/${item.id}/${op}`,
          op === "recuperar" ? { confirmouNaoImpressao: true } : {},
        );
        registro = resposta.data;
      } catch (e) {
        const status = e.response?.status;
        if (!status || status >= 500) {
          aviso(
            op === "reimprimir"
              ? "Reimpressão sem confirmação. Consulte o histórico ou repita a mesma solicitação para recuperar o registro."
              : "Operação sem confirmação. Consulte a fila antes de repetir.",
            true,
          );
          return;
        }
        aviso(mensagemErro(e), true);
        return;
      }
      const texto = registro?.id
        ? `Solicitação confirmada: documento #${registro.id}.`
        : "Solicitação respondida pelo servidor.";
      try {
        fila.atualizar();
        aviso(texto);
      } catch {
        aviso(
          `${texto} Não foi possível atualizar a fila. Use Atualizar, sem repetir a operação.`,
          true,
        );
      }
    });
  }
  function imprimirVisual() {
    if (!visual) return;
    if (visual.id && visual.status !== "ENVIADO") {
      aviso(
        "Consulte a situação do documento antes de imprimir outra via.",
        true,
      );
      return;
    }
    if (
      visual.id &&
      !window.confirm(
        "Imprimir uma via adicional pelo navegador, fora da fila de impressão?",
      )
    )
      return;
    const largura =
      visual.largura ||
      (visual.conteudo.split("\n").some((linha) => linha.length > 32)
        ? 80
        : 58);
    imprimir(
      visual.id
        ? "VIA ADICIONAL - NAVEGADOR\n\n" + visual.conteudo
        : visual.conteudo,
      largura, marcaVisual,
    );
  }
  const geral=configs.find(c=>c.setor==="GERAL")||{modo:"ARQUIVO",ativo:true,impressaoAutomatica:true};
  const pendente=ultimo&&["PENDENTE","PROCESSANDO"].includes(ultimo.status);
  function atualizar(){
    if(aba==="fila"){fila.atualizar();return;}
    if(alterado&&!window.confirm("Descartar o rascunho e recarregar o setor?"))return;
    executar(async()=>{await carregarConfig(setor);await dispositivosAtualizar();if(pendente){const {data}=await api.get(FILA+"/"+ultimo.id); if(data?.id===ultimo.id)registrar(data);}});
  }
  return <div className="im179">
    <header><h1><Printer size={19}/>Impressão</h1>
      <nav>{[["config","Impressoras",Settings2],["fila","Fila e histórico",FileText]].map(([id,t,Icone])=>
        <button key={id} disabled={ocupado} aria-pressed={aba===id} onClick={()=>trocarAba(id)}><Icone size={16}/>{t}</button>)}</nav>
      <button disabled={ocupado} onClick={atualizar}><RefreshCw size={15}/>Atualizar</button>
    </header>
    {mensagem&&<div className="i-nota" role={mensagem.erro?"alert":"status"}>{mensagem.texto}<button aria-label="Fechar aviso" onClick={()=>setMensagem(null)}>×</button></div>}
    {aba==="config"?<>
      <div className="i-setores">{Object.entries(setores).map(([k,n])=>{
        const proprio=configs.find(c=>c.setor===k),c=proprio||geral;
        return <button key={k} disabled={ocupado} aria-pressed={setor===k} onClick={()=>k!==setor&&trocarSetor(k)}>
          <b>{n}<small>{!c.ativo?"Inativa":c.impressaoAutomatica?"Automática":"Manual"}</small></b>
          <span>{!proprio&&k!=="GERAL"?"Usa Geral · ":""}{destino(c)}</span>
        </button>;})}</div>
      {config?<div className="i-layout">
        <div className="i-col">
          <form className="i-painel" onSubmit={salvar}>
            <h2>{setores[setor]} <small>{usos[setor]}</small></h2>
            {herdado&&<p>Usa as definições de Geral. Salvar cria uma configuração exclusiva para este setor.</p>}
                <fieldset className="imp-pro-campos" disabled={ocupado}>
                  <div className="imp-pro-campo">
                    <label>
                      Descrição
                      <input
                        required
                        maxLength={100}
                        value={config.descricao}
                        onChange={(e) => campo("descricao", e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="imp-pro-campo">
                    <label>
                      Conexão
                      <select
                        value={config.modo}
                        onChange={(e) => campo("modo", e.target.value)}
                      >
                        <option value="ARQUIVO">Arquivo (teste)</option>
                        <option value="USB">USB / impressora instalada</option>
                        <option value="REDE">Rede TCP/IP</option>
                      </select>
                    </label>
                  </div>
                  {config.modo === "USB" && (
                    <div className="imp-pro-campo">
                      <label>
                        Impressora
                        <select
                          required
                          value={config.nomeImpressora}
                          onChange={(e) =>
                            campo("nomeImpressora", e.target.value)
                          }
                        >
                          <option value="">Selecione</option>
                          {[
                            ...new Set([
                              ...dispositivos,
                              ...(config.nomeImpressora
                                ? [config.nomeImpressora]
                                : []),
                            ]),
                          ].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                  {config.modo === "REDE" && (
                    <div className="imp-pro-linha">
                      <div className="imp-pro-campo">
                        <label>
                          IPv4
                          <input
                            required
                            value={config.ip}
                            onChange={(e) => campo("ip", e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="imp-pro-campo">
                        <label>
                          Porta
                          <input
                            type="number"
                            min="1"
                            max="65535"
                            required
                            value={config.porta}
                            onChange={(e) => campo("porta", e.target.value)}
                          />
                        </label>
                      </div>
                    </div>
                  )}
                  <div className="imp-pro-linha">
                    <div className="imp-pro-campo">
                      <label>
                        Bobina
                        <select
                          value={config.larguraBobina}
                          onChange={(e) =>
                            campo("larguraBobina", Number(e.target.value))
                          }
                        >
                          <option value={58}>58 mm</option>
                          <option value={80}>80 mm</option>
                        </select>
                      </label>
                    </div>
                    <div className="imp-pro-campo">
                      <label>
                        Vias
                        <input
                          type="number"
                          min="1"
                          max="5"
                          required
                          value={config.quantidadeVias}
                          onChange={(e) =>
                            campo("quantidadeVias", e.target.value)
                          }
                        />
                      </label>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                    {[
                      ["ativo", "Ativa"],
                      ["impressaoAutomatica", "Automática"],
                      ["corteAutomatico", "Corte automático"],
                    ].map(([k, t]) => (
                      <label key={k}>
                        <input
                          type="checkbox"
                          checked={config[k]}
                          onChange={(e) => campo(k, e.target.checked)}
                        />{" "}
                        {t}
                      </label>
                    ))}
                  </div>
                </fieldset>
            {config.modo==="ARQUIVO"&&<p className="i-alerta">Somente arquivo TXT no servidor. Para imprimir em papel, escolha USB ou Rede e envie um teste após salvar.</p>}
            {config.modo==="USB"&&config.nomeImpressora&&!dispositivos.includes(config.nomeImpressora)&&<p role="alert">A impressora selecionada não aparece na lista do servidor. Confira a instalação.</p>}
            <footer><small>{alterado?"Alterações pendentes":herdado?"Vinculada a Geral":"Configuração atual"}</small>
              <button type="button" disabled={!alterado||ocupado} onClick={()=>setConfig(salva)}>Descartar</button>
              <button className="i-prim" disabled={ocupado||(!alterado&&!herdado)}><Save size={15}/>{herdado?"Salvar neste setor":"Salvar"}</button>
            </footer>
          </form>
          <section>
            <h2>Impressoras no servidor<button disabled={ocupado} onClick={()=>executar(dispositivosAtualizar)}><RefreshCw size={14}/>Buscar</button></h2>
            {falhaDispositivo?<p role="alert">Falha ao consultar impressoras instaladas.</p>:!dispositivos.length?<p>Nenhuma impressora instalada foi localizada pelo backend.</p>:dispositivos.map(n=>
              <div key={n} className="i-dispositivo"><Printer size={16}/><span>{n}{n===padrao?" · Padrão":""}</span>
                <button disabled={ocupado} onClick={()=>setConfig({...config,modo:"USB",nomeImpressora:n})}>Usar em {setores[setor]}</button>
              </div>)}
          </section>
        </div>
        <div className="i-col">
          <section><h2>Teste do setor <small>{setores[setor]}</small></h2>
            <div className="i-dispositivo"><span>{destino(salva)} · {salva.larguraBobina} mm · {salva.quantidadeVias} via(s)</span>
              <button className="i-prim" disabled={ocupado||alterado||!salva.ativo||!!pendente} onClick={testar}>Enviar teste</button>
            </div>
            {ultimo&&<div className="i-dispositivo" role="status"><span>Teste #{ultimo.id} · {setores[ultimo.setor]} · <b data-estado={ultimo.status}>{titulo(ultimo)}</b>
              <small>{ultimo.ultimoErro||ultimo.impressoraDestino}</small></span>
              <button disabled={ocupado} onClick={()=>{fila.consultar({...vazio,documento:String(ultimo.id)});trocarAba("fila");}}>Ver na fila</button>
            </div>}
            <p>{pendente?"Teste em andamento. Use Atualizar para consultar o resultado antes de repetir.":alterado?"Salve as alterações antes do teste.":!salva.ativo?"O setor está inativo.":"O teste usa o destino salvo. Confirme a saída no equipamento."}</p>
          </section>
          <section>
            <h2>Prévia ilustrativa <small>{config.larguraBobina} mm</small></h2>
            <div className="i-botoes i-modelos">{["COZINHA","CAIXA","DELIVERY"].map((k,j)=>
              <button key={k} aria-pressed={k===modeloTipo} onClick={()=>tipo(k)}>{["Cozinha","Comprovante","Entrega"][j]}</button>)}</div>
            <div className="i-papel">{logo&&modeloTipo==="CAIXA"&&<img alt="Logomarca" src={logo} style={{display:"block",maxWidth:110,maxHeight:58,margin:"0 auto 8px"}}/>}<pre>{modelo()}</pre></div>
            <footer><button onClick={()=>setVisual({conteudo:modelo(),caixa:modeloTipo==="CAIXA",largura:config.larguraBobina})}><Eye size={15}/>Ampliar</button>
            <button onClick={()=>imprimir(modelo(),config.larguraBobina,modeloTipo==="CAIXA")}>Imprimir pelo navegador</button></footer>
          </section>
        </div>
      </div>:<p>{ocupado?"Consultando configurações…":"Use Atualizar para consultar novamente."}</p>}
    </>:<Fila179 fila={fila} ocupado={ocupado} acao={acao} ver={ver}/>}
    {visual&&<dialog ref={modal} aria-labelledby="i-titulo" onCancel={()=>setVisual(null)}>
      <h2 id="i-titulo">{visual.id?"Documento #"+visual.id:"Prévia do modelo"}<button onClick={()=>setVisual(null)} aria-label="Fechar">×</button></h2>
      {visual.id&&<><p>{setores[visual.setor]} · {titulo(visual)} · {visual.quantidadeVias} via(s) · {visual.tentativas} tentativa(s)</p>
        <p>{data(visual.criadoEm)} · {visual.impressoraDestino||"Destino ainda não informado"}</p>
        {visual.ultimoErro&&<p role="alert">{visual.ultimoErro}</p>}</>}
      <div className="i-papel">{logo&&marcaVisual&&<img alt="Logomarca" src={logo} style={{display:"block",maxWidth:110,maxHeight:58,margin:"0 auto 8px"}}/>}<pre>{visual.conteudo}</pre></div>
      <footer><button onClick={()=>setVisual(null)}>Voltar</button>
        <button className="i-prim" disabled={!!visual.id&&visual.status!=="ENVIADO"} onClick={imprimirVisual}>Imprimir pelo navegador</button></footer>
    </dialog>}
  </div>;
}
