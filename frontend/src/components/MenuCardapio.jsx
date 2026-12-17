import { Link } from "react-router-dom";
import { Package, Tags, Ruler, PlusCircle, Layers } from "lucide-react";
import "../styles/central-cadastros.css";

const secoes = [
  ["produtos","Produtos",Package],["categorias","Categorias",Tags],
  ["tamanhos","Tamanhos",Ruler],["adicionais","Adicionais",PlusCircle],
  ["grupos-adicionais","Grupos de adicionais",Layers]
];
export default function MenuCardapio({atual}) {
  return <nav className="cc-nav" aria-label="Central de cardápio">
    {secoes.map(([id,nome,Icone])=><Link key={id} aria-current={atual===id?"page":undefined}
      to={id==="categorias"?"/categorias":id==="produtos"?"/produtos":"/produtos?aba="+id}>
      <Icone size={16}/>{nome}
    </Link>)}
  </nav>;
}
