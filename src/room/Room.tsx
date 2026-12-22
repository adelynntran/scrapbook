import { Canvas } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Vector3 } from "three";
import type { Mode } from "../App";
import { useKeyboardMove } from "../interaction/useKeyboardMove";
import type { Mover } from "../interaction/useBoard";
import { RoomSwitch } from "../scrapbook/RoomSwitch";
import { useMedia } from "../scrapbook/useMedia";
import { Scene, type Handles } from "./Scene";
import { createWorld, dropMug, grabMug, moveMug, type Doing } from "./world";

type Props = {
  mode: Mode;
  setMode(mode: Mode): void;
  leave(): void;
  onReady(ready: boolean): void;
  failed(): void;
};

/** useKeyboardMove steps in page units. This many of them make one unit on the desk. */
const PAGE_UNITS = 24;

const SAID: Partial<Record<Doing, string>> = {
  looking: "Percy has noticed the mug.",
  resisting: "Percy does not want to let go of the mug.",
  judging: "Percy has put the mug back.",
  waving: "Percy waves.",
};

export default function Room({ mode, setMode, leave, onReady, failed }: Props) {
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const visible = usePageVisible();
  const [dark, setDark] = useState(false);
  const [doing, setDoing] = useState<Doing>("idle");
  const [world] = useState(() => createWorld(Math.random));
  const [ready, setReady] = useState(false);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const handles = useRef<Handles>({ mug: null, lamp: null, journal: null });

  // The keyboard moves the mug through the same three calls as the mouse.
  const mover = useMemo<Mover>(() => {
    const from = new Vector3();
    return {
      toPage: (x, y) => ({ x, y }),
      grab() {
        grabMug(world);
        from.copy(world.mug.at);
      },
      move: (to) => moveMug(world, to.x / PAGE_UNITS, to.y / PAGE_UNITS),
      release() {
        // It may still be on its way to where the last key sent it.
        if (world.mug.heldBy === "visitor") world.mug.at.copy(world.visitor.at);
        dropMug(world);
      },
      cancel() {
        // During a tug of war Percy still has it.
        if (world.mug.heldBy === "visitor") world.mug.at.copy(from);
        dropMug(world);
      },
    };
  }, [world]);
  const { events, message } = useKeyboardMove(mover);
  const mugAt = () => {
    const at = world.visitor.holding ? world.visitor.at : world.mug.at;
    return { x: at.x * PAGE_UNITS, y: at.z * PAGE_UNITS };
  };

  const drawn = useCallback(() => {
    setReady(true);
    onReady(true);
  }, [onReady]);

  useEffect(() => {
    if (ready && mode === "desk") handles.current.journal?.focus({ preventScroll: true });
  }, [ready, mode]);

  // Leaving the room also ends the WebGL context. That is no failure, so stop listening first.
  useEffect(() => {
    canvas?.addEventListener("webglcontextlost", failed);
    return () => canvas?.removeEventListener("webglcontextlost", failed);
  }, [canvas, failed]);

  const open = () => setMode(reducedMotion ? "journal" : "opening");
  const away = mode === "journal";

  useEffect(() => {
    if (!away) return;
    dropMug(world);
  }, [away, world]);

  return (
    <section
      className="room"
      aria-label="The room"
      data-away={away || !ready ? "" : undefined}
      data-doing={doing}
      data-dark={dark ? "" : undefined}
      inert={mode !== "desk"}
    >
      {/* Its own Suspense, or loading the textures would hide the buttons below as well. */}
      <Suspense fallback={null}>
        <Canvas
          shadows="percentage"
          flat
          dpr={[1, 1.75]}
          // Nothing is drawn while nobody can see it.
          frameloop={visible && !away ? "always" : "never"}
          camera={{ fov: 36, near: 0.5, far: 60 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          onCreated={({ gl }) => setCanvas(gl.domElement)}
          aria-hidden="true"
        >
          <Scene
            world={world}
            mode={mode}
            dark={dark}
            reducedMotion={reducedMotion}
            handles={handles.current}
            onDoing={setDoing}
            onReady={drawn}
            onLamp={() => setDark((d) => !d)}
            onJournal={open}
            onOpened={() => setMode("journal")}
          />
        </Canvas>
      </Suspense>

      <RoomSwitch on label="leave the room" note="prototype" onFlip={leave} />
      <p className="room-hint">{dark ? "hold the light still and see what moves" : "try the lamp, open the journal, or move the mug"}</p>

      <button
        type="button"
        className="room-handle"
        ref={(el) => void (handles.current.journal = el)}
        aria-label="Open the journal"
        onClick={open}
      />
      <button
        type="button"
        className="room-handle"
        ref={(el) => void (handles.current.lamp = el)}
        aria-label="Lamp"
        aria-pressed={!dark}
        onClick={() => setDark((d) => !d)}
      />
      <button
        type="button"
        className="room-handle"
        ref={(el) => void (handles.current.mug = el)}
        aria-label="Move the mug"
        aria-describedby="mug-help"
        onClick={() => events.toggle("mug", "the mug", mugAt())}
        onKeyDown={(e) => events.keyDown(e, "mug", "the mug", mugAt())}
        onBlur={() => events.blur("mug", "the mug")}
      />
      <p id="mug-help" hidden>
        Press Enter to pick it up. Arrow keys move it, Enter puts it down, Escape puts it back.
      </p>
      <p className="unseen" role="status">
        {message}
      </p>
      <p className="unseen" role="status">
        {SAID[doing]}
      </p>
    </section>
  );
}

function usePageVisible() {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const changed = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  return visible;
}
