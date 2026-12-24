import type { Camera, Color, Group, Matrix4, MeshStandardMaterial, MeshStandardMaterialParameters } from 'three'

export type PavingName = 'setts' | 'smallSetts' | 'slabs' | 'kerb'
export interface PavingKind {
  /** Depth of one row, joint included, metres. */
  course: number
  /** Shortest and longest stone, joint included. */
  length: readonly [number, number] | number[]
  thickness: number; gap: number; bevel: number; corner: number; dome: number
  /** Crown above the ground, largest height error and largest tilt in radians. */
  lift: number; rough: number; tilt: number
  bond: 'across' | 'along'
  palette: number[]
}
export const pavingKinds: Readonly<Record<PavingName, PavingKind>>
export interface StoneLook { tone?: number; tint?: Color; damp?: number; wear?: number; sink?: number }
export interface PavingOptions extends Partial<PavingKind> {
  kind?: PavingName | PavingKind
  /** Points [x, z]. Bends are rounded. */
  line: readonly (readonly [number, number])[] | number[][]
  /** Offsets to the right of the line. */
  band?: readonly [number, number]
  height?: (x: number, z: number) => number
  mask?: (x: number, z: number) => boolean
  look?: (x: number, z: number, random: number) => StoneLook | undefined
  seed?: number
  material?: MeshStandardMaterial
  /** Edge of one chunk and distance up to which stones keep their full shape. */
  chunk?: number
  near?: number
  castShadow?: boolean
}
export interface Paving {
  group: Group
  material: MeshStandardMaterial
  readonly count: number
  stones: { matrix: Matrix4; colour: Color; damp: number; wear: number }[]
  update(camera: Camera): void
  dispose(): void
}
export function createPaving(options: PavingOptions): Paving
export function createPavingMaterial(options?: MeshStandardMaterialParameters & { bump?: number }): MeshStandardMaterial
