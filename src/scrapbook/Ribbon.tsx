import type { Profile } from "../content/profile";
import { paper } from "./real";

type Props = { profile: Profile; openContact(): void; openProjects(): void };

/** Strips of tape across the top of every page, as in the room. They are never scraps, so they cannot be moved or covered. */
export function Ribbon({ profile, openContact, openProjects }: Props) {
  return (
    <nav className="ribbon" aria-label="Quick links">
      <a href={profile.resumeUrl} target="_blank" rel="noopener" aria-label="Resume (opens in a new tab)" style={paper("torn-label")}>
        Resume
      </a>
      <a href="#projects" onClick={openProjects} style={paper("tape-sea")}>
        Projects
      </a>
      <button type="button" aria-haspopup="dialog" onClick={openContact} style={paper("tape-cream")}>
        Contact
      </button>
    </nav>
  );
}
