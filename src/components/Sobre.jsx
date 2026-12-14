/**
 * Como a Viza Click nasceu e pra que ela existe (14/12/2026).
 *
 * Entrou no lugar da seção do fundador (Fundador.jsx, com a foto e "Sou o
 * Paulo, fundador da Viza Click"), a pedido do Paulo: o nome dele já
 * aparece no site inteiro (WhatsApp, chat da Lia), então aqui a história é
 * contada pela marca, sem nome e sem foto. O texto de origem é o mesmo da
 * apresentação antiga, reescrito na voz da Viza Click. A seção antiga está
 * no histórico do Git se um dia voltar.
 */
const BLOCOS = [
  {
    rotulo: "Como nasceu",
    texto:
      "A Viza Click nasceu de uma cena que se repetia: negócio bom perdendo cliente por não aparecer direito no digital, e o dono perdendo horas com tarefa que podia rodar sozinha.",
  },
  {
    rotulo: "Pra que existe",
    texto:
      "Pra levar ao pequeno negócio e ao profissional liberal o que antes só empresa grande tinha: site, atendimento e sistemas funcionando sozinhos, feitos do jeito de cada negócio. Você cuida do seu trabalho e a parte digital roda.",
  },
];

export default function Sobre() {
  return (
    <section id="sobre" className="px-6 py-28 md:px-10 md:py-40">
      <div className="mx-auto max-w-[110rem]">
        <p
          className="type-label text-fg-muted"
          data-animate-variant="slide"
          data-animate-on-scroll="true"
        >
          Sobre a Viza Click
        </p>

        <h2
          className="type-xl mt-8 max-w-[13ch]"
          data-animate-variant="slide"
          data-animate-on-scroll="true"
        >
          Por que a Viza Click existe
        </h2>

        <div className="mt-14 grid gap-10 md:mt-20 md:grid-cols-2 md:gap-16 lg:gap-28">
          {BLOCOS.map((bloco) => (
            <div key={bloco.rotulo} className="border-t border-border pt-6 md:pt-8">
              <p className="type-label text-accent">{bloco.rotulo}</p>
              <p
                className="type-body mt-4 max-w-xl text-fg-muted"
                data-animate-variant="slide"
                data-animate-on-scroll="true"
              >
                {bloco.texto}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
