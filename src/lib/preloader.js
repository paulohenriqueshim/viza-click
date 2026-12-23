// Constantes e estado compartilhados entre o preloader e o sistema de
// reveal de texto. Ficam num módulo só porque os dois precisam concordar
// sobre o mesmo instante: a hora em que a abertura revela o site.
//
// Estes tempos já foram encurtados uma vez (15/09/2026, na faxina de
// performance) e o Paulo mandou voltar no mesmo dia: a abertura rápida
// ficou apressada e a marca não aparecia. A abertura é o produto, não
// gordura pra cortar. Não encurtar de novo sem ele pedir. Em 24/11/2026
// a cortina virou a abertura "o clique" com estes mesmos tempos.
//
// Pulo por gesto (17/12/2026) e versão curta ao recarregar (22/12/2026)
// existiram por um dia e saíram no mesmo 22/12: o Paulo achou a abertura
// rápida demais. Ela roda inteira, sempre. Não pôr atalho sem ele pedir.

export const PRELOADER_DONE_EVENT = "vc:preloader-done";

// Disparado no instante em que o círculo começa a abrir o site. É o sinal
// pro texto do hero entrar (ver PRELOADER_OPEN_AT_S abaixo).
export const PRELOADER_OPEN_EVENT = "vc:preloader-abrindo";

// Respiro antes da timeline começar, pra fonte carregar e o primeiro
// frame não pegar o texto com a métrica errada.
export const PRELOADER_START_DELAY_S = 0.6;

// Instante da timeline (sem contar o delay acima) em que o círculo da
// abertura começa a crescer a partir do logo. Era 2.4 (3,0s absolutos, o
// instante em que a cortina antiga se partia) até a abertura "a
// construção" de 22/12/2026, que monta a logo antes do clique: 4.25 dá
// 4,85s absolutos. O Preloader.jsx tira o instante do clique daqui.
export const PRELOADER_OPEN_AT_S = 4.25;

/**
 * Estado da abertura, guardado na window pra qualquer componente consultar
 * sem depender da ordem em que os efeitos montam:
 *
 *   undefined  o preloader ainda não rodou (ou nem existe)
 *   "rodando"  a timeline está tocando, o site ainda está coberto
 *   "abrindo"  o círculo começou a revelar o site
 *   "fim"      a abertura acabou (ou foi pulada por inteiro)
 *
 * Gatilho por estado, nunca por relógio (regra do Paulo): um tempo fixo
 * cortaria a animação no meio ou deixaria o hero esperando à toa.
 */
export function estadoAbertura() {
  if (typeof window === "undefined") return undefined;
  return window.__vcAbertura;
}

export function marcarAbertura(estado) {
  if (typeof window === "undefined") return;
  // Nunca volta de "fim" pra trás (o StrictMode do React em dev monta o
  // efeito duas vezes).
  if (window.__vcAbertura === "fim" && estado !== "rodando") return;
  window.__vcAbertura = estado;
  if (estado === "abrindo") {
    window.dispatchEvent(new Event(PRELOADER_OPEN_EVENT));
  }
  if (estado === "fim") {
    window.dispatchEvent(new Event(PRELOADER_OPEN_EVENT));
    window.dispatchEvent(new Event(PRELOADER_DONE_EVENT));
  }
}
