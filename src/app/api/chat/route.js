// Endpoint do widget de chat do site. Roda como função serverless da Vercel
// (runtime Node — precisa ficar fora do Edge por causa do fetch simples e
// possível uso futuro de libs Node). A ANTHROPIC_API_KEY só existe aqui, no
// servidor — nunca é enviada ao navegador.

import { after } from 'next/server';

import { getAIReply } from '@/lib/chat/provider';
import { notifyHandoff } from '@/lib/chat/notify';
import { negouServico, fraseDePassagem, jaCitouOPaulo } from '@/lib/chat/negacao';
import { ipDaRequisicao, verificarLimite } from '@/lib/chat/rateLimit';
import { conferirPrecos, produtoDaConversa, respostaDePreco } from '@/lib/precos';

export const runtime = 'nodejs';

// Segunda camada de limite, além do contador em sessionStorage do widget:
// mesmo que alguém contorne o limite client-side, uma conversa individual
// não pode crescer sem controle (custo de API + payload).
const MAX_HISTORY_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 2000;

const PERGUNTA_DE_PRECO =
  /\b(pre[çc]os?|quanto (custa|custam|fica|ficam|sai|saem|cobra|cobram|[ée]|seria|ficaria|t[áa])|qual (o|[ée] o|seria o) valor|valores|parcel\w*|desconto|forma de pagamento|tabela de pre[çc]o|achei caro|muito caro|mais barato|(faz|fecha|sai) por \d)/i;

export async function POST(request) {
  // Trava de custo ANTES de qualquer coisa: nada de gastar chamada de API (nem
  // fazer parse de body grande) por conta de quem está martelando o endpoint.
  const ip = ipDaRequisicao(request);
  const limite = verificarLimite(ip);
  if (!limite.permitido) {
    console.warn(`[chat] limite atingido (${limite.motivo}) para ${ip}`);
    return Response.json(
      { error: 'Muitas mensagens em pouco tempo. Espera um instante e tenta de novo.' },
      { status: 429, headers: { 'retry-after': String(limite.esperarSegundos) } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const { history, jaPassou } = body || {};

  if (!Array.isArray(history) || history.length === 0) {
    return Response.json({ error: 'history é obrigatório' }, { status: 400 });
  }

  if (history.length > MAX_HISTORY_MESSAGES) {
    return Response.json({ error: 'Conversa muito longa' }, { status: 400 });
  }

  const validHistory = history.every(
    (m) =>
      m &&
      (m.role === 'user' || m.role === 'assistant') &&
      typeof m.content === 'string' &&
      m.content.length > 0 &&
      m.content.length <= MAX_MESSAGE_LENGTH
  );

  if (!validHistory) {
    return Response.json({ error: 'history inválido' }, { status: 400 });
  }

  // Pergunta de preço SEMPRE passa pro Paulo (regra dele). A lista evita
  // de propósito "orçamento" (é coisa que a automação faz) e "valor" solto
  // ("agrega valor"), pra não tratar dúvida de produto como venda.
  //
  // Até 21/12/2026 a passagem era forçada pela API (tool_choice) e a Lia
  // não escrevia nada: a rota punha uma frase pronta sem valor. Desde
  // 22/12/2026 ela fala o valor de partida (src/lib/precos.js), então a
  // chamada é normal e a rota garante o resto lá embaixo: confere os
  // números e, se ela não chamou a passagem, registra do mesmo jeito.
  const ultimaDoUsuario = [...history].reverse().find((m) => m.role === 'user')?.content || '';
  const perguntouPreco = PERGUNTA_DE_PRECO.test(ultimaDoUsuario);
  // Se a Lia já falou o nome do Paulo nesta conversa, as frases prontas
  // abaixo saem sem ele (pedido do Paulo em 14/12/2026: o nome pode
  // aparecer, mas não em toda mensagem).
  const semNome = jaCitouOPaulo(history);

  try {
    const resposta = await getAIReply(history);
    const { custo } = resposta;
    let { text, handoff } = resposta;

    // Também confere resposta que fala em dinheiro sem a pergunta ter cara
    // de preço ("tem mensalidade?" e ela solta um valor).
    const falouDinheiro = /R\$|\breais\b/i.test(text || '');
    const produto = produtoDaConversa(history);
    const precoErrado = falouDinheiro && !conferirPrecos(text, produto);

    if ((perguntouPreco || precoErrado) && handoff?.tipo_de_saida !== 'abuso') {
      // Valor errado dito pro cliente vira problema do Paulo: se ela
      // escreveu número fora da tabela, valor no produto errado, ou nada,
      // entra a resposta montada no código com os valores certos.
      if (!conferirPrecos(text, produto)) {
        if (text) console.warn('[chat] Lia errou preço; trocado pela resposta da tabela');
        text = respostaDePreco(produto);
      }
      // Sem a chamada da ferramenta não aparece o botão do WhatsApp nem sai
      // o e-mail. Ela esquece às vezes; a rota registra do mesmo jeito.
      handoff = handoff || {
        tipo_de_saida: 'quer_comprar',
        servico_indicado:
          { escala: 'automacao', sistema: 'automacao', site: 'site', cartao: 'nao_definido',
            avaliacao: 'cartao_avaliacao', atendimento: 'atendimento_ia' }[produto] || 'nao_definido',
        dor_ou_necessidade: ultimaDoUsuario.slice(0, 300),
        resumo_para_atendente: `Perguntou preço${produto ? ` (${produto})` : ''}; a Lia passou o valor de partida.`,
      };
    }

    // A Lia nunca diz que a Viza "não faz" algo fora da lista fechada do
    // que de fato não fazemos (ver negacao.js). Em 12/11/2026 ela disse a
    // visitantes que a Viza não trabalha com sistema de escala, e o Paulo
    // perdeu cliente. Se ela negar, a resposta vira passagem pro Paulo, com
    // a pergunta no e-mail pra ele responder. Pergunta de preço já tem a
    // passagem própria logo abaixo, e abuso não passa pro Paulo.
    const negouSemSaber =
      !perguntouPreco &&
      handoff?.tipo_de_saida !== 'abuso' &&
      negouServico(text, ultimaDoUsuario);

    if (negouSemSaber) {
      console.warn('[chat] Lia ia dizer que a Viza não faz algo; trocado por passagem pro Paulo');
      text = fraseDePassagem({ jaTemContato: Boolean(jaPassou?.temContato), semNome });
      handoff = handoff || {
        tipo_de_saida: 'pediu_humano',
        servico_indicado: 'nao_definido',
        dor_ou_necessidade: ultimaDoUsuario.slice(0, 300),
        resumo_para_atendente:
          'Perguntou se a Viza faz algo que a Lia não sabia. Responda você.',
      };
    }

    // Abuso não vira e-mail. Quem está martelando o chat de propósito
    // adoraria transformar cada tentativa numa notificação na caixa do
    // Paulo: seria trocar gasto de API por spam. Fica no log do servidor,
    // que é onde isso interessa.
    const ehAbuso = handoff?.tipo_de_saida === 'abuso';

    if (ehAbuso) {
      console.warn(`[chat] conversa encerrada por abuso — ip ${ip}`);
    }

    // A Lia não enxerga as próprias chamadas de ferramenta nas mensagens
    // seguintes (o histórico guarda só texto). Visto nos testes de
    // 05/11/2026: ela passava a venda sem escrever nada e, duas mensagens
    // depois, passava de novo, mandando outro e-mail igual. O widget conta
    // se já houve passagem e se já tinha contato; e-mail repetido só sai se
    // agora chegou um contato novo ou uma reunião marcada.
    // Pergunta que a Lia ia negar sempre vira e-mail: é dúvida nova, que
    // só o Paulo responde, mesmo que a conversa já tenha passado antes.
    const repetido =
      !negouSemSaber &&
      Boolean(jaPassou?.passou) &&
      handoff?.tipo_de_saida !== 'reuniao_agendada' &&
      (Boolean(jaPassou?.temContato) || !handoff?.contato?.trim());

    if (handoff && !ehAbuso && !repetido) {
      // Roda DEPOIS da resposta ir pro lead, mas dentro do `after` do
      // Next: numa função serverless, uma promise solta (`notify().catch()`
      // sem await) morre junto com a instância assim que a resposta é
      // devolvida — o envio SMTP leva alguns segundos e nunca terminava,
      // então o e-mail de lead simplesmente não saía, sem erro nenhum
      // aparecer no log. O `after` mantém a função viva até o envio acabar
      // sem fazer o lead esperar por isso.
      after(async () => {
        try {
          await notifyHandoff(handoff);
        } catch (err) {
          console.error('[chat] erro ao notificar handoff:', err);
        }
      });
    }

    // Desde 05/11/2026 só o abuso fecha o chat. Quando a Lia passa a venda
    // pro Paulo, o widget mostra o botão do WhatsApp e a pessoa continua
    // livre pra tirar dúvida (pedido do Paulo: o limite de mensagens por
    // sessão e o rate limit por IP seguram quem quiser gastar à toa).
    const encerrar = ehAbuso;
    const desfecho = ehAbuso ? 'abuso' : null;

    // O widget escolhe o texto do aviso: com contato, "o Paulo vai te
    // chamar"; sem contato, só o convite pro WhatsApp. Vai pro navegador só
    // o fato de ter ou não contato, nunca o contato em si.
    const passouProPaulo = Boolean(handoff) && !ehAbuso;
    const temContato = passouProPaulo && Boolean(handoff.contato?.trim());

    // Passagem sem texto deixa a pessoa sem confirmação e some do histórico
    // (é por isso que a Lia esquecia que já tinha registrado). Pergunta de
    // preço nunca chega aqui sem texto: tem a resposta da tabela acima.
    if (passouProPaulo && !text) {
      if (temContato && !jaPassou?.temContato) {
        text = semNome
          ? 'Anotado! A gente te chama nesse contato.'
          : 'Anotado! O Paulo vai te chamar nesse contato.';
      } else if (jaPassou?.temContato) {
        text = semNome
          ? 'Isso a gente vê no seu caso, e te chama no contato que você deixou. Se quiser adiantar, é só chamar no WhatsApp aqui embaixo.'
          : 'Isso o Paulo vê no seu caso, e ele vai te chamar no contato que você deixou. Se quiser adiantar, é só chamar ele no WhatsApp aqui embaixo.';
      } else {
        // Três jeitos de dizer a mesma coisa, sorteados: a Lia não pode soar
        // como resposta pronta (pedido do Paulo). Desde 22/12/2026 não falam
        // mais "valores quem passa é o Paulo": a Lia passou a dizer o valor
        // de partida, e preço nunca cai aqui.
        const frases = semNome
          ? [
              'Isso a gente monta em cima do seu caso. Me passa seu nome e um WhatsApp ou e-mail que a gente te chama, ou, se preferir, chama direto no WhatsApp aqui embaixo.',
              'Essa parte sai sob medida, de acordo com o que você precisa. Se me passar seu nome e um WhatsApp ou e-mail, a gente te chama. Ou, se quiser adiantar, é só chamar no WhatsApp aqui embaixo.',
              'Isso a gente vê direitinho no seu caso. Me deixa seu nome e um contato (WhatsApp ou e-mail) que a gente te procura, ou chama agora mesmo pelo botão do WhatsApp aqui embaixo.',
            ]
          : [
              'Isso o Paulo vê com você, em cima do seu caso. Me passa seu nome e um WhatsApp ou e-mail que ele te chama, ou se preferir, chama ele direto no WhatsApp aqui embaixo.',
              'Essa parte é com o Paulo: ele vê de acordo com o que você precisa. Se me passar seu nome e um WhatsApp ou e-mail, ele te chama. Ou, se quiser adiantar, é só chamar ele no WhatsApp aqui embaixo.',
              'Quem vê isso com você é o Paulo. Me deixa seu nome e um contato (WhatsApp ou e-mail) que ele te procura, ou chama ele agora mesmo pelo botão do WhatsApp aqui embaixo.',
            ];
        text = frases[Math.floor(Math.random() * frases.length)];
      }
    }

    // O custo por chamada não vai pra resposta — é só log de servidor. Expor
    // isso ao navegador entregaria de graça qual modelo e qual volume a gente
    // usa, além de não servir pra nada do lado do lead.
    if (handoff && custo) {
      console.log(`[chat] handoff concluído — custo desta chamada R$${custo.brl.toFixed(4)}`);
    }

    return Response.json({
      reply: text,
      handoff: passouProPaulo,
      temContato,
      encerrar,
      desfecho,
    });
  } catch (err) {
    console.error('[chat] erro ao chamar a IA:', err);
    return Response.json(
      { error: 'Não consegui responder agora. Tenta de novo em instantes.' },
      { status: 502 }
    );
  }
}
