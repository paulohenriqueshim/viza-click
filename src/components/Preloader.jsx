"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { SplitText } from "gsap/SplitText";
import {
  PRELOADER_START_DELAY_S,
  PRELOADER_OPEN_AT_S,
  PRELOADER_SKIP_TO_S,
  PRELOADER_SKIP_SPEED,
  PRELOADER_VISTA_KEY,
  marcarAbertura,
} from "@/lib/preloader";

function jaViuAbertura() {
  try {
    return window.sessionStorage.getItem(PRELOADER_VISTA_KEY) === "1";
  } catch {
    return false; // modo privado sem storage: mostra a abertura inteira
  }
}

function marcarVista() {
  try {
    window.sessionStorage.setItem(PRELOADER_VISTA_KEY, "1");
  } catch {
    // sem storage, a próxima atualização mostra a abertura inteira de novo
  }
}

gsap.registerPlugin(CustomEase, SplitText);

/**
 * Abertura "o clique", aprovada pelo Paulo em 24/11/2026 ("que abertura
 * bonita!"). Ele tinha pedido uma abertura mais bonita sem aumentar a
 * espera, então o tempo total é o mesmo da cortina antiga (~3,9s, contando
 * o respiro inicial).
 *
 * Como funciona: o logo se monta (anéis girando em sentidos opostos até
 * travar, miolo saltando), o nome sobe letra por letra embaixo dele e fica
 * parado pra ser lido, as etiquetas entram e saem pelos cantos, e o logo
 * "clica" (afunda e solta). No soltar, os anéis se soltam pra fora e o site
 * abre num círculo que nasce do miolo do logo, com uma onda limão na
 * borda. É o clique da Viza Click abrindo o site (e o círculo lê como a
 * lente do "Viza").
 *
 * A anterior era a cortina (duas camadas que se partiam ao meio, adaptada
 * do Lemon Bureau, de 25/08/2026). Saiu no mesmo dia da aprovação; está no
 * histórico do Git se um dia precisar.
 *
 * Roda em toda atualização da página, não uma vez por sessão. O markup é
 * renderizado no servidor pra cobrir a página desde a primeira pintura,
 * sem flash de conteúdo por baixo. Não pula por prefers-reduced-motion
 * (regra do Paulo: a abertura é o produto).
 *
 * Pulo por gesto (17/12/2026): uma revisão no celular achou que a tela
 * escura com o logo girando "parece que o site não carregou". A animação
 * continua inteira pra quem espera; quem toca, clica, aperta uma tecla ou
 * tenta rolar a página faz a timeline correr direto pro clique do logo, e o
 * site abre em menos de um segundo. O gesto é o mesmo que a pessoa já faz
 * quando acha que travou, então não precisa de aviso escrito na tela.
 *
 * Segunda vez na mesma aba (22/12/2026): quem atualiza a página ou volta
 * pro site já viu a abertura inteira, então ela começa direto no clique do
 * logo, pelo mesmo caminho do pulo por gesto. A primeira visita continua
 * vendo tudo. Ver PRELOADER_VISTA_KEY.
 */
const TAGS = ["Sites", "Atendimento com IA", "Automações"];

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

    let removerGestos = () => {};

    const repetida = jaViuAbertura();

    const finalizar = () => {
      removerGestos();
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
        // Só conta como vista se a timeline tocou (inteira ou pulada pela
        // própria pessoa). Aba aberta em segundo plano não marca.
        onComplete: () => {
          marcarVista();
          finalizar();
        },
      });

      const revelar = () => gsap.set(titulos, { opacity: 1 });
      const fontes = document.fonts?.ready;
      if (fontes?.then) fontes.then(revelar).catch(revelar);
      else revelar();

      // Etiquetas nos cantos: entram junto com o nome e saem antes do clique.
      const tags = gsap.utils.toArray(".tag");
      tags.forEach((tag, i) => {
        tl.to(
          tag.querySelectorAll("p .word"),
          { y: "0%", duration: 0.75 },
          0.5 + i * 0.1
        );
        tl.to(
          tag.querySelectorAll("p .word"),
          { y: "110%", duration: 0.75 },
          2 + i * 0.1
        );
      });

      // O nome sobe letra por letra e fica parado até a tela abrir. Numa
      // primeira tentativa ele saía antes e o logo descia pro centro
      // passando por cima dele: a marca ficava legível por um instante só.
      tl.to(
        ".preloader .intro-title .char span",
        { y: "0%", duration: 0.75, stagger: 0.05 },
        0.5
      );

      montarClique(tl, { preloader, logo, onda });

      // O site começa a aparecer aqui: é o sinal pro texto do hero entrar.
      tl.call(() => marcarAbertura("abrindo"), null, PRELOADER_OPEN_AT_S);

      // Pulo por gesto. Só adianta se ainda não passou do clique; depois
      // disso o site já está abrindo e só acelera o resto.
      const pular = () => {
        removerGestos();
        if (tl.time() < PRELOADER_SKIP_TO_S) tl.seek(PRELOADER_SKIP_TO_S);
        tl.timeScale(PRELOADER_SKIP_SPEED);
      };
      const aoTeclar = (e) => {
        // Tab e atalhos com modificador não são pressa de entrar.
        if (e.key === "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
        pular();
      };
      const gestos = ["pointerdown", "wheel", "touchmove"];
      gestos.forEach((evt) =>
        window.addEventListener(evt, pular, { passive: true })
      );
      window.addEventListener("keydown", aoTeclar);
      removerGestos = () => {
        gestos.forEach((evt) => window.removeEventListener(evt, pular));
        window.removeEventListener("keydown", aoTeclar);
      };

      // Já viu nesta aba: começa no clique do logo, sem esperar gesto.
      if (repetida) pular();

      return () => splits.forEach((s) => s.revert());
    });

    return () => {
      removerGestos();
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
 * O logo e o clique. A tela começa a abrir em 2,4s de timeline (3,0s
 * absolutos, que é quando o texto do hero entra, ver PRELOADER_OPEN_AT_S;
 * os 2.4 abaixo são esse mesmo instante). Esse instante veio da cortina antiga e não deve
 * mudar: o Paulo pediu "sem aumentar o tempo de espera".
 *
 * A abertura em si (anéis se soltando e o círculo crescendo) ficou mais
 * lenta em 14/12/2026, a pedido dele: o zoom do logo abrindo o site estava
 * rápido demais ("só levemente" mais devagar). Os anéis foram de 0,7s pra
 * 1,0s e o círculo de 0,9s pra 1,3s, então a tela termina de abrir em 3,7s
 * de timeline (antes 3,3s). A espera até o site começar a aparecer é a
 * mesma; só a revelação demora um pouco mais.
 */
function montarClique(tl, { preloader, logo, onda }) {
  if (!logo) return;
  const svg = logo.querySelector("svg");
  const aneis = logo.querySelectorAll(".anel");
  const miolo = logo.querySelector(".miolo");

  gsap.set(aneis, {
    rotate: (i) => (i === 0 ? -150 : 150),
    scale: 0.4,
    opacity: 0,
    svgOrigin: "32 32",
  });
  gsap.set(miolo, { scale: 0, svgOrigin: "32 32" });

  // 1. O logo se monta: anéis girando em sentidos opostos até travar no
  //    lugar e o miolo saltando no meio.
  tl.to(aneis, { rotate: 0, scale: 1, opacity: 1, duration: 1.1, stagger: 0.08 }, 0)
    .to(miolo, { scale: 1, duration: 0.6, ease: "back.out(2.2)" }, 0.2);

  // 2. O clique: o logo afunda e solta.
  tl.to(svg, { scale: 0.8, duration: 0.2, ease: "power2.in" }, 2.2).to(
    svg,
    { scale: 1, duration: 0.3, ease: "back.out(3)" },
    2.4
  );

  // 3. Os anéis se soltam pra fora, como a onda de um toque.
  tl.to(
    aneis,
    { scale: 2.6, opacity: 0, duration: 1.0, stagger: 0.06, ease: "power2.out" },
    2.4
  );

  // 4. A tela abre num círculo que nasce do miolo e engole o nome. A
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
    2.4
  );
}

/**
 * O mesmo desenho do Logo.jsx, com cada anel num <g> próprio pra girar
 * sem brigar com o rotate(-58) que dá a diagonal dos cortes.
 */
function LogoAbertura() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <g className="anel">
        <circle
          cx="32"
          cy="32"
          r="22"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="97 41"
          transform="rotate(-58 32 32)"
        />
      </g>
      <g className="anel">
        <circle
          cx="32"
          cy="32"
          r="13"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="60 22"
          transform="rotate(-58 32 32)"
        />
      </g>
      <circle className="miolo" cx="32" cy="32" r="6" fill="currentColor" />
    </svg>
  );
}
