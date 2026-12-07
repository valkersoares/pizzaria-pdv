import { useState, useEffect, useRef } from "react";
import { Building2, Save, RotateCcw, RefreshCw } from "lucide-react";
import api, { carregarEmpresa, mensagemErro } from "../services/api";
import "../styles/empresa.css";

const vazio = { nome: "", cnpj: "", telefone: "", endereco: "" };
const normalizar = (dados) =>
  Object.fromEntries(
    Object.keys(vazio).map((k) => [k, String(dados?.[k] ?? "")]),
  );
const limpar = (dados) =>
  Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, v.trim()]));

export default function Empresa() {
  const [dados, setDados] = useState(vazio);
  const [original, setOriginal] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const bloqueio = useRef(false);
  const alterado =
    original !== null && JSON.stringify(dados) !== JSON.stringify(original);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro("");
    setAviso("");
    setOriginal(null);
    api
      .get("/empresas/atual")
      .then(({ data }) => {
        if (!ativo) return;
        if (!data || typeof data.nome !== "string")
          throw new Error("Resposta inválida da empresa.");
        const atual = normalizar(data);
        setDados(atual);
        setOriginal(atual);
      })
      .catch((e) => {
        if (ativo) setErro(mensagemErro(e));
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  useEffect(() => {
    if (!alterado) return;
    const proteger = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", proteger);
    return () => window.removeEventListener("beforeunload", proteger);
  }, [alterado]);

  function editar(campo, valor) {
    setDados((anterior) => ({ ...anterior, [campo]: valor }));
    setAviso("");
    setErro("");
  }

  async function salvar(e) {
    e.preventDefault();
    if (bloqueio.current || !original || !alterado) return;
    setErro("");
    setAviso("");
    const envio = limpar(dados);
    if (!envio.nome || envio.nome.length > 150) {
      setErro("Informe um nome válido, com até 150 caracteres.");
      return;
    }
    if (envio.cnpj.length > 18 || envio.telefone.length > 20) {
      setErro("Confira o tamanho do CNPJ e do telefone.");
      return;
    }
    bloqueio.current = true;
    setSalvando(true);
    try {
      await api.put("/empresas/atual", envio);
      setDados(envio);
      setOriginal(envio);
      try {
        const empresa = await carregarEmpresa();
        if (!empresa || typeof empresa.nome !== "string")
          throw new Error("Consulta indisponível");
        const atual = normalizar(empresa);
        setDados(atual);
        setOriginal(atual);
        setAviso("Dados da pizzaria salvos com sucesso.");
      } catch {
        setAviso(
          "Dados salvos. Não foi possível atualizar a consulta da empresa.",
        );
      }
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      bloqueio.current = false;
      setSalvando(false);
    }
  }

  return (
    <section
      className="empresa-pro"
      aria-labelledby="empresa-titulo"
      aria-busy={carregando || salvando}
    >
      <header className="empresa-pro-header">
        <Building2 size={22} aria-hidden="true" />
        <div>
          <h1 id="empresa-titulo">Dados da pizzaria</h1>
          <p>Identificação e contato do estabelecimento</p>
        </div>
        {original && (
          <span className="empresa-pro-status">
            {alterado ? "Alterações não salvas" : "Dados atualizados"}
          </span>
        )}
      </header>
      {erro && (
        <div className="empresa-pro-msg erro" role="alert">
          {erro}
        </div>
      )}
      {aviso && (
        <div className="empresa-pro-msg sucesso" role="status">
          {aviso}
        </div>
      )}
      {carregando ? (
        <p role="status">Carregando dados da pizzaria...</p>
      ) : !original ? (
        <button
          className="empresa-pro-btn"
          type="button"
          onClick={() => setTentativa((v) => v + 1)}
        >
          <RefreshCw size={15} /> Tentar novamente
        </button>
      ) : (
        <form className="empresa-pro-painel" onSubmit={salvar}>
          <h2>Informações cadastrais</h2>
          <fieldset disabled={salvando} className="empresa-pro-grade">
            <div className="empresa-pro-campo">
              <label htmlFor="empresa-nome">Nome da pizzaria *</label>
              <input
                id="empresa-nome"
                value={dados.nome}
                onChange={(e) => editar("nome", e.target.value)}
                maxLength={150}
                required
                autoComplete="organization"
              />
            </div>
            <div className="empresa-pro-campo">
              <label htmlFor="empresa-cnpj">CNPJ</label>
              <input
                id="empresa-cnpj"
                value={dados.cnpj}
                onChange={(e) => editar("cnpj", e.target.value)}
                maxLength={18}
              />
            </div>
            <div className="empresa-pro-campo">
              <label htmlFor="empresa-telefone">Telefone</label>
              <input
                id="empresa-telefone"
                type="tel"
                value={dados.telefone}
                onChange={(e) => editar("telefone", e.target.value)}
                maxLength={20}
                autoComplete="tel"
              />
            </div>
            <div className="empresa-pro-campo">
              <label htmlFor="empresa-endereco">Endereço</label>
              <input
                id="empresa-endereco"
                value={dados.endereco}
                onChange={(e) => editar("endereco", e.target.value)}
                autoComplete="street-address"
              />
            </div>
          </fieldset>
          <footer className="empresa-pro-rodape">
            <span>* Campo obrigatório</span>
            <button
              className="empresa-pro-btn"
              type="button"
              disabled={!alterado || salvando}
              onClick={() => {
                setDados(original);
                setErro("");
                setAviso("");
              }}
            >
              <RotateCcw size={15} /> Restaurar
            </button>
            <button
              className="empresa-pro-btn principal"
              type="submit"
              disabled={!alterado || salvando}
            >
              <Save size={15} />{" "}
              {salvando ? "Salvando..." : "Salvar alterações"}
            </button>
          </footer>
        </form>
      )}
    </section>
  );
}
