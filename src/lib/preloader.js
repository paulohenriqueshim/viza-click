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
// Em 17/12/2026 uma revisão do site no celular reclamou que a abertura
// "parece que o site não carregou". Os tempos continuam os mesmos; o que
// mudou é que quem tem pressa pode pular (toque, clique, tecla ou tentar
// rolar), e aí a abertura corre direto pro clique que abre o site.

export const PRELOADER_DONE_EVENT = "vc:preloader-done";

// Disparado no instante em que o círculo começa a abrir o site (com ou sem
// pulo). É o sinal pro texto do hero entrar.
export const PRELOADER_OPEN_EVENT = "vc:preloader-abrindo";

// Respiro antes da timeline começar, pra fonte carregar e o primeiro
// frame não pegar o texto com a métrica errada.
export const PRELOADER_START_DELAY_S = 0.6;

// Instante da timeline (sem contar o delay acima) em que o círculo da
// abertura começa a crescer a partir do logo. Somado ao delay dá os 3,0s
// absolutos de sempre (era o instante em que a cortina antiga se partia).
export const PRELOADER_OPEN_AT_S = 2.4;

// Pra onde a abertura pula quando a pessoa toca na tela: logo antes do
// logo "clicar", pra marca ainda fazer o gesto dela em vez de sumir seco.
export const PRELOADER_SKIP_TO_S = 2.2;

// Velocidade do resto da abertura depois do pulo. Com 1,6 o site termina
// de abrir em menos de um segundo depois do toque.
export const PRELOADER_SKIP_SPEED = 1.6;

// Marca na sessionStorage de que esta aba já viu a abertura inteira
// (22/12/2026, o Paulo deixou decidir "da melhor forma"). A primeira visita
// sempre vê a abertura completa: é o momento de impacto da marca e a regra
// de não encurtar continua valendo pra ela. Quem atualiza a página ou volta
// pro site na mesma aba já viu, e aí a abertura começa direto no clique do
// logo (o mesmo caminho do pulo por gesto, ~1s). Aba nova ou outro dia:
// abertura inteira de novo.
export const PRELOADER_VISTA_KEY = "vc:abertura-vista";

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
