"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { PRELOADER_OPEN_EVENT, estadoAbertura } from "@/lib/preloader";

gsap.registerPlugin(ScrollTrigger, SplitText);

// Ponto de disparo padrão das animações de rolagem. Era "top 70%" até
// 17/12/2026: o texto só começava a subir quando já estava no meio da
// tela, então a pessoa via a área vazia (no celular, entre Serviços e a
// Lia, parecia fim de página) e depois as linhas cortadas pela metade no
// meio do movimento. Com "top 92%" o texto anima enquanto entra pela borda
// de baixo e já está inteiro quando chega na altura de leitura.
const START_PADRAO = "top 92%";

/**
 * Sistema declarativo de reveal de texto, adaptado do projeto de
 * referência (Lemon Bureau). Em vez de escrever animação componente por
 * componente, qualquer elemento da página ganha o efeito só marcando o
 * atributo:
 *
 *   data-animate-variant="slide"        divide em linhas (padrão)
 *   data-animate-variant="slide-words"  divide em palavras
 *   data-animate-on-scroll="true"       dispara ao entrar na viewport
 *   data-animate-delay="0.8"            atraso em segundos
 *   data-animate-stagger="0.1"          intervalo entre linhas/palavras
 *   data-animate-start="top 92%"        ponto de disparo do ScrollTrigger
 *
 * O texto começa deslocado pra baixo dentro de uma máscara com overflow
 * hidden e sobe pro lugar.
 *
 * O texto do hero espera a abertura revelar o site. Até 17/12/2026 isso
 * era um atraso fixo de 3s; agora é o sinal da própria abertura
 * (PRELOADER_OPEN_EVENT), no instante em que o círculo abre o site
 * (PRELOADER_OPEN_AT_S em lib/preloader). Gatilho por estado, não
 * por relógio (regra do Paulo): se a abertura atrasar ou for pulada (aba
 * em segundo plano), o hero acompanha.
 */
function tipoDeSplit(el) {
  const variante = (el.getAttribute("data-animate-variant") || "").trim();
  if (variante === "slide-words") return "words";
  if (variante === "slide-lines") return "lines";
  return (el.getAttribute("data-animate-split") || "").trim() === "words"
    ? "words"
    : "lines";
}

function animar(el, { esperando, hero }) {
  const noScroll = el.getAttribute("data-animate-on-scroll") === "true";

  const delay = parseFloat(el.getAttribute("data-animate-delay")) || 0;

  // Só o hero espera a abertura, e só enquanto ela estiver cobrindo o
  // site. Sem isso o texto do hero animaria escondido atrás dela e a
  // pessoa só veria o resultado, nunca o movimento.
  const esperaAbertura = !noScroll && hero?.contains(el);

  const duration = parseFloat(el.getAttribute("data-animate-duration")) || 0.75;
  const stagger = parseFloat(el.getAttribute("data-animate-stagger")) || 0.1;
  const start = (el.getAttribute("data-animate-start") || START_PADRAO).trim();
  const tipo = tipoDeSplit(el);

  return SplitText.create(el, {
    type: tipo,
    mask: tipo,
    autoSplit: true,
    linesClass: "line",
    wordsClass: "word",
    onSplit(self) {
      const alvos = tipo === "words" ? self.words : self.lines;
      gsap.set(alvos, { yPercent: 100 });

      // Devolver a tween é o que permite o GSAP limpar sozinho quando o
      // autoSplit refaz a divisão no resize.
      const tween = gsap.to(alvos, {
        yPercent: 0,
        duration,
        ease: "power3.out",
        delay,
        stagger,
        paused: esperaAbertura && esperando.ativo,
        scrollTrigger: noScroll
          ? { trigger: el, start, toggleActions: "play none none none" }
          : undefined,
      });
      if (esperaAbertura && esperando.ativo) esperando.tweens.add(tween);
      return tween;
    },
  });
}

export default function AnimatedCopy() {
  useEffect(() => {
    const hero = document.querySelector("[data-hero]");
    const splits = [];

    // Fila do hero: as tweens nascem pausadas enquanto a abertura cobre o
    // site e tocam (com o próprio atraso) no instante em que ela abre.
    const esperando = { ativo: estadoAbertura() === "rodando", tweens: new Set() };
    const abrir = () => {
      if (!esperando.ativo) return;
      esperando.ativo = false;
      esperando.tweens.forEach((t) => t.restart(true));
      esperando.tweens.clear();
    };
    window.addEventListener(PRELOADER_OPEN_EVENT, abrir);

    const iniciar = () => {
      // A fonte pode demorar mais que a abertura: se o site já abriu, o
      // hero entra direto em vez de esperar um sinal que já passou.
      if (estadoAbertura() !== "rodando") esperando.ativo = false;
      document.querySelectorAll("[data-animate-variant]").forEach((el) => {
        const v = el.getAttribute("data-animate-variant");
        if (v !== "slide" && v !== "slide-lines" && v !== "slide-words") return;
        splits.push(animar(el, { esperando, hero }));
      });
      ScrollTrigger.refresh();
    };

    // Espera a fonte pra não medir linha com a métrica da fonte de
    // fallback: se medir errado, o SplitText quebra o texto no lugar
    // errado e a máscara corta letra no meio.
    const fontes = document.fonts?.ready;
    if (fontes?.then) fontes.then(iniciar).catch(iniciar);
    else iniciar();

    return () => {
      window.removeEventListener(PRELOADER_OPEN_EVENT, abrir);
      splits.forEach((s) => s?.revert());
    };
  }, []);

  return null;
}
