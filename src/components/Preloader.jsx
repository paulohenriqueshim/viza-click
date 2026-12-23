"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { SplitText } from "gsap/SplitText";
import {
  PRELOADER_START_DELAY_S,
  PRELOADER_OPEN_AT_S,
  marcarAbertura,
} from "@/lib/preloader";

gsap.registerPlugin(CustomEase, SplitText);

/**
 * Abertura "a construção" (22/12/2026, aprovada pelo Paulo no localhost e
 * publicada). Ele pediu algo no nível das aberturas dos sites do Dr. Lucas e do
 * Dr. Guilherme, que montam a logo peça por peça: "a minha animação não
 * chega nem nos pés dessas".
 *
 * Como funciona: linhas-guia finas desenham a geometria da logo (os eixos,
 * os dois círculos e a diagonal onde ficam os cortes), como numa folha de
 * construção de marca. O contorno de cada anel é traçado com linha fina
 * enquanto os anéis giram fora do lugar, em sentidos opostos. Os anéis
 * encaixam com um balanço elástico e os cortes caem em cima da diagonal;
 * o limão preenche o traço e o miolo salta no meio (o clique do encaixe).
 * As guias somem, o nome sobe letra por letra e fica parado pra ser lido,
 * as etiquetas entram e saem pelos cantos. Daí pra frente é o clique
 * aprovado em 24/11/2026 ("que abertura bonita!"): o logo afunda e solta,
 * os anéis se soltam pra fora e o site abre num círculo que nasce do miolo,
 * com uma onda limão na borda.
 *
 * Tempo: o site começa a abrir em PRELOADER_OPEN_AT_S (ver lib/preloader),
 * ~1,6s depois da versão anterior, porque agora a logo é construída antes
 * do clique. Tudo calibrável no painel T abaixo.
 *
 * Roda em toda atualização da página, não uma vez por sessão. O markup é
 * renderizado no servidor pra cobrir a página desde a primeira pintura,
 * sem flash de conteúdo por baixo. Não pula por prefers-reduced-motion
 * (regra do Paulo: a abertura é o produto).
 *
 * SEM ATALHO (22/12/2026, decisão do Paulo): por um dia a abertura teve
 * pulo por gesto (toque, rolagem ou tecla corriam pro clique do logo,
 * desde 17/12) e versão curta ao recarregar na mesma aba. O Paulo achou
 * rápida demais e mandou voltar: roda inteira, sempre. Não colocar atalho
 * de novo sem ele pedir. Ficou só o estado da abertura (marcarAbertura),
 * que o hero e o botão da Lia usam pra saber quando entrar.
 *
 * Histórico: cortina que se partia ao meio (25/08/2026), depois "o clique"
 * com os anéis girando até travar (24/11/2026). As duas estão no Git.
 */
const TAGS = ["Sites", "Atendimento com IA", "Automações"];

// ---- Painel de calibragem (segundos de timeline, sem o respiro inicial) ----
// Cada número marca o início de uma etapa. O clique sai de
// PRELOADER_OPEN_AT_S (lib/preloader): o logo afunda 0,2s antes do site
// começar a abrir. Pra mudar quando o site abre, mexer lá.
const T = {
  escalaConstrucao: 2.4, // a logo é construída grande no centro (no máximo 2,4x)...
  ocupacao: 0.42, // ...ocupando até 42% do lado menor da tela
  eixos: 0, // linhas de eixo crescendo a partir do centro
  circulosGuia: 0.1, // os dois círculos-guia se desenhando
  diagonal: 0.4, // a diagonal dos cortes
  contorno: 0.5, // linha fina contornando o anel de fora (o de dentro vem logo depois)
  desenhoContorno: 0.95,
  giroInicial: 75, // graus que os anéis começam fora do lugar
  giroAntesDoEncaixe: 28, // graus que ainda faltam quando o encaixe começa
  encaixe: 1.6, // anéis travando no lugar, com balanço
  acomodar: 1.3, // duração do balanço até parar
  preenchimento: 1.75, // limão correndo pelo traço
  desenhoPreenchimento: 0.6,
  miolo: 2.1, // miolo saltando no meio
  guiasSaem: 2.0,
  recolhe: 2.35, // a logo encolhe até o lugar dela, em cima do nome
  duracaoRecolhe: 0.9,
  nome: 2.55, // nome subindo letra por letra
  clique: PRELOADER_OPEN_AT_S - 0.2, // logo afunda; o site começa a abrir 0,2s depois
};

// ---- Geometria da logo (os mesmos números do Logo.jsx) ----
// No Logo.jsx cada anel é um <circle> com strokeDasharray "traço vão",
// girado -58 graus. Aqui o traço vira um arco de verdade, pra poder ser
// desenhado e contornado. Medido no viewBox 0 0 64 64.
const CENTRO = 32;
const ESPESSURA = 5;
const GIRO = -58;
const ANEIS = [
  { raio: 22, traco: 97 },
  { raio: 13, traco: 60 },
];
const RAIO_MIOLO = 6;

const rad = (g) => (g * Math.PI) / 180;
const ponto = (r, g) =>
  `${(CENTRO + r * Math.cos(rad(g))).toFixed(3)} ${(
    CENTRO +
    r * Math.sin(rad(g))
  ).toFixed(3)}`;

function medirArco({ raio, traco }) {
  const varre = (traco / raio) * (180 / Math.PI);
  return {
    a0: GIRO,
    a1: GIRO + varre,
    grande: varre > 180 ? 1 : 0,
    // meio do vão, onde fica o corte
    corte: GIRO + varre + (360 - varre) / 2,
  };
}

// O traço grosso, do começo ao fim do arco (ponta redonda, como no Logo.jsx).
function caminhoTraco(anel) {
  const { a0, a1, grande } = medirArco(anel);
  const r = anel.raio;
  return `M${ponto(r, a0)} A${r} ${r} 0 ${grande} 1 ${ponto(r, a1)}`;
}

// A silhueta do traço grosso: borda de fora, ponta redonda, borda de
// dentro voltando, ponta redonda. É o que a linha fina contorna.
function caminhoContorno(anel) {
  const { a0, a1, grande } = medirArco(anel);
  const m = ESPESSURA / 2;
  const ro = anel.raio + m;
  const ri = anel.raio - m;
  return (
    `M${ponto(ro, a0)} A${ro} ${ro} 0 ${grande} 1 ${ponto(ro, a1)} ` +
    `A${m} ${m} 0 0 1 ${ponto(ri, a1)} ` +
    `A${ri} ${ri} 0 ${grande} 0 ${ponto(ri, a0)} ` +
    `A${m} ${m} 0 0 1 ${ponto(ro, a0)}Z`
  );
}

const ANGULO_CORTE = medirArco(ANEIS[0]).corte;
const ALCANCE_GUIAS = 34; // até onde as guias passam do centro

export default function Preloader() {
  useEffect(() => {
    const preloader = document.querySelector(".preloader");
    const tagsOverlay = document.querySelector(".tags-overlay");
    if (!preloader || !tagsOverlay) {
      // Sem a camada não há o que esperar: o hero não pode ficar escondido
      // aguardando uma abertura que nunca vai acontecer.
      marcarAbertura("fim");
      return;
    }

    const finalizar = () => {
      document.documentElement.style.overflow = "";
      preloader.style.display = "none";
      tagsOverlay.style.display = "none";
      marcarAbertura("fim");
    };

    // Aba aberta em segundo plano (ctrl+clique, link restaurado na sessão)
    // não recebe requestAnimationFrame, e o GSAP anda por ele: a timeline
    // ficaria parada no primeiro frame e a pessoa encontraria a tela preta
    // com a página travada ao voltar. Ninguém está vendo a abertura mesmo,
    // então ela é pulada por inteiro.
    if (document.hidden) {
      finalizar();
      return;
    }

    CustomEase.create("hop", ".8, 0, .3, 1");
    document.documentElement.style.overflow = "hidden";
    marcarAbertura("rodando");

    const logo = preloader.querySelector(".intro-logo");
    const onda = tagsOverlay.querySelector(".intro-onda");

    const ctx = gsap.context(() => {
      const titulos = document.querySelectorAll(
        ".preloader h1, .tags-overlay p, .intro-logo"
      );
      gsap.set(titulos, { opacity: 0 });

      const splits = [];

      // Cada letra vira <div class="char"><span>L</span></div>: a div
      // corta, o span desliza por dentro.
      const split = new SplitText(".preloader .intro-title h1", {
        type: "words,chars",
        wordsClass: "word",
        charsClass: "char",
      });
      split.chars.forEach((char) => {
        char.innerHTML = `<span>${char.textContent}</span>`;
      });
      splits.push(split);

      document.querySelectorAll(".tag p").forEach((el) => {
        splits.push(new SplitText(el, { type: "words", wordsClass: "word" }));
      });

      const tl = gsap.timeline({
        defaults: { ease: "hop" },
        delay: PRELOADER_START_DELAY_S,
        onComplete: finalizar,
      });

      // A logo começa grande no meio da tela. A conta espera a fonte: o
      // lugar final da logo depende da altura do nome, e até a fonte
      // carregar tudo está invisível mesmo.
      const revelar = () => {
        if (logo && tl.time() < T.recolhe) {
          gsap.set(logo, { clearProps: "transform" });
          const caixa = logo.getBoundingClientRect();
          const w = window.innerWidth;
          const h = window.innerHeight;
          const escala = Math.max(
            1,
            Math.min(T.escalaConstrucao, (Math.min(w, h) * T.ocupacao) / caixa.width)
          );
          gsap.set(logo, {
            y: h / 2 - (caixa.top + caixa.height / 2),
            scale: escala,
          });
        }
        gsap.set(titulos, { opacity: 1 });
      };
      const fontes = document.fonts?.ready;
      if (fontes?.then) fontes.then(revelar).catch(revelar);
      else revelar();

      montarConstrucao(tl, logo);

      // Etiquetas nos cantos: entram junto com o nome e saem antes do clique.
      const tags = gsap.utils.toArray(".tag");
      tags.forEach((tag, i) => {
        tl.to(
          tag.querySelectorAll("p .word"),
          { y: "0%", duration: 0.75 },
          T.nome + i * 0.1
        );
        tl.to(
          tag.querySelectorAll("p .word"),
          { y: "110%", duration: 0.75 },
          T.clique - 0.2 + i * 0.1
        );
      });

      // O nome sobe letra por letra e fica parado até a tela abrir.
      tl.to(
        ".preloader .intro-title .char span",
        { y: "0%", duration: 0.75, stagger: 0.05 },
        T.nome
      );

      montarClique(tl, { preloader, logo, onda, inicio: T.clique });

      // O site começa a aparecer aqui: é o sinal pro texto do hero entrar.
      tl.call(() => marcarAbertura("abrindo"), null, PRELOADER_OPEN_AT_S);

      // Modo de teste: /?abertura deixa a timeline no console
      // (window.__abertura.pause().seek(2)) pra conferir quadro a quadro.
      if (/[?&]abertura/.test(window.location.search)) {
        window.__abertura = tl;
      }

      return () => splits.forEach((s) => s.revert());
    });

    return () => {
      ctx.revert();
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <>
      <div className="preloader" aria-hidden="true">
        <div className="intro-title">
          <div className="intro-logo">
            <LogoAbertura />
          </div>
          <h1 className="type-display">Viza Click</h1>
        </div>
      </div>

      <div className="tags-overlay" aria-hidden="true">
        {TAGS.map((tag, i) => (
          <div key={tag} className={`tag tag-${i + 1}`}>
            <p className="type-label">{tag}</p>
          </div>
        ))}
        <div className="intro-onda" />
      </div>
    </>
  );
}

/**
 * A construção da logo, do primeiro traço até o miolo. Os caminhos que se
 * desenham usam pathLength="100", então o "comprimento" de todos é 100.
 */
function montarConstrucao(tl, logo) {
  if (!logo) return;
  const q = (s) => Array.from(logo.querySelectorAll(s));
  const eixos = q(".guia-eixo");
  const circulos = q(".guia-circulo");
  const diagonal = q(".guia-diagonal");
  const aneis = q(".anel");
  const contornos = q(".anel-contorno");
  const tracos = q(".anel-traco");
  const mioloContorno = q(".miolo-contorno");
  const miolo = q(".miolo");
  const origem = `${CENTRO} ${CENTRO}`;

  // estado inicial
  gsap.set(eixos, { scaleX: 0, svgOrigin: origem });
  gsap.set(diagonal, { scaleX: 0, svgOrigin: origem });
  gsap.set([...circulos, ...contornos, ...mioloContorno], {
    strokeDasharray: 100,
    strokeDashoffset: 100,
  });
  gsap.set(tracos, { strokeDasharray: 100, strokeDashoffset: 100, opacity: 0 });
  gsap.set(aneis, {
    rotate: (i) => (i === 0 ? T.giroInicial : -T.giroInicial),
    svgOrigin: origem,
  });
  gsap.set(miolo, { scale: 0, svgOrigin: origem });

  // 1. As guias: eixos saindo do centro, círculos e a diagonal dos cortes.
  tl.to(eixos, { scaleX: 1, duration: 0.7, stagger: 0.08, ease: "power3.out" }, T.eixos)
    .to(circulos, { strokeDashoffset: 0, duration: 0.9, stagger: 0.1, ease: "power2.inOut" }, T.circulosGuia)
    .to(diagonal, { scaleX: 1, duration: 0.55, ease: "power3.out" }, T.diagonal);

  // 2. O contorno de cada anel se traça enquanto os anéis giram devagar,
  //    ainda fora do lugar.
  tl.to(
    contornos,
    { strokeDashoffset: 0, duration: T.desenhoContorno, stagger: 0.15, ease: "power2.inOut" },
    T.contorno
  )
    .to(
      mioloContorno,
      { strokeDashoffset: 0, duration: 0.6, ease: "power2.inOut" },
      T.contorno + 0.4
    )
    .to(
      aneis,
      {
        rotate: (i) => (i === 0 ? T.giroAntesDoEncaixe : -T.giroAntesDoEncaixe),
        duration: T.encaixe - T.contorno + 0.15,
        ease: "power1.inOut",
      },
      T.contorno - 0.15
    );

  // 3. O encaixe: os anéis travam no lugar com um balanço e os cortes caem
  //    em cima da diagonal. O limão corre pelo traço enquanto o balanço
  //    assenta, a linha fina some e o miolo salta.
  tl.to(
    aneis,
    { rotate: 0, duration: T.acomodar, ease: "elastic.out(1, 0.38)" },
    T.encaixe
  )
    .set(tracos, { opacity: 1 }, T.preenchimento)
    .to(
      tracos,
      { strokeDashoffset: 0, duration: T.desenhoPreenchimento, stagger: 0.1, ease: "power2.inOut" },
      T.preenchimento
    )
    .to(
      contornos,
      { opacity: 0, duration: 0.35, ease: "power1.out" },
      T.preenchimento + T.desenhoPreenchimento
    )
    .to(miolo, { scale: 1, duration: 0.6, ease: "back.out(2.4)" }, T.miolo)
    .to(mioloContorno, { opacity: 0, duration: 0.3, ease: "power1.out" }, T.miolo + 0.1);

  // 4. As guias recolhem pro centro e somem, e a logo pronta encolhe até
  //    o lugar dela, em cima do nome que já vem subindo.
  tl.to(
    [...eixos, ...diagonal],
    { scaleX: 0, duration: 0.55, ease: "power2.in" },
    T.guiasSaem
  )
    .to(circulos, { opacity: 0, duration: 0.5, ease: "power1.out" }, T.guiasSaem)
    .to(logo, { y: 0, scale: 1, duration: T.duracaoRecolhe, ease: "power3.inOut" }, T.recolhe);
}

/**
 * O clique, aprovado em 24/11/2026. A tela começa a abrir 0,2s depois do
 * início (o logo afunda e solta), que é PRELOADER_OPEN_AT_S.
 *
 * A abertura em si (anéis se soltando e o círculo crescendo) ficou mais
 * lenta em 14/12/2026, a pedido do Paulo: o zoom do logo abrindo o site
 * estava rápido demais ("só levemente" mais devagar). Anéis em 1,0s e
 * círculo em 1,3s.
 */
function montarClique(tl, { preloader, logo, onda, inicio }) {
  if (!logo) return;
  const svg = logo.querySelector("svg");
  const aneis = logo.querySelectorAll(".anel");
  const miolo = logo.querySelector(".miolo");
  const abre = inicio + 0.2;

  // 1. O clique: o logo afunda e solta.
  tl.to(svg, { scale: 0.8, duration: 0.2, ease: "power2.in" }, inicio).to(
    svg,
    { scale: 1, duration: 0.3, ease: "back.out(3)" },
    abre
  );

  // 2. Os anéis se soltam pra fora, como a onda de um toque.
  tl.to(
    aneis,
    { scale: 2.6, opacity: 0, duration: 1.0, stagger: 0.06, ease: "power2.out" },
    abre
  );

  // 3. A tela abre num círculo que nasce do miolo e engole o nome. A
  //    máscara é um radial-gradient com o raio numa variável CSS; a onda
  //    limão é um anel que acompanha a borda do buraco e some no fim.
  const estado = { p: 0 };
  let raioFinal = 0;

  tl.to(
    estado,
    {
      p: 1,
      duration: 1.3,
      onStart: () => {
        const caixa = miolo.getBoundingClientRect();
        const cx = caixa.left + caixa.width / 2;
        const cy = caixa.top + caixa.height / 2;
        const w = window.innerWidth;
        const h = window.innerHeight;
        raioFinal = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + 8;
        preloader.style.setProperty("--cx", `${cx}px`);
        preloader.style.setProperty("--cy", `${cy}px`);
        preloader.style.setProperty("--r", "0px");
        preloader.classList.add("abrindo");
        if (onda) {
          onda.style.left = `${cx}px`;
          onda.style.top = `${cy}px`;
        }
      },
      onUpdate: () => {
        const r = estado.p * raioFinal;
        preloader.style.setProperty("--r", `${r}px`);
        if (onda) {
          onda.style.width = `${r * 2}px`;
          onda.style.height = `${r * 2}px`;
          onda.style.opacity = String(
            estado.p < 0.5 ? 1 : Math.max(0, 1 - (estado.p - 0.5) / 0.5)
          );
        }
      },
    },
    abre
  );
}

/**
 * A logo da abertura: as guias de construção atrás, e cada anel num <g>
 * próprio (pra girar) com a linha fina do contorno e o traço grosso.
 * Desenhada a partir dos mesmos números do Logo.jsx.
 */
function LogoAbertura() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <g className="intro-guias">
        <line className="guia-eixo" x1={CENTRO - ALCANCE_GUIAS} y1={CENTRO} x2={CENTRO + ALCANCE_GUIAS} y2={CENTRO} />
        <line className="guia-eixo" x1={CENTRO} y1={CENTRO - ALCANCE_GUIAS} x2={CENTRO} y2={CENTRO + ALCANCE_GUIAS} />
        {ANEIS.map(({ raio }) => (
          <circle
            key={raio}
            className="guia-circulo"
            cx={CENTRO}
            cy={CENTRO}
            r={raio}
            pathLength="100"
            transform={`rotate(${ANGULO_CORTE} ${CENTRO} ${CENTRO})`}
          />
        ))}
        {/* deitada e girada pelo grupo, pra crescer ao longo dela mesma */}
        <g transform={`rotate(${ANGULO_CORTE} ${CENTRO} ${CENTRO})`}>
          <line className="guia-diagonal" x1={CENTRO - ALCANCE_GUIAS} y1={CENTRO} x2={CENTRO + ALCANCE_GUIAS} y2={CENTRO} />
        </g>
      </g>
      {ANEIS.map((anel) => (
        <g key={anel.raio} className="anel">
          <path className="anel-contorno" d={caminhoContorno(anel)} pathLength="100" />
          <path className="anel-traco" d={caminhoTraco(anel)} pathLength="100" />
        </g>
      ))}
      <circle className="miolo-contorno" cx={CENTRO} cy={CENTRO} r={RAIO_MIOLO} pathLength="100" />
      <circle className="miolo" cx={CENTRO} cy={CENTRO} r={RAIO_MIOLO} fill="currentColor" />
    </svg>
  );
}
