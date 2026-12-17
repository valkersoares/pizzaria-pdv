// Apenas sinaliza alterações. Os dados são sempre consultados com a sessão atual.
const chave = empresa => "pizzaria.atendimento.188." + empresa;
export function avisarAlteracao(empresa,config) {
  if (!empresa || !/^(put|post|patch|delete)$/i.test(config?.method)) return;
  if (!/^\/?(?:api\/)?(?:pedidos|pagamentos|caixa|mesas|estoque|delivery|entregadores)(?:\/|\?|$)/.test(config.url)) return;
  const key = chave(empresa);
  window.dispatchEvent(new Event(key));
  try { localStorage.setItem(key, Date.now()+"-"+Math.random()); } catch { /* Mantém atualização periódica. */ }
}

export function acompanhar(empresa,atualizar) {
  if (!empresa) return;
  const key = chave(empresa);
  let timer;
  function agendar(e) {
    if (e.type==="storage" && (e.key!==key || !e.newValue)) return;
    clearTimeout(timer);
    timer=setTimeout(atualizar,450);
  }
  window.addEventListener(key,agendar);
  window.addEventListener("storage",agendar);
  return ()=>{
    clearTimeout(timer);
    window.removeEventListener(key,agendar);
    window.removeEventListener("storage",agendar);
  };
}
