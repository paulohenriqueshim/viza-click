"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Logo from "./Logo";
import BotaoLiaFlutuante from "./BotaoLiaFlutuante";
import { WHATSAPP_URL } from "@/lib/contact";
import { ABRIR_CHAT_EVENT } from "@/lib/chat-ui";

// Limite simples de mensagens por sessão de navegador — contorna abuso
// básico sem precisar de banco de dados externo (decisão registrada no
// plano de migração do bot de WhatsApp pro site). É client-side, então
// contornável por quem souber limpar o sessionStorage; suficiente pro
// volume inicial. O backend (src/app/api/chat/route.js) também limita o
// tamanho da conversa como segunda camada.
const MAX_MESSAGES_PER_SESSION = 20;
const STORAGE_KEY = "vc-chat-history";
const COUNT_KEY = "vc-chat-count";
// Marca que esta conversa já virou aviso pro Paulo (seja porque a Lia
// chamou o handoff, seja porque o beacon de saída já foi enviado). Fica no
// sessionStorage pra sobreviver a um F5 no meio da conversa.
const REPORTED_KEY = "vc-chat-reportado";
// Onde fica o aviso "fala com o Paulo no WhatsApp" depois que a Lia passa
// a venda (índice da mensagem e se a pessoa já deixou contato).
const AVISO_KEY = "vc-chat-aviso";

// Desde 05/11/2026 a Lia existe pra tirar dúvida sobre os produtos. A
// saudação antiga ("me conta o que seu negócio faz") já abria a conversa
// como questionário, e a seguinte listava os produtos, o que o Paulo achou
// com cara de robô. Fica curta e aberta.
const GREETING = {
  role: "assistant",
  content: "Oi! Sou a Lia, assistente da Viza Click. Como posso te ajudar?",
};

function loadSession(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveSession(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // sessionStorage indisponível (modo privado etc.) — segue sem persistir.
  }
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([GREETING]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [count, setCount] = useState(0);
  const [ended, setEnded] = useState(false);
  // Como a conversa acabou: decide o que aparece no lugar do campo de
  // texto. Só dois jeitos de acabar desde 05/11/2026: "limite" (bateu o
  // teto de mensagens da sessão, ganha o WhatsApp) e "abuso" (sem saída).
  // Passar a venda pro Paulo NÃO acaba a conversa: vira o aviso abaixo.
  const [desfecho, setDesfecho] = useState("limite");
  const [aviso, setAviso] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const painelRef = useRef(null);
  const hydrated = useRef(false);
  // Espelho das mensagens num ref: o listener de saída da página é
  // registrado uma vez só e leria um `messages` congelado no primeiro
  // render se dependesse do estado.
  const messagesRef = useRef(messages);
  const jaReportou = useRef(false);

  // Hidrata a partir do sessionStorage só no cliente, depois do primeiro
  // render, pra não divergir do HTML gerado no servidor (SSR).
  useEffect(() => {
    const savedMessages = loadSession(STORAGE_KEY, null);
    const savedCount = loadSession(COUNT_KEY, 0);
    if (savedMessages && savedMessages.length > 0) setMessages(savedMessages);
    setCount(savedCount);
    if (savedCount >= MAX_MESSAGES_PER_SESSION) setEnded(true);
    setAviso(loadSession(AVISO_KEY, null));
    if (loadSession(REPORTED_KEY, false)) jaReportou.current = true;
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    saveSession(STORAGE_KEY, messages);
  }, [messages]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Quem fecha a aba no meio da conversa não manda mais nenhuma
  // requisição, então o servidor nunca saberia que essa pessoa existiu. O
  // sendBeacon é a única forma de mandar algo que sobrevive ao
  // fechamento da página (um fetch comum é cancelado no meio).
  //
  // O `pagehide` cobre fechar a aba e navegar pra fora; o
  // `visibilitychange` cobre o celular, onde trocar de app às vezes é a
  // última coisa que acontece antes do navegador matar a página. Isso faz
  // com que trocar de app e voltar também conte como saída — preferimos
  // avisar demais a perder um lead, e o servidor ainda descarta o que não
  // tiver informação concreta.
  useEffect(() => {
    const reportarSaida = () => {
      if (jaReportou.current) return;

      const historico = messagesRef.current;
      // Sem nada digitado não há o que avisar (a saudação é da Lia).
      if (!historico.some((m) => m.role === "user")) return;

      jaReportou.current = true;
      saveSession(REPORTED_KEY, true);

      try {
        navigator.sendBeacon(
          "/api/chat/abandono",
          new Blob([JSON.stringify({ history: historico })], {
            type: "application/json",
          })
        );
      } catch {
        // Navegador sem sendBeacon: perde-se o aviso, mas nunca a conversa.
      }
    };

    const aoEsconder = () => {
      if (document.visibilityState === "hidden") reportarSaida();
    };

    document.addEventListener("visibilitychange", aoEsconder);
    window.addEventListener("pagehide", reportarSaida);

    return () => {
      document.removeEventListener("visibilitychange", aoEsconder);
      window.removeEventListener("pagehide", reportarSaida);
    };
  }, []);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  // Os CTAs da página abrem o chat por evento, sem precisar subir este
  // estado pra um contexto só por causa de dois botões.
  // Com pergunta pronta (link "Quanto custa?" da página), ela entra no campo
  // sem apagar o que a pessoa já tinha começado a escrever.
  useEffect(() => {
    const abrir = (e) => {
      setOpen(true);
      const pergunta = e?.detail?.pergunta;
      if (pergunta) {
        setInput((atual) => (atual.trim() ? atual : pergunta));
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener(ABRIR_CHAT_EVENT, abrir);
    return () => window.removeEventListener(ABRIR_CHAT_EVENT, abrir);
  }, []);

  // No iPhone, quando o teclado sobe, o viewport de LAYOUT não muda, só o
  // visual. Um painel com height 100% continua do tamanho da tela inteira
  // e empurra o campo de texto pra debaixo do teclado. Aqui o painel é
  // medido pelo visualViewport, que é o que de fato está visível, e o
  // offsetTop reposiciona ele quando o iOS desloca a página.
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    const painel = painelRef.current;
    if (!vv || !painel) return;

    const limpar = () => {
      painel.style.height = "";
      painel.style.transform = "";
    };

    const ajustar = () => {
      // Só no mobile: no desktop o painel é uma caixa flutuante de
      // tamanho fixo e não tem teclado empurrando nada.
      if (!window.matchMedia("(max-width: 767px)").matches) {
        limpar();
        return;
      }
      painel.style.height = `${vv.height}px`;
      painel.style.transform = `translateY(${vv.offsetTop}px)`;
    };

    ajustar();
    vv.addEventListener("resize", ajustar);
    vv.addEventListener("scroll", ajustar);
    window.addEventListener("orientationchange", ajustar);

    return () => {
      vv.removeEventListener("resize", ajustar);
      vv.removeEventListener("scroll", ajustar);
      window.removeEventListener("orientationchange", ajustar);
      limpar();
    };
  }, [open]);

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending || ended) return;

    if (count >= MAX_MESSAGES_PER_SESSION) {
      setEnded(true);
      return;
    }

    const nextHistory = [...messages, { role: "user", content: text }];
    setMessages(nextHistory);
    setInput("");
    setSending(true);
    setErrorMsg("");

    // Devolve o foco pro campo ainda DENTRO do gesto de envio (clique no
    // botão ou Enter). Sem isso, quem envia clicando no botão deixa o foco
    // no botão e precisa clicar no campo de novo pra continuar escrevendo.
    // Tem que ser síncrono aqui: no iOS, focus() disparado depois do await
    // do fetch já está fora do gesto do usuário e o teclado não sobe.
    inputRef.current?.focus();

    const nextCount = count + 1;
    setCount(nextCount);
    saveSession(COUNT_KEY, nextCount);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // jaPassou: o servidor não guarda estado, então é o widget que conta
        // se a venda já foi passada pro Paulo (evita e-mail repetido).
        body: JSON.stringify({
          history: nextHistory,
          jaPassou: aviso ? { passou: true, temContato: aviso.temContato } : null,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Erro ao responder");
      }

      const data = await res.json();
      // Quando a Lia encerra, ela às vezes chama só a ferramenta de registro
      // e não escreve nada junto. Sem esta guarda, o chat ganhava uma bolha
      // vazia como última mensagem. Quem fecha a conversa nesse caso é o
      // aviso de encerramento logo abaixo, que já diz o que precisa.
      const resposta = (data.reply || "").trim();
      if (resposta) {
        setMessages((prev) => [...prev, { role: "assistant", content: resposta }]);
      }
      // A Lia passou a venda pro Paulo: o e-mail já saiu, então o beacon
      // de saída não pode mandar um segundo da mesma pessoa. O aviso com o
      // botão do WhatsApp aparece logo depois desta resposta (se ela passar
      // de novo, ele desce junto) e o campo continua aberto.
      if (data.handoff) {
        jaReportou.current = true;
        saveSession(REPORTED_KEY, true);
        const novoAviso = {
          depoisDe: nextHistory.length - (resposta ? 0 : 1),
          temContato: Boolean(data.temContato || aviso?.temContato),
        };
        setAviso(novoAviso);
        saveSession(AVISO_KEY, novoAviso);
      }
      if (data.encerrar) {
        if (data.desfecho) setDesfecho(data.desfecho);
        setEnded(true);
      }
    } catch (err) {
      setErrorMsg(
        err.message || "Não consegui responder agora. Tenta de novo em instantes."
      );
    } finally {
      setSending(false);
    }

    if (nextCount >= MAX_MESSAGES_PER_SESSION) setEnded(true);
  }

  return (
    <>
      {/* Botão flutuante de volta desde 17/12/2026 (tinha saído em
          09/09/2026): quem procura o chat no canto não achava. Ele some com
          o painel aberto e quando um botão da página passa por baixo dele
          (ver BotaoLiaFlutuante.jsx). Os CTAs das seções continuam abrindo
          o mesmo painel pelo evento ABRIR_CHAT_EVENT. */}
      {!open && <BotaoLiaFlutuante onAbrir={() => setOpen(true)} />}
      {open && (
        <div
          ref={painelRef}
          className="fixed inset-0 z-[59] flex h-[100dvh] w-full flex-col overflow-hidden border border-border bg-bg md:inset-auto md:bottom-8 md:right-8 md:h-[560px] md:max-h-[75vh] md:w-[380px] md:rounded-2xl"
          role="dialog"
          aria-label="Chat com a Viza Click"
        >
          {/* Cabeçalho — o X vale pros dois tamanhos desde que o botão
              flutuante saiu: ele é agora a única forma de fechar o painel,
              então não pode mais ficar escondido no desktop. */}
          <div className="flex items-center gap-2.5 border-b border-border bg-bg/85 backdrop-blur-sm px-5 py-4 shrink-0">
            <Logo size={22} className="text-accent" />
            <div className="flex flex-col leading-tight flex-1">
              <span className="font-body font-semibold text-sm text-fg">Lia — Viza Click</span>
              <span className="font-body text-xs text-fg-muted">
                Responde na hora, sem enrolação
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar chat"
              className="-mr-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-fg-muted transition-colors hover:text-fg"
            >
              <CloseIcon />
            </button>
          </div>

          {/* Mensagens */}
          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
            {messages.map((m, i) => (
              <Fragment key={i}>
                <ChatBubble role={m.role} content={m.content} />
                {aviso && aviso.depoisDe === i && (
                  <AvisoPaulo temContato={aviso.temContato} />
                )}
              </Fragment>
            ))}
            {sending && <TypingBubble />}
            {errorMsg && (
              <p className="text-xs text-fg-muted bg-bg-elevated border border-border rounded-xl px-4 py-3">
                {errorMsg}
              </p>
            )}
            {ended && !errorMsg && <EndedNotice desfecho={desfecho} />}
          </div>

          {/* Campo de mensagem.

              O input NÃO leva `disabled={sending}` de propósito: desabilitar
              um campo faz o navegador tirar o foco dele, e reabilitar não
              devolve — era isso que obrigava a clicar no campo de novo a
              cada mensagem enviada. Sem o disabled, dá pra continuar
              escrevendo enquanto a Lia responde, e no celular o teclado não
              fecha e reabre a cada envio. Quem segura o envio duplicado é o
              botão (disabled) mais a checagem de `sending` no handleSend. */}
          {!ended && (
            <form onSubmit={handleSend} className="flex shrink-0 items-center gap-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-3">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escreve aqui..."
                maxLength={2000}
                className="min-w-0 flex-1 rounded-full border border-border bg-bg-elevated px-4 py-3 text-base text-fg transition-colors placeholder:text-fg-muted focus:border-accent focus:outline-none md:py-2.5 md:text-sm"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Enviar mensagem"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-bg transition-colors hover:opacity-90 disabled:bg-bg-elevated disabled:text-fg-muted disabled:ring-1 disabled:ring-border md:h-10 md:w-10"
              >
                <SendIcon />
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}

function ChatBubble({ role, content }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 font-body text-[15px] leading-relaxed md:text-sm ${
          isUser
            ? "bg-accent text-bg rounded-br-sm"
            : "bg-bg-elevated text-fg border border-border rounded-bl-sm"
        }`}
      >
        {content}
      </p>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="flex justify-start">
      <div className="bg-bg-elevated border border-border rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1 items-center">
        <span className="w-1.5 h-1.5 rounded-full bg-fg-muted animate-bounce [animation-delay:-0.3s]" />
        <span className="w-1.5 h-1.5 rounded-full bg-fg-muted animate-bounce [animation-delay:-0.15s]" />
        <span className="w-1.5 h-1.5 rounded-full bg-fg-muted animate-bounce" />
      </div>
    </div>
  );
}

/**
 * Aviso que entra na conversa quando a Lia passa a venda pro Paulo. Não
 * fecha o chat: a pessoa pode continuar tirando dúvida embaixo dele.
 *
 * O texto depende de ela já ter deixado contato. Sem contato, prometer
 * "vamos te chamar" seria mentira: não teria como.
 *
 * Sem o nome do Paulo desde 14/12/2026: a frase da Lia logo acima já fala
 * dele, e o aviso repetindo "o Paulo" e o botão "Chamar o Paulo" faziam o
 * nome aparecer três vezes na mesma tela (pedido dele: pode falar o nome,
 * mas não toda hora).
 */
function AvisoPaulo({ temContato }) {
  return (
    <div className="bg-bg-elevated border border-border rounded-2xl px-4 py-3.5 flex flex-col gap-2.5">
      <p className="text-sm font-body text-fg leading-relaxed">
        {temContato
          ? "Contato anotado, a gente te chama por lá. Se quiser adiantar, é só chamar no WhatsApp."
          : "Quer falar agora? Chama no WhatsApp. Ou deixa um contato aqui que a gente te chama."}
      </p>
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center bg-accent text-bg font-medium rounded-full px-4 py-2 text-sm hover:opacity-90 transition-opacity"
      >
        Chamar no WhatsApp
      </a>
    </div>
  );
}

/**
 * O que fica no lugar do campo de texto quando a conversa fecha. Só fecha
 * por limite de mensagens (quem chegou lá ganha o WhatsApp pra continuar)
 * ou por abuso (sem canal nenhum: o WhatsApp é do Paulo, não é prêmio de
 * consolação pra quem veio derrubar o chat).
 */
const FINAIS = {
  limite: {
    texto:
      "Essa conversa chegou no limite de mensagens. Pra continuar, chama no WhatsApp.",
    botao: "Chamar no WhatsApp",
  },
  abuso: {
    texto: "Conversa encerrada.",
    botao: null,
  },
};

function EndedNotice({ desfecho = "limite" }) {
  const final = FINAIS[desfecho] || FINAIS.limite;

  return (
    <div className="bg-bg-elevated border border-border rounded-2xl px-4 py-3.5 flex flex-col gap-2.5">
      <p className="text-sm font-body text-fg leading-relaxed">{final.texto}</p>
      {final.botao && (
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center bg-accent text-bg font-medium rounded-full px-4 py-2 text-sm hover:opacity-90 transition-opacity"
        >
          {final.botao}
        </a>
      )}
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path
        d="M4 4L14 14M14 4L4 14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M14 2L7 9M14 2L9.5 14L7 9M14 2L2 6.5L7 9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
