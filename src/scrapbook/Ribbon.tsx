import type { Profile } from "../content/profile";

type Props = { profile: Profile; openContact(): void };

/** The bookmark across the top of every page. It is never a scrap, so it cannot be moved or covered. */
export function Ribbon({ profile, openContact }: Props) {
  return (
    <nav className="ribbon" aria-label="Quick links">
      <a href={profile.resumeUrl}>Resume</a>
      <a href="#projects">Projects</a>
      <button type="button" aria-haspopup="dialog" onClick={openContact}>
        Contact
        <img src="/textures/seal.webp" alt="" width={420} height={420} />
      </button>
    </nav>
  );
}
