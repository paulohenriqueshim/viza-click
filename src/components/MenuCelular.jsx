"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Menu do celular, do tablet e de tela até 1279px (17/12/2026). Até aqui
 * o header abaixo de 1024px tinha só o logo e o WhatsApp, e quem queria
 * achar serviços, clientes ou contato precisava rolar a página inteira.
 *
 * O botão fica à direita do WhatsApp, sem cobrir ele, e o painel desce por
 * baixo do header (que continua visível com o WhatsApp no lugar). Fecha ao
 * escolher um item, no Esc, no X e ao tocar fora. O deslize até a seção é o
 * do próprio navegador (scroll-behavior: smooth no html) e a parada respeita
 * o scroll-margin-top das seções, que é a altura do header.
 *
 * Mesma linguagem do resto: canto reto, sem sombra, sem blur, e a lista
 * numerada como a de Serviços.
 */
export default function MenuCelular({ itens }) {
  const [aberto, setAberto] = useState(false);
  const raizRef = useRef(null);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e) => {
      if (e.key === "Escape") setAberto(false);
    };
    const aoTocarFora = (e) => {
      if (raizRef.current && !raizRef.current.contains(e.target)) setAberto(false);
    };
    window.addEventListener("keydown", aoTeclar);
    window.addEventListener("pointerdown", aoTocarFora);
    return () => {
      window.removeEventListener("keydown", aoTeclar);
      window.removeEventListener("pointerdown", aoTocarFora);
    };
  }, [aberto]);

  return (
    <div ref={raizRef} className="xl:hidden">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-controls="menu-celular"
        aria-label={aberto ? "Fechar menu" : "Abrir menu"}
        className="-mr-2 inline-flex h-10 w-10 items-center justify-center text-fg transition-colors hover:text-accent"
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
          {aberto ? (
            <path d="M5 5l12 12M17 5 5 17" stroke="currentColor" strokeWidth="1.5" />
          ) : (
            <path d="M3 7h16M3 15h16" stroke="currentColor" strokeWidth="1.5" />
          )}
        </svg>
      </button>

      <nav
        id="menu-celular"
        aria-label="Seções do site"
        className={`absolute inset-x-0 top-full border-b border-border bg-bg px-6 pb-6 transition-[opacity,transform,visibility] duration-200 md:px-10 ${
          aberto
            ? "visible translate-y-0 opacity-100"
            : "invisible -translate-y-2 opacity-0"
        }`}
      >
        <ol className="border-t border-border">
          {itens.map((item, i) => (
            <li key={item.href} className="border-b border-border">
              <a
                href={item.href}
                onClick={() => setAberto(false)}
                tabIndex={aberto ? 0 : -1}
                className="group flex items-baseline gap-5 py-4 text-fg transition-colors hover:text-accent"
              >
                <span className="type-label w-6 shrink-0 text-accent">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="font-display text-[1.75rem] uppercase leading-none tracking-tight">
                  {item.label}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
