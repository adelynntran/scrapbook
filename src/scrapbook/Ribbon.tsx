import type { Profile } from "../content/profile";

export type Letter = "resume" | "contact";

type Props = { profile: Profile; open(letter: Letter): void };

/** The bookmark across the top of every page. It is never a scrap, so it cannot be moved or covered. */
export function Ribbon({ profile, open }: Props) {
  return (
    <nav className="ribbon" aria-label="Quick links">
      <ResumeLink profile={profile} open={open} />
      <a href="#projects">Projects</a>
      <button type="button" aria-haspopup="dialog" onClick={() => open("contact")}>
        Contact
        <img src="/textures/seal.webp" alt="" width={420} height={420} />
      </button>
    </nav>
  );
}

/** A plain link once there is a resume to link to. Until then it opens the placeholder. */
export function ResumeLink({ profile, open }: Props) {
  if (profile.resumeUrl) return <a href={profile.resumeUrl}>Resume</a>;
  return (
    <button type="button" aria-haspopup="dialog" onClick={() => open("resume")}>
      Resume
    </button>
  );
}
