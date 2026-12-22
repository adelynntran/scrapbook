import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import { BoxGeometry, CylinderGeometry, SphereGeometry, type Group, type MeshStandardMaterial } from "three";
import { BASE, FORE, JOINTS, TOOL, UPPER } from "./arm";
import { COLOUR, Paper, useLettering } from "./paper";
import type { World } from "./world";

// Few sides, so that the tubes look folded rather than turned.
const foot = new CylinderGeometry(0.8, 0.95, 0.3, 10);
const column = new CylinderGeometry(0.5, 0.62, 0.55, 10);
const hub = new CylinderGeometry(0.42, 0.42, 0.95, 12).rotateZ(Math.PI / 2);
const elbowHub = new CylinderGeometry(0.34, 0.34, 0.8, 12).rotateZ(Math.PI / 2);
const wristHub = new CylinderGeometry(0.25, 0.25, 0.58, 10).rotateZ(Math.PI / 2);
const upper = new CylinderGeometry(0.25, 0.31, UPPER, 8).translate(0, UPPER / 2, 0);
const fore = new CylinderGeometry(0.2, 0.25, FORE, 8).translate(0, FORE / 2, 0);
const band = new CylinderGeometry(0.295, 0.3, 0.26, 8);
const thinBand = new CylinderGeometry(0.235, 0.24, 0.2, 8);
const pin = new SphereGeometry(0.1, 10, 6).scale(0.5, 1, 1);
const link = new CylinderGeometry(0.17, 0.19, 0.42, 8).translate(0, 0.21, 0);
const palm = new CylinderGeometry(0.4, 0.24, 0.42, 8);
const knuckles = new BoxGeometry(1.62, 0.16, 0.3);
const jaw = new BoxGeometry(0.09, 0.95, 0.24).translate(0, 0.475, 0);
const pad = new BoxGeometry(0.05, 0.3, 0.26);
const white = new SphereGeometry(0.29, 20, 14);
const pupil = new SphereGeometry(0.15, 14, 10);
const plate = new BoxGeometry(0.02, 1.15, 0.36);

const OPEN = 0.7;
const CLOSED = 0.47;
const [BODY, BRIGHT, DARK] = [COLOUR.cream, COLOUR.bright, COLOUR.black];

/** Draws the arm at the joint angles in the world. The joints come from the same table as the maths. */
export function Percy({ world, dark }: { world: World; dark: boolean }) {
  const joints = useRef<(Group | null)[]>([]);
  const jaws = useRef<(Group | null)[]>([]);
  const eye = useRef<MeshStandardMaterial>(null);
  const ball = useRef<Group>(null);
  const label = useLettering("PERCY", '86px "Special Elite"', "#2a2829", 360, 112);

  useFrame(() => {
    world.percy.q.forEach((q, i) => {
      const { axis } = JOINTS[i];
      joints.current[i]?.rotation.set(axis.x * q, axis.y * q, axis.z * q);
    });
    const gap = OPEN + (CLOSED - OPEN) * world.percy.grip;
    jaws.current[0]?.position.setX(gap);
    jaws.current[1]?.position.setX(-gap);
    ball.current?.lookAt(world.percy.gaze);
    if (eye.current) eye.current.emissiveIntensity = dark ? 0.32 : 0;
  });

  const joint = (i: number, children: ReactNode) => (
    <group position={JOINTS[i].offset} ref={(el) => void (joints.current[i] = el)}>
      {children}
    </group>
  );
  const pins = (x: number) =>
    [x, -x].map((side) => <Paper key={side} geometry={pin} colour={COLOUR.brass} folds={false} position-x={side} />);

  return (
    <group position={BASE}>
      <Paper geometry={foot} colour={COLOUR.kraft} position-y={0.15} />
      {joint(0, <>
        <Paper geometry={column} colour={DARK} position-y={0.1} />
        {joint(1, <>
          <Paper geometry={hub} colour={BODY} />
          {pins(0.49)}
          <Paper geometry={upper} colour={BRIGHT} />
          <Paper geometry={band} colour={COLOUR.red} position-y={1.15} />
          <mesh geometry={plate} position={[0, 2.3, 0.27]} rotation-y={-Math.PI / 2} castShadow>
            <meshStandardMaterial color={BRIGHT} roughness={1} />
          </mesh>
          <mesh position={[0, 2.3, 0.292]} rotation-z={Math.PI / 2}>
            <planeGeometry args={[1.1, 0.34]} />
            <meshStandardMaterial map={label} transparent roughness={1} polygonOffset polygonOffsetFactor={-1} />
          </mesh>
          {joint(2, <>
            <Paper geometry={elbowHub} colour={DARK} />
            {pins(0.41)}
            <Paper geometry={fore} grid colour="#fffdf6" />
            <Paper geometry={thinBand} colour={COLOUR.red} position-y={2.7} />
            {joint(3, <>
              <Paper geometry={wristHub} colour={BODY} />
              {pins(0.3)}
              <Paper geometry={link} colour={DARK} />
              {joint(4, joint(5, <>
                <Paper geometry={palm} colour={COLOUR.sea} position-y={-0.12} />
                <Paper geometry={knuckles} colour={COLOUR.sea} position-y={0.08} />
                {/* one eye on the side that faces the visitor, see `gaze` in world.ts */}
                <group position={[0, -0.08, -0.32]} ref={ball}>
                  <mesh geometry={white} castShadow>
                    <meshStandardMaterial ref={eye} color="#fffef9" roughness={0.35} emissive="#ffe9bd" emissiveIntensity={0} />
                  </mesh>
                  <mesh geometry={pupil} position={[0, 0, 0.18]}>
                    <meshStandardMaterial color="#121113" roughness={0.2} />
                  </mesh>
                </group>
                {[1, -1].map((side, i) => (
                  <group key={side} position-y={TOOL - 0.93} ref={(el) => void (jaws.current[i] = el)}>
                    <Paper geometry={jaw} colour={BODY} position-x={side * 0.05} />
                    <Paper geometry={pad} colour={COLOUR.red} position={[side * -0.015, 0.78, 0]} folds={false} />
                  </group>
                ))}
              </>))}
            </>)}
          </>)}
        </>)}
      </>)}
    </group>
  );
}
