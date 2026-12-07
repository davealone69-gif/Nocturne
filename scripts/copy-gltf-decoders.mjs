import { cp, mkdir, access } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const libs = resolve(root, "node_modules/three/examples/jsm/libs");
const destinations = [
  ["draco/gltf", "draco"],
  ["basis", "basis"],
];

await mkdir(resolve(root, "public"), { recursive: true });
for (const [sourceName, destinationName] of destinations) {
  const source = resolve(libs, sourceName);
  const destination = resolve(root, "public", destinationName);
  try {
    await access(source);
  } catch {
    throw new Error(`Missing Three.js decoder assets: ${source}`);
  }
  await cp(source, destination, { recursive: true, force: true });
  process.stdout.write(`Prepared ${destinationName} decoder assets.\\n`);
}
