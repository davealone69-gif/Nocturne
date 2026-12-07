import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

type Props = {
  file: File;
  onStatus: (message: string) => void;
};

type ImportReport = {
  meshes: number;
  skinnedMeshes: number;
  bones: number;
  morphTargets: number;
  clips: string[];
  materials: number;
  textures: number;
};

function inspectAvatar(root: THREE.Object3D, animations: THREE.AnimationClip[]): ImportReport {
  const report: ImportReport = {
    meshes: 0,
    skinnedMeshes: 0,
    bones: 0,
    morphTargets: 0,
    clips: animations.map((clip) => clip.name || "Unnamed animation"),
    materials: 0,
    textures: 0,
  };
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const bones = new Set<THREE.Bone>();
  const morphNames = new Set<string>();

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    report.meshes += 1;
    if (object instanceof THREE.SkinnedMesh) {
      report.skinnedMeshes += 1;
      object.skeleton.bones.forEach((bone) => bones.add(bone));
    }
    if (object.morphTargetDictionary) {
      Object.keys(object.morphTargetDictionary).forEach((name) => morphNames.add(name));
    }
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });

  report.bones = bones.size;
  report.morphTargets = morphNames.size;
  report.materials = materials.size;
  report.textures = textures.size;
  return report;
}

function disposeObject(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    if (object instanceof THREE.SkinnedMesh) skeletons.add(object.skeleton);
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });
  skeletons.forEach((skeleton) => skeleton.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

export function RiggedHeadStage({ file, onStatus }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [report, setReport] = useState<ImportReport | null>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let disposed = false;
    let frame = 0;
    let mixer: THREE.AnimationMixer | null = null;
    let importedRoot: THREE.Object3D | null = null;
    let normalizedRoot: THREE.Group | null = null;
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = "stage";
    element.appendChild(renderer.domElement);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");
    const ktx2Loader = new KTX2Loader();
    ktx2Loader.setTranscoderPath("/basis/");
    ktx2Loader.detectSupport(renderer);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    camera.position.set(0, 0, 3.8);

    scene.add(new THREE.HemisphereLight(0xe8e5df, 0x29232a, 1.5));
    const key = new THREE.DirectionalLight(0xfff0df, 3.2);
    key.position.set(2.5, 3, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x9bb8df, 1.15);
    fill.position.set(-3, 0.5, 2);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xc47b83, 1.8);
    rim.position.set(0, 2, -3);
    scene.add(rim);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let yaw = 0;
    let pitch = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const place = () => {
      pivot.rotation.order = "YXZ";
      pivot.rotation.y = yaw;
      pivot.rotation.x = pitch;
    };

    const onDown = (event: PointerEvent) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging) return;
      yaw += (event.clientX - lastX) * 0.007;
      pitch = Math.max(-1.1, Math.min(1.1, pitch + (event.clientY - lastY) * 0.006));
      lastX = event.clientX;
      lastY = event.clientY;
      place();
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("pointercancel", onUp);

    const resize = () => {
      const width = Math.max(1, element.clientWidth);
      const height = Math.max(1, element.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    onStatus(`Reading ${file.name}…`);
    setReport(null);

    void file.arrayBuffer().then((data) => {
      if (disposed) return;
      const loader = new GLTFLoader();
      loader.setDRACOLoader(dracoLoader);
      loader.setKTX2Loader(ktx2Loader);
      loader.setMeshoptDecoder(MeshoptDecoder);
      loader.parse(
        data,
        "",
        (gltf) => {
          if (disposed) {
            disposeObject(gltf.scene);
            return;
          }

          const details = inspectAvatar(gltf.scene, gltf.animations);
          if (details.skinnedMeshes === 0 || details.bones === 0) {
            disposeObject(gltf.scene);
            onStatus("Rejected: this GLB contains no skinned mesh with a valid skeleton. A static mesh is not a rigged head.");
            return;
          }

          importedRoot = gltf.scene;
          const bounds = new THREE.Box3().setFromObject(importedRoot);
          const size = bounds.getSize(new THREE.Vector3());
          const center = bounds.getCenter(new THREE.Vector3());
          const maxDimension = Math.max(size.x, size.y, size.z);
          if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
            disposeObject(importedRoot);
            importedRoot = null;
            onStatus("Rejected: the model has invalid or empty geometry bounds.");
            return;
          }

          const fitScale = 2.15 / maxDimension;
          normalizedRoot = new THREE.Group();
          normalizedRoot.scale.setScalar(fitScale);
          normalizedRoot.position.copy(center).multiplyScalar(-fitScale);
          normalizedRoot.add(importedRoot);
          pivot.add(normalizedRoot);

          if (gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(importedRoot);
            mixer.clipAction(gltf.animations[0]!).reset().play();
          }

          setReport(details);
          onStatus(
            `Loaded ${file.name}: ${details.skinnedMeshes} skinned mesh(es), ${details.bones} bone entries, ${details.morphTargets} morph target(s), ${details.clips.length} animation(s), ${details.materials} material(s), ${details.textures} texture(s).`,
          );
        },
        (error) => {
          if (disposed) return;
          const message = error instanceof Error ? error.message : "Unknown GLB parse error";
          onStatus(`Import failed: ${message}`);
        },
      );
    }).catch((error: unknown) => {
      if (disposed) return;
      onStatus(error instanceof Error ? `File read failed: ${error.message}` : "File read failed.");
    });

    const clock = new THREE.Clock();
    const loop = () => {
      const delta = Math.min(clock.getDelta(), 0.05);
      mixer?.update(delta);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointercancel", onUp);
      mixer?.stopAllAction();
      if (normalizedRoot) pivot.remove(normalizedRoot);
      if (importedRoot) disposeObject(importedRoot);
      dracoLoader.dispose();
      ktx2Loader.dispose();
      renderer.dispose();
      if (element.contains(renderer.domElement)) element.removeChild(renderer.domElement);
    };
  }, [file, onStatus]);

  return (
    <div className="rigged-viewer">
      <div ref={host} className="stage-wrap rigged-stage" />
      {report ? (
        <div className="rig-report" aria-live="polite">
          <span>{report.skinnedMeshes} skinned mesh(es)</span>
          <span>{report.bones} bone entries</span>
          <span>{report.morphTargets} morph targets</span>
          <span>{report.clips.length} animation(s)</span>
          <span>{report.materials} materials</span>
          <span>{report.textures} textures</span>
          {report.clips.length > 0 ? <span>Playing: {report.clips[0]}</span> : <span>No embedded animation clips</span>}
        </div>
      ) : null}
    </div>
  );
}
