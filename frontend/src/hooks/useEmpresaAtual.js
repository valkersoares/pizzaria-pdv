import { useEffect, useState } from "react";

import {
  empresaLogada,
  carregarEmpresa,
  usuarioLogado,
  estaLogado,
  mensagemErro,
} from "../services/api";

// ==================================================
// PIZZARIA PDV PRO
// HOOK CENTRAL DE IDENTIFICACAO DA EMPRESA
// ==================================================

export default function useEmpresaAtual({
  caminho = "",
  habilitado = true,
} = {}) {
  const usuario = usuarioLogado();

  const usuarioId = usuario?.id ?? null;

  const empresaId = usuario?.empresaId ?? null;

  const autenticado = estaLogado();

  // ==================================================
  // ESTADOS
  // ==================================================

  const [empresa, setEmpresa] = useState(() => empresaLogada() || null);

  const [carregando, setCarregando] = useState(true);

  const [erro, setErro] = useState("");

  // ==================================================
  // CARREGAMENTO DA EMPRESA AUTENTICADA
  // ==================================================

  useEffect(() => {
    let ativo = true;

    if (!habilitado || !autenticado || !usuarioId || !empresaId) {
      setEmpresa(null);

      setCarregando(false);

      setErro("");

      return;
    }

    async function atualizarEmpresa() {
      setCarregando(true);

      setErro("");

      try {
        // Utiliza o servico centralizado.
        // A empresa e validada pelo api.js.

        const dados = await carregarEmpresa();

        if (!ativo) {
          return;
        }

        const usuarioAtual = usuarioLogado();

        if (
          !estaLogado() ||
          usuarioAtual?.id !== usuarioId ||
          usuarioAtual?.empresaId !== empresaId
        ) {
          setEmpresa(null);

          return;
        }

        if (!dados || Number(dados.id) !== empresaId) {
          throw new Error(
            "Não foi possível identificar a empresa autenticada.",
          );
        }

        setEmpresa(dados);
      } catch (erroConsulta) {
        if (!ativo) {
          return;
        }

        // Nao manter dados antigos quando
        // a empresa nao puder ser validada.

        setEmpresa(null);

        setErro(mensagemErro(erroConsulta));
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    atualizarEmpresa();
    window.addEventListener("pdv:empresa-salva",atualizarEmpresa);

    return () => {
      window.removeEventListener("pdv:empresa-salva",atualizarEmpresa);
      ativo = false;
    };
  }, [caminho, habilitado, autenticado, usuarioId, empresaId]);

  // ==================================================
  // VALIDACAO DOS DADOS EXIBIDOS
  // ==================================================

  const empresaValida =
    habilitado &&
    autenticado &&
    empresaId !== null &&
    empresa !== null &&
    Number(empresa.id) === empresaId
      ? empresa
      : null;

  // ==================================================
  // RETORNO PARA O LAYOUT
  // ==================================================

  return {
    empresa: empresaValida,

    nomeEmpresa: empresaValida?.nome || "Pizzaria PDV Pro",

    carregando: habilitado && autenticado && carregando,

    erro: habilitado && autenticado ? erro : "",
  };
}

// ==================================================
// FIM - HOOK EMPRESA ATUAL
// ==================================================
