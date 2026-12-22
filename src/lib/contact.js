export const WHATSAPP_NUMBER = "5511995945650";

// Mensagem genérica. É a mesma que o bot temporário da escala (VPS) usava
// como gatilho exato em 13/11/2026: não mudar o texto sem lembrar disso.
export const WHATSAPP_MESSAGE = "Olá! Vim pelo site da Viza Click e quero saber mais.";

// Mensagem pronta por assunto (24/11/2026). Quem chega pelo Instagram quer
// falar logo; com o assunto escrito na primeira mensagem, o Paulo já sabe o
// que a pessoa quer sem precisar perguntar, e a pessoa não precisa pensar no
// que escrever. Começam todas igual pra ele bater o olho e saber que veio do
// site.
export const ASSUNTOS = {
  escala: "Olá! Vim pelo site da Viza Click e quero saber do sistema de escala.",
  cartao: "Olá! Vim pelo site da Viza Click e quero saber do Cartão Viza Click.",
  atendimento: "Olá! Vim pelo site da Viza Click e quero saber do atendimento com IA no site.",
  avaliacao: "Olá! Vim pelo site da Viza Click e quero saber do Cartão de Avaliação.",
  site: "Olá! Vim pelo site da Viza Click e quero um site.",
  sistema: "Olá! Vim pelo site da Viza Click e quero saber de automação ou sistema sob medida.",
};

export function whatsappUrl(assunto) {
  const mensagem = ASSUNTOS[assunto] || WHATSAPP_MESSAGE;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensagem)}`;
}

export const WHATSAPP_URL = whatsappUrl();

// O número escrito por extenso (17/12/2026), pra quem quer salvar ou
// discar em vez de tocar no botão. Sai do mesmo WHATSAPP_NUMBER, então
// trocar o número lá troca aqui também. Ex.: "(11) 99594-5650".
export const WHATSAPP_EXIBICAO = `(${WHATSAPP_NUMBER.slice(2, 4)}) ${WHATSAPP_NUMBER.slice(
  4,
  9
)}-${WHATSAPP_NUMBER.slice(9)}`;

// De onde a Viza atende. Mesmo fato que a Lia fala ("São Paulo, atendendo o
// mundo todo, tudo online", em lib/chat/systemPrompt.js).
export const AREA_ATENDIMENTO = "De São Paulo, online pra todo o Brasil";
export const INSTAGRAM_URL = "https://instagram.com/viza.click";
export const EMAIL = "contato@viza.click";
