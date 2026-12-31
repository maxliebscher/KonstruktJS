import type { MeshBasicNodeMaterial } from 'three/webgpu'
export { createWetness } from '../index.js'

export type RoomKind = 'medieval' | 'renaissance' | 'baroque' | '19th-century' | 'workshop' | 'modern'
export interface RoomLighting {
  /** 1 is day, 0 is night. The lamps brighten as daylight falls. */
  daylight?: number
  /** Fraction of rooms with a light, 0 to 1. Default .3. */
  litShare?: number
}
export interface RoomOptions extends RoomLighting {
  kind?: RoomKind
  seed?: number
  /** Mean depth in metres. Default 3.8. */
  depth?: number
  /** Metres to the end of the fade to the distant colour. Default 48. */
  fadeDistance?: number
  glass?: 'crown' | 'cylinder' | 'clear'
  bars?: 'lead' | 'timber' | 'none'
}
export interface RoomMaterial extends MeshBasicNodeMaterial {
  readonly isRoomMaterial: true
  /** Uniform-only update. Omitted values stay as they were. */
  setLighting(values: RoomLighting): this
}
export interface RoomOpening {
  /** Override the material's kind on this opening without splitting the batch. */
  roomKind?: RoomKind
  /** A repeatable 24-bit address. Defaults to the position of the sill. */
  roomId?: number
}
/** Opaque window. Use normalised UVs, bottom left to top right, on a standalone pane. */
export function createRoomMaterial(options?: RoomOptions): RoomMaterial
