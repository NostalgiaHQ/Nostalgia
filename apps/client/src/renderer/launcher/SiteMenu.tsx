// The menu under Nostalgia's name, to the website and the repository, as Nostalgia Server's title bar has it. The main
// process opens each link in the browser (src/main/outside.ts).
import { WEBSITE_LINKS } from "@nostalgia/protocol/website";
import { OutsideIcon } from "./Icons";
import css from "./Launcher.module.scss";

export function SiteMenu({ id }: { id: string }) {
  return (
    <nav className={css.site} id={id} popover="auto" aria-label="Nostalgia on the web">
      {WEBSITE_LINKS.map((link) => (
        <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
          <span>
            {link.label}
            {"note" in link && <small>{link.note}</small>}
          </span>
          <OutsideIcon />
        </a>
      ))}
    </nav>
  );
}
