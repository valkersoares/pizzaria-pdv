import { useState, useEffect, useRef } from "react";
export const PERFIS = {
  ADMIN: "Administrador",
  GERENTE: "Gerente",
  ATENDENTE: "Atendente",
  COZINHA: "Cozinha",
};
export default function UsuarioFormulario({
  usuario,
  proprio,
  salvar,
  fechar,
  ocupado,
  erro,
}) {
  const janela=useRef(null);
  useEffect(()=>{const el=janela.current;el.showModal();return ()=>el.close();},[]);
  const [confirmacao,confirmar]=useState("");
  const [dados, setDados] = useState({
    nome: usuario?.nome || "",
    email: usuario?.email || "",
    perfil: usuario?.perfil || "ATENDENTE",
    ativo: usuario?.ativo ?? true,
    senha: "",
  });
  const [local, setLocal] = useState("");
  const campo = (e) =>
    setDados((d) => ({ ...d, [e.target.name]: e.target.value }));
  function enviar(e) {
    e.preventDefault();
    setLocal("");
    if (
      (dados.senha || !usuario) &&
      (dados.senha.trim().length === 0 ||
        dados.senha.length < 8 ||
        new TextEncoder().encode(dados.senha).length > 72)
    ) {
      setLocal("Senha: mínimo de 8 caracteres e máximo de 72 bytes.");
      return;
    }
    if(!dados.nome.trim())return setLocal("Informe o nome.");
    if(dados.senha&&dados.senha!==confirmacao)return setLocal("As senhas não conferem.");
    salvar({
      ...dados,
      nome: dados.nome.trim(),
      email: dados.email.trim(),
      senha: dados.senha || null,
    });
  }
  return (
      <dialog ref={janela} onCancel={e=>{e.preventDefault();if(!ocupado)fechar();}}
        className="usr-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="usr-titulo"
      >
        <h2 id="usr-titulo">{usuario ? "Editar usuário" : "Novo usuário"}</h2>
        <form onSubmit={enviar}>
          <label>
            Nome
            <input
              autoFocus
              required
              maxLength={150}
              name="nome"
              value={dados.nome}
              onChange={campo}
            />
          </label>
          <label>
            E-mail
            <input
              required
              type="email"
              maxLength={150}
              name="email"
              value={dados.email}
              onChange={campo}
            />
          </label>
          <label>
            Perfil
            <select
              name="perfil"
              disabled={proprio}
              value={dados.perfil}
              onChange={campo}
            >
              {Object.entries(PERFIS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            {usuario ? "Nova senha (opcional)" : "Senha"}
            <input
              type="password"
              autoComplete="new-password"
              name="senha"
              required={!usuario}
              value={dados.senha}
              onChange={campo}
            />
          </label>
          {(!usuario||dados.senha)&&<label>Confirmar senha
            <input type="password" autoComplete="new-password" required value={confirmacao} onChange={e=>confirmar(e.target.value)}/>
          </label>}
          <small>
            {usuario
              ? "Deixe em branco para manter a senha atual."
              : "Mínimo de 8 caracteres."}
          </small>
          <label className="usr-check">
            <input
              type="checkbox"
              checked={dados.ativo}
              disabled={proprio}
              onChange={(e) =>
                setDados((d) => ({ ...d, ativo: e.target.checked }))
              }
            />{" "}
            Conta ativa
          </label>
          {(local || erro) && (
            <p role="alert" className="usr-error">
              {local || erro}
            </p>
          )}
          <footer>
            <button type="button" disabled={ocupado} onClick={fechar}>
              Cancelar
            </button>
            <button className="usr-primary" disabled={ocupado}>
              {ocupado ? "Salvando..." : "Salvar usuário"}
            </button>
          </footer>
        </form>
      </dialog>
  );
}
