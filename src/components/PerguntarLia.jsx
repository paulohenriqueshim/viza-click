"use client";

import { abrirChat } from "@/lib/chat-ui";

/**
 * Link de texto que abre o chat da Lia com uma pergunta pronta no campo
 * (22/12/2026). Usado onde a pessoa quer saber o preço: o site não mostra
 * valor (decisão do Paulo), quem conta é a Lia, e na mesma resposta ela
 * pede o contato. Ver a estratégia em src/lib/precos.js.
 *
 * Mesmo desenho do "Falar sobre isso" dos serviços: rótulo limão com seta
 * que anda no hover.
 */
export default function PerguntarLia({ pergunta, children, className = "" }) {
  return (
    <button
      type="button"
      onClick={() => abrirChat(pergunta)}
      className={`type-label inline-flex items-center gap-2.5 text-accent transition-all duration-300 hover:gap-4 ${className}`}
    >
      {children}
      <svg
        width="12"
        height="12"
        viewBox="0 0 14 14"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path d="M1 7h11M7.5 2.5 12 7l-4.5 4.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </button>
  );
}
