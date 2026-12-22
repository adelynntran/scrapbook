import { useLoader, type ThreeElements } from "@react-three/fiber";
import { useMemo } from "react";
import {
  CanvasTexture, EdgesGeometry, LineBasicMaterial, MirroredRepeatWrapping, SRGBColorSpace, TextureLoader, type BufferGeometry,
} from "three";

/** Colours match src/styles/tokens.css. */
export const COLOUR = {
  cream: "#f1eada", bright: "#fbf8f0", kraft: "#c9ab7f", sea: "#92a3a8", black: "#262527", red: "#8a2226",
  brass: "#cea254", coffee: "#3a2318", wall: "#6f8087",
};

const pencil = new LineBasicMaterial({ color: "#2a2829", transparent: true, opacity: 0.32 });

/** The folds and cut edges of a paper shape, as thin pencil lines. */
export function Folds({ geometry, angle = 25 }: { geometry: BufferGeometry; angle?: number }) {
  const edges = useMemo(() => new EdgesGeometry(geometry, angle), [geometry, angle]);
  return <lineSegments geometry={edges} material={pencil} />;
}

/** A shape folded from paper. */
export function Paper({ geometry, colour = COLOUR.cream, grid, folds = true, children, ...rest }: {
  geometry: BufferGeometry;
  colour?: string;
  grid?: boolean;
  folds?: boolean;
} & Omit<ThreeElements["mesh"], "geometry">) {
  const map = useTexture("/textures/page.webp", 1, 1);
  return (
    <mesh geometry={geometry} castShadow receiveShadow {...rest}>
      <meshStandardMaterial color={colour} map={grid ? map : null} roughness={0.95} flatShading />
      {folds && <Folds geometry={geometry} />}
      {children}
    </mesh>
  );
}

/** A picture from the notebook, repeated across a surface. */
export function useTexture(url: string, repeatX: number, repeatY: number) {
  const loaded = useLoader(TextureLoader, url);
  return useMemo(() => {
    const texture = loaded.clone();
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = 8;
    return texture;
  }, [loaded, repeatX, repeatY]);
}

/** A desk top made of strips of brown paper, with the grain drawn on in pencil. Always the same one. */
export function usePlanks() {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [2048, 1024];
    const c = canvas.getContext("2d")!;
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const strips = 7;
    const high = canvas.height / strips;
    for (let i = 0; i < strips; i++) {
      const top = i * high;
      const tone = 104 + random() * 14;
      c.fillStyle = `rgb(${tone * 1.32} ${tone} ${tone * 0.72})`;
      c.fillRect(0, top, canvas.width, high);
      c.save();
      c.beginPath();
      c.rect(0, top, canvas.width, high);
      c.clip();
      for (let line = 0; line < 13; line++) {
        const y = top + random() * high;
        const bend = (random() - 0.5) * 26;
        c.strokeStyle = `rgb(44 32 24 / ${0.07 + random() * 0.13})`;
        c.lineWidth = 1 + random() * 1.6;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(canvas.width * 0.3, y + bend, canvas.width * 0.65, y - bend, canvas.width, y + bend * 0.4);
        c.stroke();
      }
      c.restore();
      // the cut edge: a lit side and a shaded side
      c.fillStyle = "rgb(35 24 18 / 0.55)";
      c.fillRect(0, top + high - 3, canvas.width, 3);
      c.fillStyle = "rgb(255 240 214 / 0.16)";
      c.fillRect(0, top, canvas.width, 2.5);
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 16;
    return texture;
  }, []);
}

/** Lettering in one of the notebook's fonts, which the page has already loaded. */
export function useLettering(text: string, font: string, colour: string, width: number, height: number) {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext("2d")!;
    c.font = font;
    c.fillStyle = colour;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, width / 2, height / 2);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, [text, font, colour, width, height]);
}
