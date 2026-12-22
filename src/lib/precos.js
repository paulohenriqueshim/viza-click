// ============================================================
//  TABELA DE PREÇOS (fonte única: site, prompt da Lia e rota do chat)
// ============================================================
//
// Valores dados pelo Paulo em 22/12/2026. Mudou um valor aqui, muda tudo:
// o prompt da Lia (systemPrompt.js) e a conferência da rota (route.js)
// leem desta tabela.
//
// ESTRATÉGIA (decidida em 22/12/2026, o Paulo pediu "não deixar estampado
// no site"): o site NÃO mostra número nenhum. A faixa "Investimento" da
// seção de Serviços e o link da escala convidam a perguntar o valor pra
// Lia. Motivos:
// - Quem pergunta preço é o lead mais quente da página. No chat, a pessoa
//   recebe o valor de partida na hora (não sai com a sensação de que
//   esconderam) e, na mesma resposta, a Lia pede nome e contato pro valor
//   exato do caso dela. O Paulo recebe o e-mail "pediu preço".
// - Número solto na página vira comparação fria com concorrente. Na
//   conversa, o valor chega junto com o que a pessoa ganha.
// - "A partir de" sempre, nunca valor fechado: o preço final depende do
//   tamanho da equipe e do que entra no sistema ou no site.
//
// Serviço com `null` é "sob consulta": a Lia diz só isso, sem explicar o
// motivo (pedido do Paulo).

export const PRECOS = {
  escala: { implantacao: 297, mensalidade: 79 },
  site: { aPartirDe: 979, temMensalidade: true },
  cartao: null, // Cartão Viza Click
  atendimento: null, // Atendimento com IA (o Paulo não deu valor)
  avaliacao: null, // Cartão de Avaliação (personalizado, 3D, com a logo)
  sistema: null, // Automações e outros sistemas além da escala
};

export const reais = (n) => `R$ ${n.toLocaleString("pt-BR")}`;

// Os únicos números de dinheiro que a Lia pode escrever. A rota confere a
// resposta dela contra esta lista (ver conferirPrecos).
export const VALORES_PERMITIDOS = new Set([
  PRECOS.escala.implantacao,
  PRECOS.escala.mensalidade,
  PRECOS.site.aPartirDe,
]);

const ESCALA =
  /escala|folga|turno|plant[ãa]o|5x2|6x1|12x36/i;
const SITE = /\bsites?\b|landing|loja virtual|p[áa]gina/i;
const AVALIACAO = /avalia/i;
const CARTAO = /cart[ãa]o|nfc/i;
const ATENDIMENTO = /atendimento|\bia\b|intelig[êe]ncia|chat|assistente|lia\b/i;
const SISTEMA = /sistema|automa|planilha|cadastro|relat[óo]rio|controle/i;

/**
 * Descobre de qual produto a pessoa está falando, olhando primeiro a última
 * mensagem dela e depois a conversa, da mais nova pra mais antiga.
 *
 * @param {{role: string, content: string}[]} history
 * @returns {'escala'|'site'|'avaliacao'|'cartao'|'atendimento'|'sistema'|null}
 */
export function produtoDaConversa(history) {
  const doUsuario = history
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .reverse();
  for (const texto of doUsuario) {
    // Ordem importa: "cartão de avaliação" antes de "cartão", "sistema de
    // escala" antes de "sistema".
    if (ESCALA.test(texto)) return "escala";
    if (AVALIACAO.test(texto)) return "avaliacao";
    if (CARTAO.test(texto)) return "cartao";
    if (SITE.test(texto)) return "site";
    if (SISTEMA.test(texto)) return "sistema";
    if (ATENDIMENTO.test(texto)) return "atendimento";
  }
  return null;
}

const { implantacao, mensalidade } = PRECOS.escala;
const ESCALA_TXT = `implantação a partir de ${reais(implantacao)} e mensalidade a partir de ${reais(mensalidade)}`;
const SITE_TXT = `a partir de ${reais(PRECOS.site.aPartirDe)}, mais a mensalidade`;

/**
 * Resposta de preço montada no código. Só entra quando a resposta da Lia
 * falha na conferência (número fora da tabela, valor no produto errado ou
 * resposta vazia). Duas variações por produto pra não soar decorado.
 */
export function respostaDePreco(produto) {
  const pedir =
    "Me passa seu nome e um WhatsApp ou e-mail que a gente te manda o valor certinho pro seu caso, ou chama direto no WhatsApp aqui embaixo.";
  const opcoes = {
    escala: [
      `O sistema de escala tem ${ESCALA_TXT}. O valor final depende do tamanho da equipe e do que entra no seu sistema. ${pedir}`,
      `Pro sistema de escala: ${ESCALA_TXT}, de acordo com o tamanho da equipe e das regras do seu negócio. ${pedir}`,
    ],
    site: [
      `Site e landing page saem ${SITE_TXT}. O valor fecha de acordo com o que entra no seu site. ${pedir}`,
      `Os sites começam em ${reais(PRECOS.site.aPartirDe)}, mais a mensalidade, e o valor final depende do que o seu precisa ter. ${pedir}`,
    ],
    sob_consulta: [
      `Esse é sob consulta, a gente monta de acordo com o que você precisa. ${pedir}`,
      `Esse valor é sob consulta, sai de acordo com o seu caso. ${pedir}`,
    ],
    geral: [
      `Depende do serviço: o sistema de escala tem ${ESCALA_TXT}, e sites saem ${SITE_TXT}. Cartões, atendimento com IA e outros sistemas são sob consulta. Qual deles te interessa?`,
    ],
  };
  const chave =
    produto === "escala" || produto === "site"
      ? produto
      : produto
        ? "sob_consulta"
        : "geral";
  const lista = opcoes[chave];
  return lista[Math.floor(Math.random() * lista.length)];
}

/**
 * Confere se a resposta da Lia só usa valores da tabela, cada um no produto
 * certo. O Haiku erra número de vez em quando mesmo com a regra escrita, e
 * preço errado dito pro cliente vira problema do Paulo.
 *
 * @param {string} texto resposta da Lia
 * @param {string|null} [produto] produto da conversa (produtoDaConversa):
 *   se a conversa já é sobre escala, ela não precisa repetir a palavra
 * @returns {boolean} true se está tudo certo (ou se não fala de dinheiro)
 */
export function conferirPrecos(texto, produto = null) {
  if (!texto) return false;
  const achados = [
    ...texto.matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})*|\d+)(?:,\d{2})?/g),
    ...texto.matchAll(/\b(\d{1,3}(?:\.\d{3})*|\d+)(?:,\d{2})?\s*(?:reais|conto)/gi),
  ].map((m) => Number(m[1].replace(/\./g, "")));

  if (achados.some((n) => !VALORES_PERMITIDOS.has(n))) return false;

  // Cada valor tem de vir na frase do produto dele: nada de "o cartão sai
  // a partir de R$ 79".
  const frases = texto.split(/(?<=[.!?])\s+|\n+/);
  for (const frase of frases) {
    const nums = [
      ...frase.matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})*|\d+)/g),
      ...frase.matchAll(/\b(\d{1,3}(?:\.\d{3})*|\d+)\s*(?:reais|conto)/gi),
    ].map((m) => Number(m[1].replace(/\./g, "")));
    if (!nums.length) continue;
    if (CARTAO.test(frase) || AVALIACAO.test(frase)) return false;
    const temEscala = nums.some(
      (n) => n === PRECOS.escala.implantacao || n === PRECOS.escala.mensalidade
    );
    const temSite = nums.includes(PRECOS.site.aPartirDe);
    // Na frase ou no texto todo (a frase do valor pode vir depois da que
    // nomeia o produto).
    if (temEscala && produto !== "escala" && !ESCALA.test(texto)) return false;
    if (temSite && produto !== "site" && !SITE.test(texto)) return false;
  }
  return true;
}

/**
 * Bloco de preços do prompt da Lia. Texto fixo (só depende desta tabela),
 * então não quebra o cache de prompt.
 */
export function tabelaParaLia() {
  return `- Sistema de escala: ${ESCALA_TXT}. O valor final depende do tamanho
  da equipe e do que entra no sistema dela.
- Sites e landing pages: a partir de ${reais(PRECOS.site.aPartirDe)}, mais mensalidade (o valor
  da mensalidade entra na proposta).
- Cartão Viza Click: sob consulta.
- Cartão de Avaliação: sob consulta.
- Atendimento com IA: sob consulta.
- Automações e qualquer outro sistema que não seja o de escala: sob consulta.`;
}
