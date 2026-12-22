import BotaoChat from "./BotaoChat";

/**
 * A prova de que o serviço existe: a própria Lia atendendo neste site.
 *
 * Era um bloco no fim de Serviços até 09/09/2026, quando virou seção
 * própria e subiu pra logo depois do Manifesto. O motivo: a promessa de
 * "roda sozinho" pede demonstração imediata, não uma lista de funções
 * antes. Quem acabou de ler que o processo roda sozinho consegue testar
 * isso na linha seguinte, em vez de rolar a página inteira até achar.
 *
 * O título era "A Lia é um funcionário digital da Viza" até 05/11/2026; o
 * Paulo trocou por "assistente" porque "funcionário digital" não soa bem.
 */
export default function Lia() {
  return (
    // Respiro de cima menor que o das outras seções desde 17/12/2026 (e o
    // de baixo de Serviços também): somados, os dois davam quase meia tela
    // de carvão vazio no celular, que lia como fim de página.
    <section
      id="lia"
      className="border-t border-border px-6 pt-20 pb-28 md:px-10 md:pt-28 md:pb-40"
    >
      <div className="mx-auto max-w-[110rem]">
        <p
          className="type-label text-accent"
          data-animate-variant="slide"
          data-animate-on-scroll="true"
        >
          Rodando agora
        </p>

        <h2
          className="type-lg mt-8 max-w-[20ch]"
          data-animate-variant="slide"
          data-animate-on-scroll="true"
        >
          A Lia é a assistente da Viza Click
        </h2>

        <div className="mt-12 flex flex-col gap-10 md:mt-16 md:flex-row md:items-end md:justify-between">
          <p
            className="type-body max-w-xl text-fg-muted"
            data-animate-variant="slide"
            data-animate-on-scroll="true"
          >
            Ela atende quem chega neste site, tira as dúvidas e me passa a
            conversa quando a pessoa quer fechar. É o mesmo tipo de atendimento que
            entra na sua empresa. Fala com ela e vê funcionando antes de
            decidir qualquer coisa.
          </p>

          <BotaoChat variante="contorno" className="shrink-0">
            Falar com a Lia
          </BotaoChat>
        </div>
      </div>
    </section>
  );
}
