import { Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';
import { useReducedMotion } from 'framer-motion';
import type { Group, Mesh } from 'three';

function OrbitalCore({ reducedMotion }: { reducedMotion: boolean }) {
  const coreRef = useRef<Mesh>(null);
  const ringsRef = useRef<Group>(null);
  const satelliteRef = useRef<Group>(null);

  useFrame((state, delta) => {
    if (reducedMotion) return;

    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.18;
      coreRef.current.rotation.x += delta * 0.08;
    }

    if (ringsRef.current) {
      ringsRef.current.rotation.z += delta * 0.12;
      ringsRef.current.rotation.x += delta * 0.06;
    }

    if (satelliteRef.current) {
      satelliteRef.current.rotation.y -= delta * 0.3;
    }
  });

  return (
    <group>
      <Float
        speed={reducedMotion ? 0 : 1.15}
        rotationIntensity={reducedMotion ? 0 : 0.16}
        floatIntensity={reducedMotion ? 0 : 0.28}
      >
        <mesh ref={coreRef}>
          <icosahedronGeometry args={[1.12, 5]} />
          <meshPhysicalMaterial
            color="#D99A32"
            roughness={0.2}
            metalness={0.55}
            clearcoat={1}
            clearcoatRoughness={0.12}
            emissive="#8A4B12"
            emissiveIntensity={0.22}
          />
        </mesh>

        <mesh scale={1.015}>
          <icosahedronGeometry args={[1.12, 4]} />
          <meshBasicMaterial
            color="#FFE2A3"
            wireframe
            transparent
            opacity={0.2}
          />
        </mesh>
      </Float>

      <group ref={ringsRef}>
        <mesh rotation={[1.08, 0.28, 0.2]}>
          <torusGeometry args={[1.62, 0.018, 12, 160]} />
          <meshStandardMaterial
            color="#E8B65F"
            metalness={0.8}
            roughness={0.28}
          />
        </mesh>

        <mesh rotation={[0.38, 1.12, 0.72]}>
          <torusGeometry args={[1.86, 0.012, 10, 160]} />
          <meshStandardMaterial
            color="#B96D35"
            metalness={0.75}
            roughness={0.32}
          />
        </mesh>
      </group>

      <group ref={satelliteRef}>
        <mesh position={[1.72, 0.58, 0.1]}>
          <sphereGeometry args={[0.13, 24, 24]} />
          <meshStandardMaterial
            color="#FFF0D2"
            metalness={0.45}
            roughness={0.2}
            emissive="#D99A32"
            emissiveIntensity={0.35}
          />
        </mesh>
        <mesh position={[-1.55, -0.72, -0.2]}>
          <sphereGeometry args={[0.075, 20, 20]} />
          <meshStandardMaterial
            color="#C47A3B"
            metalness={0.65}
            roughness={0.25}
          />
        </mesh>
      </group>
    </group>
  );
}

function SceneContents({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[4, 5, 5]} intensity={2.2} color="#FFF0D2" />
      <pointLight position={[-4, -2, 3]} intensity={28} color="#D99A32" />
      <pointLight position={[3, 1, -4]} intensity={16} color="#B96D35" />

      <OrbitalCore reducedMotion={reducedMotion} />

      <Sparkles
        count={reducedMotion ? 16 : 38}
        scale={5.4}
        size={2.2}
        speed={reducedMotion ? 0 : 0.18}
        opacity={0.55}
        color="#E8B65F"
      />
    </>
  );
}

export default function StudioScene() {
  const reducedMotion = Boolean(useReducedMotion());

  return (
    <div
      className="cp-studio-scene"
      aria-hidden="true"
    >
      <Canvas
        camera={{ position: [0, 0, 5.8], fov: 38 }}
        dpr={[1, 1.5]}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
        }}
        performance={{ min: 0.5 }}
      >
        <Suspense fallback={null}>
          <SceneContents reducedMotion={reducedMotion} />
        </Suspense>
      </Canvas>
    </div>
  );
}
