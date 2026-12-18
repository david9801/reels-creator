import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useGLTF} from '@react-three/drei';
import {useThree} from '@react-three/fiber';
import {staticFile} from 'remotion';
import * as THREE from 'three';

// Composición de depuración: un personaje en un clip, vista 3/4. Props: modelo, clip, t
const Fig: React.FC<{modelo: string; clip: string; t: number; vista: number}> = ({modelo, clip, t, vista}) => {
  const g = useGLTF(staticFile(`models/${modelo}.glb`));
  const {camera} = useThree();
  const mixer = React.useMemo(() => new THREE.AnimationMixer(g.scene), [g]);
  mixer.stopAllAction();
  const c = g.animations.find((a) => a.name === clip)!;
  const a = mixer.clipAction(c);
  a.play();
  a.time = t % c.duration;
  mixer.update(0);
  const ang = (vista * Math.PI) / 180;
  camera.position.set(Math.sin(ang) * 4.2, 1.2, Math.cos(ang) * 4.2);
  camera.lookAt(0, 0.9, 0);
  return (
    <>
      <hemisphereLight args={['#fff', '#886', 1.4]} />
      <directionalLight position={[3, 5, 5]} intensity={1.5} />
      <primitive object={g.scene} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[4, 4]} /><meshStandardMaterial color="#9ab" /></mesh>
    </>
  );
};
export const Poses: React.FC<{modelo: string; clip: string; t: number; vista: number}> = (p) => (
  <AbsoluteFill style={{background: '#ddd'}}>
    <ThreeCanvas width={600} height={800} flat camera={{fov: 40}}>
      <Fig {...p} />
    </ThreeCanvas>
    <div style={{position: 'absolute', top: 10, left: 10, fontSize: 40, fontFamily: 'sans-serif'}}>{p.clip}</div>
  </AbsoluteFill>
);
