"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Float, Sparkles as DreiSparkles, useTexture } from "@react-three/drei";
import * as THREE from "three";

type SceneProps = { reduceMotion?: boolean };

function CameraRig({ reduceMotion }: SceneProps) {
  const { camera } = useThree();
  const mouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    // Window tracking — canvas is under pointer-events-none so hero CTAs stay clickable
    const onMove = (e: PointerEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useFrame((_, delta) => {
    if (reduceMotion) {
      camera.position.set(0.15, 1.55, 4.2);
      camera.lookAt(0.55, 1.65, -1.8);
      return;
    }
    const k = 1 - Math.exp(-delta * 3.2);
    const px = mouse.current.x;
    const py = mouse.current.y;
    const tx = 0.12 + px * 0.55;
    const ty = 1.55 + py * 0.22;
    camera.position.x += (tx - camera.position.x) * k;
    camera.position.y += (ty - camera.position.y) * k;
    camera.position.z += (4.2 - camera.position.z) * k;
    camera.lookAt(0.65 + px * 0.15, 1.7, -1.8);
  });

  return null;
}

function PetalField({ reduceMotion }: SceneProps) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const count = reduceMotion ? 280 : 1400;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const data = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 16,
        y: Math.random() * 11,
        z: (Math.random() - 0.5) * 11,
        s: 0.07 + Math.random() * 0.14,
        speed: 0.4 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
        spin: 0.5 + Math.random() * 1.4,
      })),
    [count]
  );

  useFrame((state, delta) => {
    if (!mesh.current) return;
    const t = state.clock.elapsedTime;
    const speedScale = reduceMotion ? 0.28 : 1;
    for (let i = 0; i < count; i++) {
      const p = data[i];
      p.y -= p.speed * delta * 0.65 * speedScale;
      p.x += Math.sin(t * 0.9 + p.phase) * delta * 0.55 * speedScale;
      p.z += Math.cos(t * 0.55 + p.phase) * delta * 0.18 * speedScale;
      if (p.y < -1.1) {
        p.y = 10.5;
        p.x = (Math.random() - 0.5) * 16;
        p.z = (Math.random() - 0.5) * 11;
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(t * p.spin + p.phase, t * 0.45, p.phase * 1.3);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined as unknown as THREE.BufferGeometry, undefined as unknown as THREE.Material, count]}
    >
      <circleGeometry args={[1, 10]} />
      <meshStandardMaterial
        color="#ffc2dc"
        emissive="#ff7eae"
        emissiveIntensity={1.35}
        transparent
        opacity={0.98}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

function Fireflies({ reduceMotion }: SceneProps) {
  const group = useRef<THREE.Group>(null);
  const count = reduceMotion ? 18 : 48;
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        r: 1.2 + Math.random() * 4.5,
        y: 0.6 + Math.random() * 3.8,
        speed: 0.35 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
      })),
    [count]
  );

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    const scale = reduceMotion ? 0.25 : 1;
    group.current.children.forEach((child, i) => {
      const s = seeds[i];
      child.position.set(
        Math.cos(t * s.speed * scale + s.phase) * s.r,
        s.y + Math.sin(t * 1.4 * scale + s.phase) * 0.35,
        Math.sin(t * s.speed * 0.85 * scale + s.phase) * s.r - 1.2
      );
      const pulse = 0.55 + Math.sin(t * 3 + s.phase) * 0.45;
      child.scale.setScalar(0.04 + pulse * 0.05);
    });
  });

  return (
    <group ref={group}>
      {seeds.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color={i % 2 ? "#ffe6f5" : "#e8d0ff"} />
        </mesh>
      ))}
    </group>
  );
}

function SakuraCanopy({
  position,
  scale = 1,
  hue = 0,
}: {
  position: [number, number, number];
  scale?: number;
  hue?: number;
}) {
  const clusters = [
    [0, 3.1, 0, 1.4],
    [-0.95, 2.65, 0.55, 1.1],
    [1.0, 2.7, -0.5, 1.15],
    [0.2, 3.65, 0.6, 1.0],
    [-0.6, 3.4, -0.6, 1.05],
    [0.7, 2.4, 0.75, 0.85],
    [-0.25, 2.3, -0.8, 0.8],
    [0.4, 4.0, -0.2, 0.75],
    [-1.15, 3.0, -0.15, 0.7],
    [1.2, 3.15, 0.2, 0.72],
  ] as const;

  const pink = hue > 0.5 ? "#e8a0ff" : "#ff7eae";
  const pinkAlt = hue > 0.5 ? "#d080ff" : "#ff9fc6";
  const emissive = hue > 0.5 ? "#c060ff" : "#ff5f9a";

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.35, 0]}>
        <cylinderGeometry args={[0.11, 0.26, 2.9, 12]} />
        <meshStandardMaterial color="#2e1a22" roughness={0.92} />
      </mesh>
      <mesh position={[-0.4, 2.35, 0.15]} rotation={[0.2, 0, 0.75]}>
        <cylinderGeometry args={[0.045, 0.08, 1.25, 6]} />
        <meshStandardMaterial color="#2e1a22" />
      </mesh>
      <mesh position={[0.45, 2.45, -0.12]} rotation={[-0.15, 0, -0.7]}>
        <cylinderGeometry args={[0.045, 0.08, 1.15, 6]} />
        <meshStandardMaterial color="#2e1a22" />
      </mesh>
      <mesh position={[0.1, 2.7, 0.35]} rotation={[0.5, 0.2, 0.1]}>
        <cylinderGeometry args={[0.035, 0.06, 0.9, 6]} />
        <meshStandardMaterial color="#2e1a22" />
      </mesh>
      {clusters.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[r, 24, 24]} />
          <meshStandardMaterial
            color={i % 2 ? pink : pinkAlt}
            emissive={emissive}
            emissiveIntensity={0.55 + (i % 3) * 0.08}
            roughness={0.48}
          />
        </mesh>
      ))}
    </group>
  );
}

function Butterfly({
  pathOffset,
  radius = 2.2,
  reduceMotion,
  height = 2.1,
}: {
  pathOffset: number;
  radius?: number;
  reduceMotion?: boolean;
  height?: number;
}) {
  const group = useRef<THREE.Group>(null);
  const wingL = useRef<THREE.Mesh>(null);
  const wingR = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const speed = reduceMotion ? 0.2 : 0.85;
    const t = state.clock.elapsedTime * speed + pathOffset;
    if (group.current) {
      group.current.position.set(
        Math.cos(t) * radius + 0.4,
        height + Math.sin(t * 1.85) * 0.55,
        Math.sin(t * 0.95) * radius - 0.2
      );
      group.current.rotation.y = -t + Math.PI / 2;
      group.current.rotation.z = Math.sin(t * 2) * 0.15;
    }
    const flap = Math.sin(state.clock.elapsedTime * (reduceMotion ? 6 : 22) + pathOffset) * 0.95;
    if (wingL.current) wingL.current.rotation.y = flap;
    if (wingR.current) wingR.current.rotation.y = -flap;
  });

  return (
    <group ref={group} scale={0.38}>
      <mesh>
        <sphereGeometry args={[0.22, 10, 10]} />
        <meshStandardMaterial color="#f0c8ff" emissive="#e8b8ff" emissiveIntensity={1.3} />
      </mesh>
      <mesh ref={wingL} position={[-0.4, 0, 0]} rotation={[0.15, 0, 0.2]}>
        <circleGeometry args={[0.7, 12]} />
        <meshStandardMaterial
          color="#ffb0d8"
          emissive="#ff90c8"
          emissiveIntensity={1.1}
          side={THREE.DoubleSide}
          transparent
          opacity={0.92}
        />
      </mesh>
      <mesh ref={wingR} position={[0.4, 0, 0]} rotation={[0.15, 0, -0.2]}>
        <circleGeometry args={[0.7, 12]} />
        <meshStandardMaterial
          color="#d8b0ff"
          emissive="#c890ff"
          emissiveIntensity={1.1}
          side={THREE.DoubleSide}
          transparent
          opacity={0.92}
        />
      </mesh>
    </group>
  );
}

function GardenSpirit() {
  const texture = useTexture("/garden-spirit-face.png");
  texture.colorSpace = THREE.SRGBColorSpace;
  const glow = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!glow.current) return;
    const pulse = 0.42 + Math.sin(state.clock.elapsedTime * 1.2) * 0.12;
    (glow.current.material as THREE.MeshBasicMaterial).opacity = pulse;
  });

  return (
    <Float speed={1.1} rotationIntensity={0.08} floatIntensity={0.32}>
      <group position={[2.15, 1.85, -1.7]} scale={1.05}>
        <mesh ref={glow} position={[0, 0, -0.08]}>
          <circleGeometry args={[2.15, 48]} />
          <meshBasicMaterial color="#ffd0ea" transparent opacity={0.5} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <circleGeometry args={[1.75, 48]} />
          <meshBasicMaterial color="#3a2048" transparent opacity={0.35} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <planeGeometry args={[3.4, 3.4]} />
          <meshBasicMaterial map={texture} transparent depthWrite={false} />
        </mesh>
        <pointLight position={[0, 0.15, 1.6]} intensity={4.2} color="#ffd0ea" distance={16} />
        <pointLight position={[-0.6, 0.4, 0.8]} intensity={1.4} color="#e8b8ff" distance={8} />
      </group>
    </Float>
  );
}

function GlowingVines({ reduceMotion }: SceneProps) {
  const group = useRef<THREE.Group>(null);
  const curves = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const x = -5.6 + i * 1.6;
        return new THREE.CatmullRomCurve3([
          new THREE.Vector3(x, -0.1, 0.2),
          new THREE.Vector3(x + 0.5, 1.5, -0.9),
          new THREE.Vector3(x - 0.4, 2.9, -1.7),
          new THREE.Vector3(x + 0.3, 4.3, -2.5),
        ]);
      }),
    []
  );

  useFrame((state) => {
    if (!group.current || reduceMotion) return;
    const t = state.clock.elapsedTime;
    group.current.children.forEach((child, i) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat) mat.emissiveIntensity = 1.35 + Math.sin(t * 2.2 + i) * 0.45;
    });
  });

  return (
    <group ref={group}>
      {curves.map((curve, i) => (
        <mesh key={i}>
          <tubeGeometry args={[curve, 56, 0.055, 8, false]} />
          <meshStandardMaterial
            color={i % 2 ? "#e8b8ff" : "#ff8fba"}
            emissive={i % 2 ? "#e8b8ff" : "#ff8fba"}
            emissiveIntensity={1.7}
          />
        </mesh>
      ))}
    </group>
  );
}

function GardenPath() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.35, 0.015, 1.0]}>
        <planeGeometry args={[2.0, 9]} />
        <meshStandardMaterial color="#5a3a52" emissive="#3a2840" emissiveIntensity={0.25} />
      </mesh>
      {[-1.4, -0.2, 1.0, 2.2, 3.4].map((z, i) => (
        <mesh key={i} position={[0.25 + (i % 2) * 0.35, 0.04, z]} rotation={[-Math.PI / 2, 0, 0.15]}>
          <circleGeometry args={[0.42, 12]} />
          <meshStandardMaterial color="#7a5568" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function MoonGlow() {
  return (
    <group position={[-3.2, 5.8, -6]}>
      <mesh>
        <circleGeometry args={[1.1, 32]} />
        <meshBasicMaterial color="#ffe8f6" transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, 0, -0.05]}>
        <circleGeometry args={[1.8, 32]} />
        <meshBasicMaterial color="#ffd0ea" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <pointLight intensity={2.8} color="#ffe0f4" distance={28} />
    </group>
  );
}

export function MagicalGardenScene({ reduceMotion = false }: SceneProps) {
  return (
    <>
      <color attach="background" args={["#24122f"]} />
      <fog attach="fog" args={["#24122f", 14, 42]} />
      <CameraRig reduceMotion={reduceMotion} />

      <ambientLight intensity={0.55} color="#fff0f8" />
      <hemisphereLight args={["#ffe8f6", "#1a1020", 0.75]} />
      <directionalLight position={[6, 11, 4]} intensity={1.7} color="#ffffff" />
      <directionalLight position={[-5, 5, -1]} intensity={0.65} color="#c9a0ff" />
      <pointLight position={[0, 2.8, 3.2]} intensity={2.8} color="#ffc2e0" distance={20} />
      <pointLight position={[-3.2, 2.8, 1.2]} intensity={1.9} color="#d8b4ff" distance={16} />
      <pointLight position={[3.5, 2.4, 1.0]} intensity={2.0} color="#ffb0d4" distance={16} />
      <spotLight position={[1.5, 6.5, 2]} angle={0.42} penumbra={0.75} intensity={2.4} color="#ffe0f2" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[36, 64]} />
        <meshStandardMaterial color="#2a1834" roughness={0.96} />
      </mesh>

      <MoonGlow />
      <GardenPath />

      {/* Foreground blossom mounds — clear depth cue */}
      <mesh position={[-2.35, 0.55, 1.55]}>
        <sphereGeometry args={[0.85, 28, 28]} />
        <meshStandardMaterial color="#ff7eae" emissive="#ff4f8a" emissiveIntensity={0.85} />
      </mesh>
      <mesh position={[2.45, 0.45, 1.75]}>
        <sphereGeometry args={[0.7, 28, 28]} />
        <meshStandardMaterial color="#d890ff" emissive="#b060ff" emissiveIntensity={0.85} />
      </mesh>
      <mesh position={[-0.55, 0.35, 2.05]}>
        <sphereGeometry args={[0.48, 24, 24]} />
        <meshStandardMaterial color="#ffb0d0" emissive="#ff80b0" emissiveIntensity={0.95} />
      </mesh>
      <mesh position={[1.1, 0.28, 2.15]}>
        <sphereGeometry args={[0.35, 20, 20]} />
        <meshStandardMaterial color="#ff9fc6" emissive="#ff70ae" emissiveIntensity={0.9} />
      </mesh>

      <SakuraCanopy position={[-3.2, 0, -2.6]} scale={1.25} />
      <SakuraCanopy position={[3.35, 0, -2.4]} scale={1.15} hue={1} />
      <SakuraCanopy position={[-0.85, 0, -4.4]} scale={1.55} />
      <SakuraCanopy position={[1.9, 0, -4.1]} scale={1.35} hue={1} />
      <SakuraCanopy position={[-4.8, 0, -1.5]} scale={1.0} />
      <SakuraCanopy position={[4.6, 0, -1.8]} scale={0.95} hue={1} />

      <GlowingVines reduceMotion={reduceMotion} />
      <PetalField reduceMotion={reduceMotion} />
      <Fireflies reduceMotion={reduceMotion} />

      <Suspense fallback={null}>
        <GardenSpirit />
      </Suspense>

      <DreiSparkles
        count={reduceMotion ? 80 : 280}
        scale={[13, 7, 9]}
        size={6}
        speed={reduceMotion ? 0.12 : 0.55}
        opacity={1}
        color="#ffe6f5"
      />
      <DreiSparkles
        count={reduceMotion ? 45 : 160}
        scale={[11, 5.5, 7]}
        size={3.5}
        speed={reduceMotion ? 0.08 : 0.32}
        opacity={0.85}
        color="#e6d0ff"
      />

      <Butterfly pathOffset={0} reduceMotion={reduceMotion} height={2.0} />
      <Butterfly pathOffset={1.8} radius={2.6} reduceMotion={reduceMotion} height={2.4} />
      <Butterfly pathOffset={3.4} radius={2.1} reduceMotion={reduceMotion} height={1.7} />
      <Butterfly pathOffset={5.1} radius={3.0} reduceMotion={reduceMotion} height={2.2} />
      <Butterfly pathOffset={6.7} radius={2.4} reduceMotion={reduceMotion} height={2.8} />
    </>
  );
}
