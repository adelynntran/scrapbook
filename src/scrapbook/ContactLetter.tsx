import { useEffect, useRef } from "react";
import { profile } from "../content/profile";

/** A letter with the contact details that opens over the page. */
export function ContactLetter({ open, close }: { open: boolean; close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  const rows = [
    { name: "Email", href: `mailto:${profile.email}`, text: profile.email },
    { name: "GitHub", href: profile.github, text: short(profile.github) },
    { name: "LinkedIn", href: profile.linkedin, text: short(profile.linkedin) },
  ];
  return (
    <dialog
      ref={dialog}
      className="letter"
      aria-labelledby="letter-title"
      onClose={close}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="letter-paper">
        <h2 id="letter-title">Contact</h2>
        <dl>
          {rows.map((row) => (
            <div key={row.name}>
              <dt>{row.name}</dt>
              <dd>
                <a href={row.href}>{row.text}</a>
              </dd>
            </div>
          ))}
        </dl>
        <button type="button" className="letter-close" onClick={() => dialog.current?.close()}>
          Close
        </button>
        <img className="letter-seal" src="/textures/seal.webp" alt="" width={420} height={420} />
      </div>
    </dialog>
  );
}

const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
