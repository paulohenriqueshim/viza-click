"use client";

import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";
import { PRELOADER_DONE_EVENT, estadoAbertura } from "@/lib/preloader";

// Altura da faixa de baixo da tela onde o botão mora (ele ocupa uns 60px
// no celular e 76px no computador, contando a distância da borda).
const FAIXA_PX = 96;

/**
 * Botão flutuante da Lia, no canto de baixo (17/12/2026).
 *
 * Histórico: existiu até 09/09/2026 e saiu porque a página já tinha três
 * CTAs que abrem a Lia. Voltou depois de uma revisão do site no celular:
 * quem procura o balão de chat no canto não encontrava, e a Lia só era
 * descoberta pelos botões dentro das seções. Abre o mesmo chat de sempre
 * (o painel do ChatWidget), não um segundo.
 *
 * Regras pra ele não atrapalhar:
 * - Só aparece depois que a abertura termina (estado, não relógio).
 * - Some enquanto qualquer link ou botão da página passa por baixo dele
 *   (WhatsApp, "Falar sobre isso", cards de clientes, os próprios botões da
 *   Lia). Então nunca cobre um botão; no máximo passa por cima do fim de
 *   uma linha de texto, como todo botão de canto.
 * - Some com o chat aberto (o ChatWidget nem renderiza ele).
 * - Sem pulso, brilho ou balanço: o Paulo recusa movimento em loop. O único
 *   movimento é o de aparecer e sumir, que responde à rolagem.
 */
export default function BotaoLiaFlutuante({ onAbrir }) {
  const ref = useRef(null);
  const [aberturaPronta, setAberturaPronta] = useState(false);
  const [cobrindo, setCobrindo] = useState(false);

  useEffect(() => {
    const pronto = () => setAberturaPronta(true);
    if (estadoAbertura() !== "rodando") {
      pronto();
      return;
    }
    window.addEventListener(PRELOADER_DONE_EVENT, pronto);
    return () => window.removeEventListener(PRELOADER_DONE_EVENT, pronto);
  }, []);

  useEffect(() => {
    const botao = ref.current;
    if (!botao) return;

    const alvos = document.querySelectorAll("main a, main button, footer a");
    const sobrepostos = new Set();
    let observador = null;

    // A raiz do observador é só a faixa de baixo da tela. Um alvo dentro
    // dela que também cruza o botão na horizontal esconde o botão. A
    // posição horizontal dos alvos não muda com a rolagem, então basta
    // conferir no instante em que eles entram ou saem da faixa.
    const criar = () => {
      observador?.disconnect();
      sobrepostos.clear();
      const topo = Math.max(0, window.innerHeight - FAIXA_PX);
      const aoCruzar = (entradas) => {
        const caixa = botao.getBoundingClientRect();
        entradas.forEach((entrada) => {
          const r = entrada.boundingClientRect;
          const cruza = r.right > caixa.left - 8 && r.left < caixa.right + 8;
          if (entrada.isIntersecting && cruza) sobrepostos.add(entrada.target);
          else sobrepostos.delete(entrada.target);
        });
        setCobrindo(sobrepostos.size > 0);
      };
      const rootMargin = `-${topo}px 0px 0px 0px`;
      // A raiz é a tela desta página. Sem dizer isso, dentro de um iframe
      // (prévia de algum app, teste) a conta seria feita na janela de fora.
      // Navegador antigo que não aceita o document como raiz cai no padrão.
      try {
        observador = new IntersectionObserver(aoCruzar, { root: document, rootMargin });
      } catch {
        observador = new IntersectionObserver(aoCruzar, { rootMargin });
      }
      alvos.forEach((el) => observador.observe(el));
    };
    criar();

    // A faixa é medida em pixels a partir da altura da janela, então o
    // observador é refeito quando ela muda (girar o celular, barra do
    // navegador). Espera o redimensionamento assentar pra não refazer a
    // cada quadro.
    let espera = null;
    const aoRedimensionar = () => {
      clearTimeout(espera);
      espera = setTimeout(criar, 150);
    };
    window.addEventListener("resize", aoRedimensionar);

    return () => {
      clearTimeout(espera);
      window.removeEventListener("resize", aoRedimensionar);
      observador?.disconnect();
    };
  }, []);

  const visivel = aberturaPronta && !cobrindo;

  return (
    <button
      ref={ref}
      type="button"
      onClick={onAbrir}
      aria-hidden={!visivel}
      tabIndex={visivel ? 0 : -1}
      className={`type-label fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[58] inline-flex items-center gap-2.5 border border-border bg-bg-elevated px-4 py-3 text-fg transition-[opacity,transform,border-color] duration-300 hover:border-accent md:right-8 md:bottom-8 ${
        visivel
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-2 opacity-0"
      }`}
    >
      <Logo size={18} className="text-accent" />
      Falar com a Lia
    </button>
  );
}
