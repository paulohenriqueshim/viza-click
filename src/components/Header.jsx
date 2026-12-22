import Logo from "./Logo";
import BotaoWhatsApp from "./BotaoWhatsApp";
import MenuCelular from "./MenuCelular";

// Na ordem em que as seções aparecem na página, pra quem usa o menu não
// pular pra frente e pra trás. "Contato" e o rótulo "Sistema de escala"
// (era "Como funciona") entraram em 17/12/2026.
const NAV = [
  { label: "Sistema de escala", href: "#como-funciona" },
  { label: "Serviços", href: "#servicos" },
  { label: "A Lia", href: "#lia" },
  { label: "Clientes", href: "#clientes" },
  { label: "Contato", href: "#contato" },
];

/**
 * Header com o WhatsApp sempre à mão (24/11/2026).
 *
 * Histórico: o CTA "Falar agora" saiu daqui em 27/08/2026 porque competia
 * com o botão flutuante da Lia. Esse botão flutuante saiu em 09/09/2026, e
 * desde os Reels da escala chega muita gente do Instagram querendo falar
 * com o Paulo na hora. O header é fixo, então é o único lugar que fica
 * visível a página inteira.
 *
 * Menu no celular desde 17/12/2026 (MenuCelular.jsx): abaixo de 1024px o
 * menu sumia e só restavam o logo e o WhatsApp. Agora o menu completo
 * aparece a partir de 1280px (abaixo disso os cinco itens embolavam com o
 * nome) e o botão de menu cobre o resto. O botão do menu fica depois
 * do WhatsApp, sem cobrir ele. Abaixo de 360px o nome ao lado do logo sai
 * pra caber tudo numa linha; o símbolo continua.
 *
 * O fundo carvão sólido entrou junto: sem ele, o menu e o logo ficavam por
 * cima do texto das seções ao rolar. Com 95% ainda vazava um fantasma dos
 * títulos brancos gigantes, por isso é 100%. Sem blur de propósito, que
 * custa caro em PC fraco (faxina de performance de 15/09/2026). No topo da
 * página o fundo é da mesma cor da página, então não aparece.
 *
 * A altura do header (4.5rem no celular, 5rem a partir de md) é o
 * scroll-margin-top das seções em globals.css: mudou aqui, muda lá.
 */
export default function Header() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 flex h-[4.5rem] items-center justify-between gap-3 bg-bg px-6 md:h-20 md:px-10">
      <a
        href="#"
        aria-label="Viza Click, voltar ao topo"
        className="flex shrink-0 items-center gap-2.5 text-accent transition-opacity hover:opacity-70"
      >
        <Logo size={24} />
        <span className="type-label text-fg max-[359px]:hidden">Viza Click</span>
      </a>

      <div className="flex items-center gap-2 xl:gap-10">
        <nav aria-label="Seções do site" className="hidden items-center gap-10 xl:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="type-label whitespace-nowrap text-fg-muted transition-colors hover:text-accent"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <BotaoWhatsApp tamanho="compacto" seta={false} className="max-sm:px-3.5">
          <span className="sm:hidden">WhatsApp</span>
          <span className="hidden sm:inline">Falar no WhatsApp</span>
        </BotaoWhatsApp>

        <MenuCelular itens={NAV} />
      </div>
    </header>
  );
}
