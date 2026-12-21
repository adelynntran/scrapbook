import { useEffect, useState } from "react";

/** A light switch for a room that is not ready. It flips on, nothing happens, and it falls back. */
export function RoomSwitch() {
  const [on, setOn] = useState(false);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setOn(false), 700);
    return () => clearTimeout(timer);
  }, [on]);

  return (
    <div className="room-switch">
      <button
        type="button"
        aria-describedby="room-note"
        data-on={on ? "" : undefined}
        onClick={() => {
          setOn(true);
          setTried(true);
        }}
      >
        <SwitchPlate />
        <span>the room</span>
      </button>
      <p id="room-note" role="status">
        {tried ? "no power yet, still under construction" : "under construction"}
      </p>
    </div>
  );
}

export function SwitchPlate() {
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
        <path d="M13.8 25 L15 11 Q18 8.5 21 11 L22.2 25 Z" fill="var(--print)" stroke="var(--ink-soft)" strokeWidth="0.8" />
      </g>
    </svg>
  );
}
