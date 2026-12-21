import { useEffect, useRef, type ReactNode } from "react";
import { profile } from "../content/profile";
import type { Letter } from "./Ribbon";
import { Text } from "./Todo";

/** A letter that opens over the page, for contact details and for a resume that is not there yet. */
export function LetterDialog({ letter, close }: { letter: Letter | null; close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (letter && !dialog.current?.open) dialog.current?.showModal();
  }, [letter]);

  return (
    <dialog
      ref={dialog}
      className="letter"
      aria-labelledby="letter-title"
      onClose={close}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="letter-paper">
        <h2 id="letter-title">{letter === "resume" ? "Resume" : "Contact"}</h2>
        {letter === "resume" ? (
          <p>
            <Text>{profile.resumePlaceholder}</Text>
          </p>
        ) : (
          <dl>
            <Row name="Email" placeholder={profile.emailPlaceholder}>
              {profile.email && <a href={`mailto:${profile.email}`}>{profile.email}</a>}
            </Row>
            <Row name="GitHub" placeholder="">
              <a href={profile.github}>{short(profile.github)}</a>
            </Row>
            <Row name="LinkedIn" placeholder={profile.linkedinPlaceholder}>
              {profile.linkedin && <a href={profile.linkedin}>{short(profile.linkedin)}</a>}
            </Row>
          </dl>
        )}
        <button type="button" className="letter-close" onClick={() => dialog.current?.close()}>
          Close
        </button>
        <img className="letter-seal" src="/textures/seal.webp" alt="" width={420} height={420} />
      </div>
    </dialog>
  );
}

const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function Row({ name, placeholder, children }: { name: string; placeholder: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children || <Text>{placeholder}</Text>}</dd>
    </div>
  );
}
