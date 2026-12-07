export const ARKIT_BLENDSHAPES = [
  "browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight",
  "cheekPuff", "cheekSquintLeft", "cheekSquintRight", "eyeBlinkLeft", "eyeBlinkRight",
  "eyeLookDownLeft", "eyeLookDownRight", "eyeLookInLeft", "eyeLookInRight",
  "eyeLookOutLeft", "eyeLookOutRight", "eyeLookUpLeft", "eyeLookUpRight",
  "eyeSquintLeft", "eyeSquintRight", "eyeWideLeft", "eyeWideRight", "jawForward",
  "jawLeft", "jawOpen", "jawRight", "mouthClose", "mouthDimpleLeft", "mouthDimpleRight",
  "mouthFrownLeft", "mouthFrownRight", "mouthFunnel", "mouthLeft",
  "mouthLowerDownLeft", "mouthLowerDownRight", "mouthPressLeft", "mouthPressRight",
  "mouthPucker", "mouthRight", "mouthRollLower", "mouthRollUpper", "mouthShrugLower",
  "mouthShrugUpper", "mouthSmileLeft", "mouthSmileRight", "mouthStretchLeft",
  "mouthStretchRight", "mouthUpperUpLeft", "mouthUpperUpRight", "noseSneerLeft", "noseSneerRight",
  "tongueOut",
] as const;

export type MorphValues = Record<string, number>;

export function normalizeMorphName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function mapMorphValues(targetNames: readonly string[], requested: MorphValues): MorphValues {
  const values: MorphValues = Object.fromEntries(targetNames.map((name) => [name, 0]));
  const lookup = new Map(targetNames.map((name) => [normalizeMorphName(name), name]));
  for (const [requestedName, value] of Object.entries(requested)) {
    const actualName = lookup.get(normalizeMorphName(requestedName));
    if (actualName) values[actualName] = Math.max(0, Math.min(1, Number(value) || 0));
  }
  return values;
}

export function detectArkitMorphCount(targetNames: readonly string[]): number {
  const known = new Set(ARKIT_BLENDSHAPES.map(normalizeMorphName));
  return new Set(targetNames.map(normalizeMorphName).filter((name) => known.has(name))).size;
}