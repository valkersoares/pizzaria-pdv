import { useState, useEffect } from "react";

import api, { carregarEmpresa, mensagemErro } from "../services/api";

import "../styles/app.css";

export default function Empresa() {
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [cnpj, setCnpj] = useState("");

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [carregado, setCarregado] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  // ==================================================
  // CARREGAMENTO DA EMPRESA AUTENTICADA
  // ==================================================

  useEffect(() => {
    let ativo = true;

    async function buscar() {
      setCarregando(true);
      setCarregado(false);
      setErro("");

      try {
        const resposta = await api.get("/empresas/atual");

        if (!ativo) return;

        const dados = resposta.data || {};

        setNome(dados.nome || "");
        setTelefone(dados.telefone || "");
        setEndereco(dados.endereco || "");
        setCnpj(dados.cnpj || "");

        setCarregado(true);
      } catch (erro) {
        if (ativo) {
          setErro(mensagemErro(erro));
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    buscar();

    return () => {
      ativo = false;
    };
  }, [tentativa]);

  // ==================================================
  // ATUALIZACAO DOS DADOS
  // ==================================================

  async function salvar(e) {
    e.preventDefault();

    if (salvando || !carregado) return;

    setErro("");
    setAviso("");

    const nomeInformado = nome.trim();

    if (!nomeInformado) {
      setErro("Informe o nome da pizzaria.");
      return;
    }

    setSalvando(true);

    try {
      await api.put("/empresas/atual", {
        nome: nomeInformado,
        telefone: telefone.trim(),
        endereco: endereco.trim(),
        cnpj: cnpj.trim(),
      });

      // Atualiza os dados informativos da empresa
      // utilizando a resposta do servidor.
      const empresa = await carregarEmpresa();

      if (empresa) {
        setNome(empresa.nome || nomeInformado);
        setTelefone(empresa.telefone || "");
        setEndereco(empresa.endereco || "");
        setCnpj(empresa.cnpj || "");

        setAviso("Dados da pizzaria salvos com sucesso.");
      } else {
        setAviso(
          "Dados salvos. Não foi possível atualizar a consulta da empresa.",
        );
      }
    } catch (erro) {
      setErro(mensagemErro(erro));
    } finally {
      setSalvando(false);
    }
  }

  // ==================================================
  // CARREGAMENTO
  // ==================================================

  if (carregando) {
    return <p className="carregando">Carregando dados da pizzaria...</p>;
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <>
      <h1 className="app-titulo">Dados da pizzaria</h1>

      {erro && (
        <div className="aviso aviso-erro" role="alert">
          {erro}
        </div>
      )}

      {aviso && (
        <div className="aviso aviso-ok" role="status">
          {aviso}
        </div>
      )}

      {!carregado ? (
        <button
          type="button"
          className="botao"
          onClick={() => setTentativa((v) => v + 1)}
        >
          Tentar novamente
        </button>
      ) : (
        <form className="cartao" onSubmit={salvar}>
          <div className="campo">
            <label htmlFor="empresa-nome">Nome da pizzaria</label>

            <input
              id="empresa-nome"
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={150}
              required
              disabled={salvando}
            />
          </div>

          <div className="campo">
            <label htmlFor="empresa-cnpj">CNPJ</label>

            <input
              id="empresa-cnpj"
              type="text"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              maxLength={18}
              disabled={salvando}
            />
          </div>

          <div className="campo">
            <label htmlFor="empresa-telefone">Telefone</label>

            <input
              id="empresa-telefone"
              type="tel"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              maxLength={20}
              disabled={salvando}
            />
          </div>

          <div className="campo">
            <label htmlFor="empresa-endereco">Endereço</label>

            <input
              id="empresa-endereco"
              type="text"
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              disabled={salvando}
            />
          </div>

          <div className="rodape-form">
            <button className="botao" type="submit" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
