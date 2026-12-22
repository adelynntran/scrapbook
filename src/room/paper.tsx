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
