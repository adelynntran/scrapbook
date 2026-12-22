import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry, CircleGeometry, CylinderGeometry, LatheGeometry, Plane, Raycaster, TorusGeometry, Vector2, Vector3,
  type AmbientLight, type Group, type HemisphereLight, type MeshStandardMaterial, type PerspectiveCamera, type PointLight, type SpotLight,
} from "three";
import type { Mode } from "../App";
import { JOURNAL, LAMP } from "./desk";
import { COLOUR, Folds, Paper, useLettering, usePlanks, useTexture } from "./paper";
import { Percy } from "./Percy";
import { dropMug, grabMug, HOLD, moveMug, step, type Beam, type Doing, type World } from "./world";

export type Handles = Record<"mug" | "lamp" | "journal", HTMLButtonElement | null>;

type Props = {
  world: World;
  mode: Mode;
  dark: boolean;
  reducedMotion: boolean;
  handles: Handles;
  onDoing(doing: Doing): void;
  onReady(): void;
  onLamp(): void;
  onJournal(): void;
  onOpened(): void;
};

const EYE = new Vector3(0.3, 7.4, 13.4);
const LOOK = new Vector3(-0.1, 1.75, -0.4);
const BEAM_ANGLE = 0.15;
const OPENING = 1.5;
const BULB = new Vector3(-3.75, 3.75, -1.5);

export function Scene(props: Props) {
  const { world, mode, dark, reducedMotion, handles, onDoing, onReady, onOpened } = props;
  const { camera, gl, size } = useThree();
  /** 0 is sitting at the desk, 1 is reading the open journal. */
  const lean = useRef(mode === "journal" ? 1 : 0);
  const cover = useRef<Group>(null);
  const mug = useRef<Group>(null);
  const torch = useRef<SpotLight>(null);
  const reading = useRef({ eye: new Vector3(), look: new Vector3() });
  const pointer = usePointer();
  const beam = useMemo<Beam>(() => ({ origin: new Vector3(), direction: new Vector3(0, -1, 0), angle: BEAM_ANGLE }), []);
  const lastDoing = useRef<Doing>("idle");
  const ray = useMemo(() => new Raycaster(), []);

  useEffect(onReady, [onReady]);

  // Coming from the ribbon the journal is simply open, without the camera travelling there.
  useEffect(() => {
    if (mode === "journal" || (mode === "opening" && reducedMotion)) lean.current = 1;
    if (mode === "desk" && reducedMotion) lean.current = 0;
  }, [mode, reducedMotion]);

  // Where the camera has to be for the open 3D journal to lie exactly over the HTML one.
  useLayoutEffect(() => {
    const sheet = document.querySelector(".sheet")!.getBoundingClientRect();
    const lens = (camera as PerspectiveCamera).fov * (Math.PI / 360);
    const unitsPerPixel = JOURNAL.depth / sheet.height;
    const height = (size.height * unitsPerPixel) / (2 * Math.tan(lens));
    const x = JOURNAL.x - JOURNAL.width / 2 - (sheet.left + sheet.width / 2 - size.width / 2) * unitsPerPixel;
    const z = JOURNAL.z - (sheet.top + sheet.height / 2 - size.height / 2) * unitsPerPixel;
    reading.current.eye.set(x, height + JOURNAL.height / 2, z + 0.001);
    reading.current.look.set(x, 0, z);
  }, [camera, size]);

  useFrame((_, delta) => {
    // After a pause the first step would be huge.
    const dt = Math.min(delta, 0.05);

    const goal = mode === "opening" ? 1 : mode === "desk" ? 0 : lean.current;
    if (lean.current !== goal) {
      const by = dt / OPENING;
      lean.current = Math.abs(goal - lean.current) <= by ? goal : lean.current + Math.sign(goal - lean.current) * by;
    }
    if (mode === "opening" && lean.current === 1) onOpened();
    const near = ease((lean.current - 0.12) / 0.88);
    camera.position.lerpVectors(EYE, reading.current.eye, near);
    camera.lookAt(new Vector3().lerpVectors(LOOK, reading.current.look, near));
    camera.updateMatrixWorld();
    if (cover.current) cover.current.rotation.z = ease(lean.current / 0.8) * Math.PI;

    ray.setFromCamera(pointer.current, camera);
    beam.origin.copy(camera.position);
    beam.direction.copy(ray.ray.direction);
    if (torch.current) {
      torch.current.shadow.autoUpdate = dark;
      torch.current.position.copy(beam.origin);
      torch.current.target.position.copy(beam.origin).addScaledVector(beam.direction, 12);
      torch.current.target.updateMatrixWorld();
    }

    if (mode === "desk") step(world, dt, { dark, beam, reducedMotion, random: Math.random });
    if (world.percy.doing !== lastDoing.current) onDoing((lastDoing.current = world.percy.doing));
    mug.current?.position.copy(world.mug.at);
    if (mug.current) mug.current.rotation.y = world.mug.spin;

    place(handles.mug, world.mug.at.clone().setY(world.mug.at.y + 0.5), 1.5, 1.5);
    place(handles.lamp, new Vector3(-4.4, 2.3, -1.9), 3, 4.8);
    place(handles.journal, new Vector3(JOURNAL.x, JOURNAL.height, JOURNAL.z), 3.3, 3);
  });

  /** Lays an invisible button over something on the desk. */
  function place(el: HTMLElement | null, at: Vector3, width: number, height: number) {
    if (!el) return;
    const distance = at.distanceTo(camera.position);
    const pixels = size.height / (2 * Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360) * distance);
    const p = at.project(camera);
    const [w, h] = [width * pixels, height * pixels];
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.transform = `translate(${((p.x + 1) / 2) * size.width - w / 2}px, ${((1 - p.y) / 2) * size.height - h / 2}px)`;
  }

  // Dragging goes on wherever the mouse is, so it listens on the window.
  const pickUp = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    grabMug(world);
    const hit = new Vector3();
    const caster = new Raycaster();
    /** The point under the mouse, at the height of the middle of a mug that stands at y. */
    const under = (y: number) => {
      caster.setFromCamera(pointer.current, camera);
      return caster.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -(y + 0.5)), hit);
    };
    const offset = under(world.mug.at.y) ? world.mug.at.clone().sub(hit) : new Vector3();
    const drag = () => {
      if (under(HOLD)) moveMug(world, hit.x + offset.x, hit.z + offset.z);
    };
    const end = () => {
      window.removeEventListener("pointermove", drag);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", end);
      gl.domElement.style.cursor = "";
      dropMug(world);
    };
    gl.domElement.style.cursor = "grabbing";
    window.addEventListener("pointermove", drag);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", end);
  };
  /** Letting go of the mug over the journal must not open it. `delta` is how far the mouse went, in pixels. */
  const clicked = (act: () => void) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta < 6) act();
  };
  const hover = (cursor: string) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (!world.visitor.holding) gl.domElement.style.cursor = cursor;
    },
    onPointerOut: () => {
      if (!world.visitor.holding) gl.domElement.style.cursor = "";
    },
  });

  return (
    <>
      <Lights dark={dark} />
      {/* Always there, because adding a light rebuilds every shader, which froze the picture for a second. */}
      <spotLight ref={torch} color="#fff0cf" intensity={dark ? 3.4 : 0} decay={0} angle={BEAM_ANGLE} penumbra={0.45} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <Desk />
      <Percy world={world} dark={dark} />
      <group onClick={clicked(props.onLamp)} {...hover("pointer")}>
        <Lamp dark={dark} />
      </group>
      <group onClick={clicked(props.onJournal)} {...hover("pointer")}>
        <Journal cover={cover} />
      </group>
      <group ref={mug} onPointerDown={pickUp} onClick={(e) => e.stopPropagation()} {...hover("grab")}>
        <Mug />
      </group>
    </>
  );
}

/** The mouse in the camera's own coordinates. It stays where it was when the mouse leaves. */
function usePointer() {
  const pointer = useRef(new Vector2(-0.1, -0.35));
  useEffect(() => {
    const move = (e: PointerEvent) =>
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerdown", move, true);
    return () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerdown", move, true);
    };
  }, []);
  return pointer;
}

/** The lamp fades within a quarter of a second. It never flickers. */
function Lights({ dark }: { dark: boolean }) {
  const lamp = useRef<SpotLight>(null);
  const sky = useRef<HemisphereLight>(null);
  const fill = useRef<AmbientLight>(null);
  const halo = useRef<PointLight>(null);
  const on = useRef(dark ? 0 : 1);
  useFrame((_, dt) => {
    const by = Math.min(dt, 0.05) / 0.25;
    on.current = dark ? Math.max(on.current - by, 0) : Math.min(on.current + by, 1);
    const l = on.current;
    lamp.current!.intensity = 7.5 * l;
    halo.current!.intensity = 6 * l;
    sky.current!.intensity = 0.05 + 1.3 * l;
    fill.current!.intensity = 0.07 + 0.75 * l;
    fill.current!.color.setRGB(0.45 + 0.55 * l, 0.6 + 0.36 * l, 0.85 + 0.03 * l);
  });
  useEffect(() => {
    lamp.current!.target.position.set(0.9, 0, 0.5);
    lamp.current!.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <ambientLight ref={fill} />
      <hemisphereLight ref={sky} args={["#fff6e6", "#8d8f92"]} />
      {/* the warm patch on the wall behind the lamp */}
      <pointLight ref={halo} position={[-3.6, 4.4, -3.6]} color="#ffab66" decay={1.4} distance={11} />
      <spotLight
        ref={lamp} position={BULB} color="#ffdfae" angle={1.25} penumbra={0.7} decay={0.55} castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-radius={5} shadow-camera-near={0.6} shadow-camera-far={18}
      />
    </>
  );
}

function Desk() {
  const planks = usePlanks();
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 1]} receiveShadow>
        <planeGeometry args={[30, 13]} />
        <meshStandardMaterial map={planks} roughness={1} />
      </mesh>
      <mesh position={[0, 6, -5.5]} receiveShadow>
        <planeGeometry args={[44, 14]} />
        <meshStandardMaterial color={COLOUR.wall} roughness={1} />
      </mesh>
    </>
  );
}

const lampFoot = new CylinderGeometry(LAMP.radius - 0.1, LAMP.radius, 0.22, 14);
const rod = new CylinderGeometry(0.075, 0.075, 1, 6).translate(0, 0.5, 0);
const shade = new CylinderGeometry(0.34, 1.12, 1.15, 14, 1, true);
const bulb = new CylinderGeometry(0.24, 0.3, 0.4, 10);
const knuckle = new CylinderGeometry(0.15, 0.15, 0.26, 8).rotateX(Math.PI / 2);

function Lamp({ dark }: { dark: boolean }) {
  const glow = dark ? 0 : 1;
  const inside = useRef<MeshStandardMaterial>(null);
  return (
    <>
      <group position={[LAMP.x, 0, LAMP.z]}>
        <Paper geometry={lampFoot} colour={COLOUR.black} position-y={0.11} />
        <Paper geometry={rod} colour={COLOUR.black} position-y={0.2} rotation-z={0.12} scale-y={2.9} />
        <Paper geometry={knuckle} colour={COLOUR.brass} position={[-0.35, 3.05, 0]} />
        <Paper geometry={rod} colour={COLOUR.black} position={[-0.35, 3.05, 0]} rotation={[0.3, 0, -0.85]} scale-y={1.85} />
      </group>
      <group position={[-3.95, 4.15, -1.65]} rotation={[-0.2, 0, 0.42]}>
        <mesh geometry={shade}>
          <meshStandardMaterial color={COLOUR.red} roughness={0.9} flatShading emissive={COLOUR.red} emissiveIntensity={0.25 * glow} />
          <Folds geometry={shade} angle={15} />
        </mesh>
        <mesh geometry={shade} scale={[0.985, 1, 0.985]}>
          <meshStandardMaterial ref={inside} side={1} color="#f4e3bf" roughness={1} emissive="#ffd590" emissiveIntensity={0.75 * glow} />
        </mesh>
        <mesh geometry={bulb} position-y={-0.2}>
          <meshStandardMaterial color="#fff7e2" emissive="#ffe9bd" emissiveIntensity={glow} />
        </mesh>
      </group>
    </>
  );
}

const half = JOURNAL.height / 2;
const board = new BoxGeometry(JOURNAL.width + 0.12, 0.05, JOURNAL.depth + 0.14).translate(JOURNAL.width / 2, 0, 0);
const pages = new BoxGeometry(JOURNAL.width, half - 0.05, JOURNAL.depth).translate(JOURNAL.width / 2, 0, 0);
const spineBox = new BoxGeometry(0.1, JOURNAL.height, JOURNAL.depth + 0.14);

/** Two halves hinged at the spine. The upper half turns over, so both open pages lie level. */
function Journal({ cover }: { cover: React.RefObject<Group | null> }) {
  const leather = useTexture("/textures/leather.webp", 2, 2.6);
  const grid = useTexture("/textures/page.webp", 600 / 320, 760 / 320);
  const label = useTexture("/textures/torn-label.webp", 1, 1);
  const seal = useTexture("/textures/seal.webp", 1, 1);
  const name = useLettering("Adelynn Tran", 'italic 104px "Fell"', "#2a2829", 620, 180);
  const black = <meshStandardMaterial map={leather} color="#d8d4d2" roughness={0.75} />;
  const edge = <meshStandardMaterial color="#e9dfca" roughness={1} />;
  const flat = (y: number, up: boolean) => (
    <mesh position={[JOURNAL.width / 2, y, 0]} rotation-x={up ? -Math.PI / 2 : Math.PI / 2} receiveShadow>
      <planeGeometry args={[JOURNAL.width, JOURNAL.depth]} />
      <meshStandardMaterial map={grid} roughness={1} />
    </mesh>
  );
  return (
    <group position={[JOURNAL.x - JOURNAL.width / 2, 0, JOURNAL.z]}>
      <mesh geometry={board} position-y={0.026} castShadow receiveShadow>{black}</mesh>
      <mesh geometry={pages} position-y={half / 2 + 0.025} castShadow receiveShadow>{edge}</mesh>
      {flat(half + 0.002, true)}
      <group position-y={half} ref={cover}>
        <mesh geometry={pages} position-y={half / 2 - 0.02} castShadow receiveShadow>{edge}</mesh>
        {flat(0.004, false)}
        <mesh geometry={board} position-y={half - 0.026} castShadow receiveShadow>{black}</mesh>
        <mesh position={[1.45, half + 0.003, -0.75]} rotation={[-Math.PI / 2, 0, 0.04]} receiveShadow>
          <planeGeometry args={[2.05, 0.62]} />
          <meshStandardMaterial map={label} transparent roughness={1} />
        </mesh>
        <mesh position={[1.45, half + 0.006, -0.75]} rotation={[-Math.PI / 2, 0, 0.04]}>
          <planeGeometry args={[1.8, 0.52]} />
          <meshStandardMaterial map={name} transparent roughness={1} />
        </mesh>
        <mesh position={[2.3, half + 0.02, 1.15]} rotation={[-Math.PI / 2, 0, -0.2]} receiveShadow>
          <planeGeometry args={[0.72, 0.72]} />
          <meshStandardMaterial map={seal} transparent roughness={0.6} />
        </mesh>
      </group>
      <mesh geometry={spineBox} position={[-0.03, half, 0]} castShadow>{black}</mesh>
      <mesh position={[1.9, half, JOURNAL.depth / 2 + 0.28]} rotation-x={-1.25} castShadow>
        <planeGeometry args={[0.2, 0.75]} />
        <meshStandardMaterial color={COLOUR.red} side={2} roughness={1} />
      </mesh>
    </group>
  );
}

const cup = new LatheGeometry(
  [[0, 0], [0.38, 0], [0.42, 0.04], [0.45, 1], [0.41, 1], [0.38, 0.12], [0, 0.12]].map(([x, y]) => new Vector2(x, y)), 14,
);
const ear = new TorusGeometry(0.24, 0.06, 6, 12, Math.PI * 1.1);
const coffee = new CircleGeometry(0.4, 14).rotateX(-Math.PI / 2);
const ring = new CylinderGeometry(0.447, 0.436, 0.2, 14, 1, true);

function Mug() {
  return (
    <>
      <Paper geometry={cup} colour={COLOUR.sea} />
      <Paper geometry={ring} colour={COLOUR.bright} position-y={0.42} folds={false} scale={[1.01, 1, 1.01]} />
      <mesh geometry={ear} position={[0.42, 0.52, 0]} rotation-z={-Math.PI * 0.55} castShadow>
        <meshStandardMaterial color={COLOUR.sea} roughness={0.95} flatShading />
      </mesh>
      <mesh geometry={coffee} position-y={0.84} receiveShadow>
        <meshStandardMaterial color={COLOUR.coffee} roughness={0.35} />
      </mesh>
    </>
  );
}

const ease = (u: number) => {
  const t = Math.min(Math.max(u, 0), 1);
  return t * t * (3 - 2 * t);
};
