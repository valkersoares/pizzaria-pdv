import api from './api';
export const listarPermissoes = async () => (await api.get('/permissoes')).data;
export const alterarPermissao = async (perfil, operacao, nivel) => (await api.put(`/permissoes/${perfil}/${operacao}`, {nivel})).data;

export async function salvarLote(perfil,alteracoes){
  const {data}=await api.put('/permissoes/lote',{perfil,alteracoes});
  if(!Array.isArray(data)||!alteracoes.every(item=>data.some(x=>x.perfil===perfil&&x.operacao===item.operacao&&x.nivel===item.novo)))
    throw new Error('Confirmação inválida');
  return data;
}
