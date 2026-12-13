import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Grid } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Eye, EyeOff, Box, Grid3X3 } from 'lucide-react';
import type { FileRef } from '../types';

type CameraPreset = 'persp' | 'front' | 'back' | 'left' | 'right';

interface MeshInfo {
  name: string;
  visible: boolean;
}

function CameraRig({ preset }: { preset: CameraPreset }) {
  const { camera } = useThree();
  useEffect(() => {
    const target = new THREE.Vector3(0, 0.9, 0);
    const positions: Record<CameraPreset, [number, number, number]> = {
      persp: [1.8, 1.3, 2.2],
      front: [0, 0.9, 2.8],
      back: [0, 0.9, -2.8],
      left: [-2.8, 0.9, 0],
      right: [2.8, 0.9, 0],
    };
    camera.position.set(...positions[preset]);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }, [preset, camera]);
  return null;
}

function LoadedGlb({
  url,
  wireframe,
  hiddenMeshes,
  selectedMesh,
  onLoaded,
  onError,
}: {
  url: string;
  wireframe: boolean;
  hiddenMeshes: Set<string>;
  selectedMesh: string | null;
  onLoaded: (meshes: string[], dims: [number, number, number]) => void;
  onError: (msg: string) => void;
}) {
  const [scene, setScene] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        if (cancelled) return;
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = new THREE.Vector3();
        box.getSize(size);
        const names: string[] = [];
        gltf.scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            names.push(obj.name || 'unnamed_mesh');
          }
        });
        setScene(gltf.scene);
        onLoaded(names, [size.x, size.y, size.z]);
      },
      undefined,
      (err) => {
        if (!cancelled) onError(err instanceof Error ? err.message : 'Failed to load GLB');
      }
    );
    return () => {
      cancelled = true;
    };
  }, [url]);

  useEffect(() => {
    if (!scene) return;
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const name = mesh.name || 'unnamed_mesh';
        mesh.visible = !hiddenMeshes.has(name);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (m && 'wireframe' in m) {
            (m as THREE.MeshStandardMaterial).wireframe = wireframe;
          }
          if (m && 'emissive' in m) {
            (m as THREE.MeshStandardMaterial).emissive.setHex(
              selectedMesh === name ? 0x1d4ed8 : 0x000000
            );
          }
        });
      }
    });
  }, [scene, wireframe, hiddenMeshes, selectedMesh]);

  return scene ? <primitive object={scene} /> : null;
}

export function ModelViewer3D({ file, title }: { file: FileRef | null; title: string }) {
  const [preset, setPreset] = useState<CameraPreset>('persp');
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [meshes, setMeshes] = useState<MeshInfo[]>([]);
  const [selectedMesh, setSelectedMesh] = useState<string | null>(null);
  const [dims, setDims] = useState<[number, number, number] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hiddenSet = useMemo(
    () => new Set(meshes.filter((m) => !m.visible).map((m) => m.name)),
    [meshes]
  );

  useEffect(() => {
    setError(null);
    setMeshes([]);
    setDims(null);
    setSelectedMesh(null);
  }, [file?.path]);

  if (!file || file.exists === false) {
    return (
      <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded border border-zinc-800 bg-[#16181d] p-4 text-xs text-zinc-400">
        <Box className="mb-2 h-6 w-6 text-zinc-600" />
        <div className="font-medium text-zinc-300">{title}: Missing or Unassigned GLB</div>
        <div className="mt-1 text-zinc-500">{file?.path || 'No file configured'}</div>
      </div>
    );
  }

  const assetUrl = `/api/asset?path=${encodeURIComponent(file.path)}`;

  return (
    <div className="flex h-full min-h-[380px] flex-col rounded border border-zinc-800 bg-[#16181d]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-2 font-medium text-zinc-200">
          <span>{title}</span>
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
            {file.path}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {(['persp', 'front', 'back', 'left', 'right'] as CameraPreset[]).map((p) => (
            <button
              key={p}
              onClick={() => setPreset(p)}
              className={`rounded px-1.5 py-0.5 text-[11px] uppercase ${
                preset === p ? 'bg-blue-600 text-white' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              {p}
            </button>
          ))}
          <button
            onClick={() => setWireframe((w) => !w)}
            className={`ml-1 rounded px-1.5 py-0.5 text-[11px] ${
              wireframe ? 'bg-amber-600 text-white' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            Wire
          </button>
          <button
            onClick={() => setShowGrid((g) => !g)}
            className={`rounded p-1 ${
              showGrid ? 'bg-zinc-700 text-white' : 'bg-zinc-800 text-zinc-400'
            }`}
            title="Toggle Grid & Axes"
          >
            <Grid3X3 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative flex flex-1 overflow-hidden">
        <div className="relative flex-1 bg-[#101216]">
          {error ? (
            <div className="flex h-full items-center justify-center p-4 text-xs text-red-400">
              GLB Error: {error}
            </div>
          ) : (
            <Canvas camera={{ position: [1.8, 1.3, 2.2], fov: 40 }}>
              <ambientLight intensity={0.7} />
              <directionalLight position={[3, 5, 4]} intensity={1.2} />
              <directionalLight position={[-3, 2, -4]} intensity={0.5} />
              <CameraRig preset={preset} />
              {showGrid && (
                <>
                  <Grid args={[4, 4]} cellSize={0.25} sectionSize={1} cellColor="#27272a" sectionColor="#3f3f46" />
                  <axesHelper args={[0.6]} />
                </>
              )}
              <LoadedGlb
                url={assetUrl}
                wireframe={wireframe}
                hiddenMeshes={hiddenSet}
                selectedMesh={selectedMesh}
                onLoaded={(names, d) => {
                  setMeshes(names.map((name) => ({ name, visible: true })));
                  setDims(d);
                }}
                onError={setError}
              />
              <OrbitControls target={[0, 0.9, 0]} makeDefault />
            </Canvas>
          )}
          {dims && (
            <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 font-mono text-[10px] text-zinc-300">
              BBox: {(dims[0] * 1000).toFixed(0)} × {(dims[1] * 1000).toFixed(0)} × {(dims[2] * 1000).toFixed(0)} mm
            </div>
          )}
        </div>

        {meshes.length > 0 && (
          <div className="w-44 overflow-y-auto border-l border-zinc-800 bg-[#14161a] p-2 text-[11px]">
            <div className="mb-1.5 font-semibold uppercase tracking-wider text-zinc-500">
              Meshes ({meshes.length})
            </div>
            <div className="space-y-1">
              {meshes.map((m) => (
                <div
                  key={m.name}
                  className={`flex items-center justify-between rounded px-1.5 py-1 ${
                    selectedMesh === m.name ? 'bg-blue-600/25 text-blue-300' : 'hover:bg-zinc-800'
                  }`}
                >
                  <button
                    onClick={() => setSelectedMesh((s) => (s === m.name ? null : m.name))}
                    className="truncate text-left"
                  >
                    {m.name}
                  </button>
                  <button
                    onClick={() =>
                      setMeshes((prev) =>
                        prev.map((x) => (x.name === m.name ? { ...x, visible: !x.visible } : x))
                      )
                    }
                    className="ml-1 text-zinc-400 hover:text-white"
                  >
                    {m.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 text-zinc-600" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
