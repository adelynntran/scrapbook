import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { profile } from "./content/profile";
import { ContactLetter } from "./scrapbook/ContactLetter";
import { Notebook, WIDE } from "./scrapbook/Notebook";
import { Ribbon } from "./scrapbook/Ribbon";
import { RoomSwitch } from "./scrapbook/RoomSwitch";
import { paper } from "./scrapbook/real";
import { useMedia } from "./scrapbook/useMedia";

/** Everything 3D is behind this import, so it is only downloaded when the room is switched on. */
const Room = lazy(() => import("./room/Room"));

/** The room is for large screens with a mouse or trackpad. */
const ROOM = `${WIDE} and (hover: hover) and (pointer: fine)`;

/** The room is a page of its own now, see demo/. The older one, made of paper, is still at /?paper-room. */
const OLD_ROOM = new URLSearchParams(location.search).has("paper-room");

/** normal: no room. desk: in the room. opening: leaning in. journal: reading, with the desk one step back. */
export type Mode = "normal" | "desk" | "opening" | "journal";

const NO_3D = "no 3D here, your browser can't draw it";
const FAILED = "the room didn't load, but the journal is all here";

export function App() {
  const roomy = useMedia(ROOM);
  const [mode, setMode] = useState<Mode>("normal");
  const [note, setNote] = useState("prototype");
  const [ready, setReady] = useState(false);
  const [contact, setContact] = useState(false);
  const leaving = useRef(false);

  const leave = useCallback((why = "prototype") => {
    setNote(why);
    setReady(false);
    setMode("normal");
    leaving.current = true;
  }, []);

  // A window that got too small, or lost its mouse, goes back to the normal site.
  useEffect(() => {
    if (!roomy && mode !== "normal") leave();
  }, [roomy, mode, leave]);

  // Behind the room the notebook must not scroll. It also has to lie where the 3D journal lands.
  useEffect(() => {
    const away = mode === "desk" || mode === "opening";
    document.documentElement.classList.toggle("in-room", away);
    if (away) window.scrollTo(0, 0);
    if (mode === "journal") document.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    if (mode === "normal" && leaving.current) {
      leaving.current = false;
      document.querySelector<HTMLElement>(".room-switch button")?.focus({ preventScroll: true });
    }
  }, [mode]);

  const enter = () => {
    if (!canDraw3D()) return setNote(NO_3D);
    setNote("finding the light...");
    setMode("desk");
  };

  const fail = useCallback(() => leave(FAILED), [leave]);
  const reading = mode === "normal" || mode === "journal" || !ready;
  return (
    <>
      <Ribbon
        profile={profile}
        openContact={() => setContact(true)}
        openProjects={() => mode !== "normal" && setMode("journal")}
      />
      <Notebook
        active={reading}
        corner={
          roomy &&
          (mode === "journal" ? (
            <RoomSwitch on note="the desk is still there" label="back to the desk" onFlip={() => setMode("desk")} leave={leave} />
          ) : OLD_ROOM ? (
            <RoomSwitch note={note} label="the room" onFlip={enter} />
          ) : (
            <nav aria-label="Another way in">
              <a className="room-link" href="/demo/" style={paper("torn-black-label")}>
                the room
              </a>
            </nav>
          ))
        }
      />
      {mode !== "normal" && (
        <CatchRoom failed={fail}>
          <Suspense fallback={null}>
            <Room mode={mode} setMode={setMode} leave={leave} onReady={setReady} failed={fail} />
          </Suspense>
        </CatchRoom>
      )}
      <ContactLetter open={contact} close={() => setContact(false)} />
    </>
  );
}

function canDraw3D() {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
}

/** Whatever goes wrong in the room, the normal site stays. */
class CatchRoom extends Component<{ failed(): void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    this.props.failed();
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}
