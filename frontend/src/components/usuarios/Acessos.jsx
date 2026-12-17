import {Link} from "react-router-dom";
import {ShieldCheck,History} from "lucide-react";
import "../../styles/usuarios.css";
import "../../styles/acessos177.css";

export default function Acessos({aba,children,confirmar}){
  const proteger=e=>{if(confirmar&&!confirmar())e.preventDefault();};
  return <header className="ac-top">
    <h1><ShieldCheck size={20}/>Acessos</h1>
    <nav aria-label="Gestão de acessos">
      <Link to="/usuarios" aria-current={aba==="usuarios"?"page":undefined} onClick={proteger}>Usuários</Link>
      <Link to="/permissoes" aria-current={aba==="permissoes"?"page":undefined} onClick={e=>aba==="permissoes"?e.preventDefault():proteger(e)}>Permissões</Link>
      <Link to="/auditoria?aba=permissoes" onClick={proteger}><History size={15}/>Histórico</Link>
    </nav>
    <div className="ac-tools">{children}</div>
  </header>;
}
