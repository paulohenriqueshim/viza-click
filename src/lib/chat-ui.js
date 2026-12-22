// Evento que abre o chat da Lia a partir de qualquer lugar da página.
//
// O estado de aberto/fechado mora dentro do ChatWidget. Em vez de subir
// esse estado pra um contexto só pra dois botões, os CTAs disparam este
// evento e o widget escuta. Mantém o widget dono da própria lógica.
//
// Desde 22/12/2026 o evento pode levar uma pergunta pronta (ex.: "Quanto
// custa o sistema de escala?"). Ela entra no campo de texto, sem enviar:
// a pessoa só toca em enviar. Não envia sozinha de propósito: clique sem
// querer não gasta chamada de API, e apertar "enviar" é o primeiro passo
// da conversa que a pessoa dá por conta própria.
export const ABRIR_CHAT_EVENT = "vc:abrir-chat";

export function abrirChat(pergunta) {
  window.dispatchEvent(
    new CustomEvent(ABRIR_CHAT_EVENT, {
      detail: typeof pergunta === "string" ? { pergunta } : {},
    })
  );
}
