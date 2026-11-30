import { useEffect, useState } from "react";

// ==================================================
// PIZZARIA PDV PRO - RELOGIO GLOBAL
// ==================================================

export default function useRelogio(intervaloMs = 1000) {
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    const intervaloValido =
      Number.isFinite(intervaloMs) && intervaloMs >= 1000
        ? intervaloMs
        : 1000;

    function atualizar() {
      setAgora(new Date());
    }

    atualizar();

    const temporizador = setInterval(
      atualizar,
      intervaloValido,
    );

    return () => {
      clearInterval(temporizador);
    };
  }, [intervaloMs]);

  return agora;
}