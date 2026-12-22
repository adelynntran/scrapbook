import { useId } from "react";

type Props = { on?: boolean; label: string; note: string; onFlip(): void; leave?(): void };

/** The light switch above the notebook. It stands in the same place inside the room. */
export function RoomSwitch({ on = false, label, note, onFlip, leave }: Props) {
  const noteId = useId();
  return (
    <div className="room-switch">
      <button type="button" aria-describedby={leave ? undefined : noteId} data-on={on ? "" : undefined} onClick={() => onFlip()}>
        <SwitchPlate />
        <span>{label}</span>
      </button>
      {leave ? (
        <button type="button" className="room-leave" onClick={() => leave()}>
          leave the room
        </button>
      ) : (
        <p id={noteId} role="status">
          {note}
        </p>
      )}
    </div>
  );
}

function SwitchPlate() {
  return (
    <svg viewBox="0 0 36 50" aria-hidden="true">
      <rect x="1" y="1" width="34" height="48" rx="4" fill="var(--cream-bright)" stroke="var(--page-edge)" />
      <g fill="var(--tab-1)" stroke="var(--ink-soft)" strokeWidth="0.8">
        <circle cx="18" cy="7.5" r="2" />
        <circle cx="18" cy="42.5" r="2" />
        <path d="M16.8 6.6 L19.2 8.4 M16.8 43.4 L19.2 41.6" />
      </g>
      <rect x="12.5" y="15" width="11" height="20" rx="2" fill="var(--ink)" />
      <g className="lever">
        <path d="M13.8 25 L15 11 Q18 8.5 21 11 L22.2 25 Z" fill="var(--cream)" stroke="var(--ink-soft)" strokeWidth="0.8" />
      </g>
    </svg>
  );
}
