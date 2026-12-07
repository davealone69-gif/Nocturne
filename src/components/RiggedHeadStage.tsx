import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import JSZip from "jszip";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { ARKIT_BLENDSHAPES, detectArkitMorphCount, mapMorphValues, normalizeMorphName, type MorphValues } from "../lib/avatar";

type Props = { file: File; onStatus: (message: string) => void };
type MorphBinding = { mesh: THREE.Mesh; index: number };
type ImportReport = {
  meshes: number;
  skinnedMeshes: number;
  bones: number;
  morphTargets: number;
  arkitTargets: number;
  triangles: number;
  vertices: number;
  clips: string[];
  materials: number;
  textures: number;
};

const ARKIT_NAMES = ARKIT_BLENDSHAPES;

const PRESETS: Record<string, MorphValues> = {
  Neutral: {},
  Smile: { mouthSmileLeft: 0.85, mouthSmileRight: 0.85, cheekSquintLeft: 0.2, cheekSquintRight: 0.2 },
  "Closed smile": { mouthSmileLeft: 0.65, mouthSmileRight: 0.65, mouthClose: 0.25 },
  Angry: { browDownLeft: 0.8, browDownRight: 0.8, eyeSquintLeft: 0.35, eyeSquintRight: 0.35, mouthFrownLeft: 0.35, mouthFrownRight: 0.35 },
  Sad: { browInnerUp: 0.8, mouthFrownLeft: 0.6, mouthFrownRight: 0.6 },
  Surprise: { browInnerUp: 0.8, eyeWideLeft: 0.8, eyeWideRight: 0.8, jawOpen: 0.65 },
  "Eyes closed": { eyeBlinkLeft: 1, eyeBlinkRight: 1 },
  "Predator smirk": { mouthSmileLeft: 0.8, mouthPressRight: 0.45, eyeSquintLeft: 0.35, browDownRight: 0.25 },
};

const VISEMES: Record<string, MorphValues> = {
  AA: { jawOpen: 0.75, mouthLowerDownLeft: 0.3, mouthLowerDownRight: 0.3 },
  EE: { mouthSmileLeft: 0.45, mouthSmileRight: 0.45, mouthStretchLeft: 0.55, mouthStretchRight: 0.55 },
  OH: { jawOpen: 0.35, mouthFunnel: 0.75 },
  OO: { mouthPucker: 0.85, mouthFunnel: 0.45 },
  FV: { mouthClose: 0.25, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2 },
  MBP: { mouthClose: 1, jawOpen: 0 },
  L: { jawOpen: 0.2, mouthShrugUpper: 0.25 },
  TH: { jawOpen: 0.2, mouthFunnel: 0.2 },
};

const normalize = normalizeMorphName;

function inspectAvatar(root: THREE.Object3D, animations: THREE.AnimationClip[]) {
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const bones = new Set<THREE.Bone>();
  const morphNames = new Set<string>();
  let meshes = 0;
  let skinnedMeshes = 0;
  let triangles = 0;
  let vertices = 0;

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    meshes += 1;
    vertices += object.geometry.getAttribute("position")?.count ?? 0;
    const index = object.geometry.index;
    triangles += index ? index.count / 3 : (object.geometry.getAttribute("position")?.count ?? 0) / 3;
    if (object instanceof THREE.SkinnedMesh) {
      skinnedMeshes += 1;
      object.skeleton.bones.forEach((bone) => bones.add(bone));
    }
    Object.keys(object.morphTargetDictionary ?? {}).forEach((name) => morphNames.add(name));
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });

  return {
    meshes, skinnedMeshes, bones: bones.size, morphTargets: morphNames.size,
    arkitTargets: detectArkitMorphCount([...morphNames]),
    triangles: Math.round(triangles), vertices, clips: animations.map((clip) => clip.name || "Unnamed animation"),
    materials: materials.size, textures: textures.size,
  } satisfies ImportReport;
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
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  skeletons.forEach((skeleton) => skeleton.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

function collectMorphBindings(root: THREE.Object3D) {
  const bindings = new Map<string, MorphBinding[]>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.morphTargetDictionary || !object.morphTargetInfluences) return;
    for (const [name, index] of Object.entries(object.morphTargetDictionary)) {
      const entries = bindings.get(name) ?? [];
      entries.push({ mesh: object, index });
      bindings.set(name, entries);
    }
  });
  return bindings;
}

function applyMorphValues(bindings: Map<string, MorphBinding[]>, values: MorphValues) {
  for (const [name, entries] of bindings) {
    const value = values[name] ?? 0;
    for (const { mesh, index } of entries) {
      if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[index] = value;
    }
  }
}


export function RiggedHeadStage({ file, onStatus }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const bindingsRef = useRef<Map<string, MorphBinding[]>>(new Map());
  const morphValuesRef = useRef<MorphValues>({});
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const clipsRef = useRef<THREE.AnimationClip[]>([]);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [morphNames, setMorphNames] = useState<string[]>([]);
  const [morphValues, setMorphValues] = useState<MorphValues>({});
  const [selectedClip, setSelectedClip] = useState("");
  const [playing, setPlaying] = useState(false);
  const [showAllMorphs, setShowAllMorphs] = useState(false);

  useEffect(() => {
    morphValuesRef.current = morphValues;
    applyMorphValues(bindingsRef.current, morphValues);
  }, [morphValues]);

  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer) return;
    mixer.stopAllAction();
    if (playing && selectedClip !== "") {
      const clip = clipsRef.current[Number(selectedClip)];
      if (clip) mixer.clipAction(clip).reset().play();
    }
  }, [playing, selectedClip]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    let frame = 0;
    let mixer: THREE.AnimationMixer | null = null;
    let importedRoot: THREE.Object3D | null = null;
    let normalizedRoot: THREE.Group | null = null;
    let currentBindings = new Map<string, MorphBinding[]>();
    const archiveObjectUrls: string[] = [];

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch (error) {
      onStatus(error instanceof Error ? `WebGL unavailable: ${error.message}` : "WebGL is unavailable on this device.");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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
    const camera = new THREE.PerspectiveCamera(35, 1, 0.001, 1000);
    const target = new THREE.Vector3();
    let cameraDistance = 3.8;
    camera.position.set(0, 0, cameraDistance);
    camera.lookAt(target);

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
      pitch = Math.max(-1.2, Math.min(1.2, pitch + (event.clientY - lastY) * 0.006));
      lastX = event.clientX;
      lastY = event.clientY;
      place();
    };
    const onUp = () => { dragging = false; };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      cameraDistance = THREE.MathUtils.clamp(cameraDistance * (1 + event.deltaY * 0.001), 0.5, 20);
      camera.position.set(0, 0, cameraDistance);
      camera.lookAt(target);
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("pointercancel", onUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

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

    onStatus(`Reading ${file.name} (${(file.size / 1048576).toFixed(1)} MiB)…`);
    setReport(null);
    setMorphNames([]);
    setMorphValues({});
    setSelectedClip("");
    setPlaying(false);
    bindingsRef.current = new Map();
    mixerRef.current = null;
    clipsRef.current = [];

    void (async () => {
      if (disposed) return;
      const manager = new THREE.LoadingManager();
      let resourcePath = "";
      const archiveResources = new Map<string, string>();
      manager.setURLModifier((url) => {
        const clean = decodeURIComponent(url).replace(/^\.\//, "").replace(/^\//, "");
        return archiveResources.get(clean) ?? url;
      });
      const loader = new GLTFLoader(manager);
      loader.setDRACOLoader(dracoLoader);
      loader.setKTX2Loader(ktx2Loader);
      loader.setMeshoptDecoder(MeshoptDecoder);
      const parse = (payload: ArrayBuffer) => loader.parse(payload, resourcePath, (gltf) => {
        if (disposed) {
          gltf.scenes.forEach(disposeObject);
          return;
        }
        const root = gltf.scene;
        const details = inspectAvatar(root, gltf.animations);
        if (details.skinnedMeshes === 0 || details.bones === 0) {
          disposeObject(root);
          onStatus("Rejected: no skinned mesh with a skeleton was found. This is not a rigged avatar head.");
          return;
        }
        const bounds = new THREE.Box3().setFromObject(root);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const maxDimension = Math.max(size.x, size.y, size.z);
        if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
          disposeObject(root);
          onStatus("Rejected: the imported model has invalid or empty geometry bounds.");
          return;
        }
        importedRoot = root;
        const fitScale = 2.15 / maxDimension;
        normalizedRoot = new THREE.Group();
        normalizedRoot.scale.setScalar(fitScale);
        normalizedRoot.position.copy(center).multiplyScalar(-fitScale);
        normalizedRoot.add(root);
        pivot.add(normalizedRoot);

        const sphere = bounds.getBoundingSphere(new THREE.Sphere());
        cameraDistance = Math.max(1.8, (sphere.radius * fitScale) / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.25);
        cameraDistance = THREE.MathUtils.clamp(cameraDistance, 1.8, 12);
        camera.position.set(0, 0, cameraDistance);
        camera.lookAt(target);

        currentBindings = collectMorphBindings(root);
        bindingsRef.current = currentBindings;
        const names = [...currentBindings.keys()].sort((a, b) => a.localeCompare(b));
        setMorphNames(names);
        const initial: MorphValues = {};
        for (const [name, entries] of currentBindings) initial[name] = entries[0]?.mesh.morphTargetInfluences?.[entries[0].index] ?? 0;
        morphValuesRef.current = initial;
        setMorphValues(initial);

        mixer = new THREE.AnimationMixer(root);
        mixerRef.current = mixer;
        clipsRef.current = gltf.animations;
        setSelectedClip(gltf.animations.length ? "0" : "");
        setPlaying(gltf.animations.length > 0);
        setReport(details);
        onStatus(`Loaded ${file.name}: ${details.skinnedMeshes} skinned meshes, ${details.bones} bones, ${details.morphTargets} morph targets (${details.arkitTargets}/52 ARKit names), ${details.clips.length} clips.`);
      }, (error) => {
        if (disposed) return;
        const message = error instanceof Error ? error.message : "Unknown glTF parse error";
        onStatus(`Avatar parse failed: ${message}`);
      });

      if (file.name.toLowerCase().endsWith(".zip")) {
        onStatus(`Opening avatar archive ${file.name}…`);
        const archive = await JSZip.loadAsync(file);
        const entries = Object.values(archive.files).filter((entry) => !entry.dir);
        const binary = entries.find((entry) => /\.(glb|vrm)$/i.test(entry.name));
        const json = entries.find((entry) => entry.name.toLowerCase().endsWith(".gltf"));
        if (!binary && !json) throw new Error("The ZIP contains no .glb, .vrm or .gltf avatar.");
        if (binary) {
          parse(await binary.async("arraybuffer"));
        } else if (json) {
          resourcePath = json.name.includes("/") ? json.name.slice(0, json.name.lastIndexOf("/") + 1) : "";
          for (const entry of entries) {
            if (entry.name === json.name) continue;
            const blob = await entry.async("blob");
            const objectUrl = URL.createObjectURL(blob);
            archiveObjectUrls.push(objectUrl);
            archiveResources.set(entry.name, objectUrl);
            archiveResources.set(entry.name.replace(/^.*\//, ""), objectUrl);
          }
          const encoded = new TextEncoder().encode(await json.async("text"));
          const jsonBuffer = new ArrayBuffer(encoded.byteLength);
          new Uint8Array(jsonBuffer).set(encoded);
          parse(jsonBuffer);
        }
      } else {
        parse(await file.arrayBuffer());
      }
    })().catch((error: unknown) => {
      if (!disposed) onStatus(error instanceof Error ? `File read failed: ${error.message}` : "File read failed.");
    });

    const clock = new THREE.Clock();
    const loop = () => {
      const delta = Math.min(clock.getDelta(), 0.05);
      mixer?.update(delta);
      applyMorphValues(currentBindings, morphValuesRef.current);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    loop();

    const onContextLost = (event: Event) => {
      event.preventDefault();
      onStatus("Graphics context lost. The model may exceed available GPU resources; reload the head after the device recovers.");
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointercancel", onUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      mixer?.stopAllAction();
      mixerRef.current = null;
      bindingsRef.current = new Map();
      if (normalizedRoot) pivot.remove(normalizedRoot);
      if (importedRoot) disposeObject(importedRoot);
      dracoLoader.dispose();
      ktx2Loader.dispose();
      archiveObjectUrls.forEach((url) => URL.revokeObjectURL(url));
      renderer.dispose();
      if (element.contains(renderer.domElement)) element.removeChild(renderer.domElement);
    };
  }, [file, onStatus]);

  const setPreset = (preset: MorphValues) => {
    setMorphValues(mapMorphValues([...bindingsRef.current.keys()], preset));
  };

  const visibleMorphs = showAllMorphs ? morphNames : morphNames.filter((name) => ARKIT_NAMES.some((standard) => normalize(standard) === normalize(name)));

  return (
    <div className="rigged-viewer">
      <div ref={host} className="stage-wrap rigged-stage" />
      {report ? (
        <>
          <div className="rig-report" aria-live="polite">
            <span>{report.skinnedMeshes} skinned mesh(es)</span>
            <span>{report.bones} bones</span>
            <span>{report.morphTargets} morph targets</span>
            <span>{report.arkitTargets}/52 ARKit names</span>
            <span>{report.clips.length} clips</span>
            <span>{report.triangles.toLocaleString()} triangles</span>
            <span>{report.vertices.toLocaleString()} vertices</span>
            <span>{report.materials} materials</span>
            <span>{report.textures} textures</span>
            <span>{(file.size / 1048576).toFixed(1)} MiB file</span>
          </div>
          <section className="face-tools">
            <div className="face-tools-heading">
              <h3>Facial expressions</h3>
              <button type="button" className="ghost compact" onClick={() => setPreset({})}>Neutral</button>
            </div>
            <div className="preset-row">
              {Object.entries(PRESETS).filter(([name]) => name !== "Neutral").map(([name, values]) => (
                <button key={name} type="button" className="ghost compact" onClick={() => setPreset(values)}>{name}</button>
              ))}
            </div>
            <p className="panel-label">Speech shapes / visemes</p>
            <div className="preset-row">
              {Object.entries(VISEMES).map(([name, values]) => (
                <button key={name} type="button" className="ghost compact" onClick={() => setPreset(values)}>{name}</button>
              ))}
            </div>
            <div className="face-tools-heading morph-heading">
              <h3>Blendshape channels</h3>
              <button type="button" className="ghost compact" onClick={() => setShowAllMorphs((value) => !value)}>
                {showAllMorphs ? "ARKit only" : "All targets"}
              </button>
            </div>
            {visibleMorphs.length ? (
              <div className="morph-grid">
                {visibleMorphs.map((name) => (
                  <label className="morph-control" key={name}>
                    <span><span>{name}</span><output>{(morphValues[name] ?? 0).toFixed(2)}</output></span>
                    <input type="range" min="0" max="1" step="0.01" value={morphValues[name] ?? 0}
                      onChange={(event) => setMorphValues((current) => ({ ...current, [name]: Number(event.currentTarget.value) }))} />
                  </label>
                ))}
              </div>
            ) : (
              <p className="hint">No matching ARKit morph targets were found. Use All targets to inspect the model's own morph names.</p>
            )}
          </section>
          {report.clips.length ? (
            <section className="clip-tools">
              <h3>Embedded animation clips</h3>
              <div className="clip-row">
                <select aria-label="Animation clip" value={selectedClip} onChange={(event) => { setSelectedClip(event.target.value); setPlaying(false); }}>
                  {report.clips.map((clip, index) => <option key={index} value={String(index)}>{clip}</option>)}
                </select>
                <button type="button" onClick={() => setPlaying((value) => !value)} disabled={!selectedClip}>
                  {playing ? "Pause" : "Play"}
                </button>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
