import { useState, useEffect } from "react";
import api, { mensagemErro } from "../services/api";
import "../styles/app.css";

export default function Empresa() {
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    async function buscar() {
      try {
        const r = await api.get("/empresas/atual");
        setNome(r.data.nome || "");
        setTelefone(r.data.telefone || "");
        setEndereco(r.data.endereco || "");
        setCnpj(r.data.cnpj || "");
      } catch (e) {
        setErro(mensagemErro(e));
      } finally {
        setCarregando(false);
      }
    }
    buscar();
  }, []);

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setAviso("");
    try {
      await api.put("/empresas/atual", {
        nome,
        telefone,
        endereco,
        cnpj,
      });

      // Atualiza o nome guardado no navegador, para o cabecalho mudar na hora
      try {
        const guardada = JSON.parse(
          localStorage.getItem("pizzaria_empresa") || "{}",
        );
        localStorage.setItem(
          "pizzaria_empresa",
          JSON.stringify({ ...guardada, nome }),
        );
      } catch {
        // se falhar, o nome muda no proximo login
      }

      setAviso("Dados salvos.");
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  if (carregando) {
    return <p className="carregando">Carregando...</p>;
  }

  return (
    <>
      <h1 className="app-titulo">Dados da pizzaria</h1>

      {erro && <div className="aviso aviso-erro">{erro}</div>}
      {aviso && <div className="aviso aviso-ok">{aviso}</div>}

      <form className="cartao" onSubmit={salvar}>
        <div className="campo">
          <label>Nome da pizzaria</label>
          <input
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </div>

        <div className="campo">
          <label>CNPJ</label>
          <input
            type="text"
            value={cnpj}
            onChange={(e) => setCnpj(e.target.value)}
          />
        </div>

        <div className="campo">
          <label>Telefone</label>
          <input
            type="text"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
          />
        </div>

        <div className="campo">
          <label>Endereço</label>
          <input
            type="text"
            value={endereco}
            onChange={(e) => setEndereco(e.target.value)}
          />
        </div>

        <div className="rodape-form">
          <button className="botao" type="submit">
            Salvar
          </button>
        </div>
      </form>
    </>
  );
}
