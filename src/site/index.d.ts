import type { BufferGeometry, Group, Material, Matrix4, MeshStandardMaterial, Vector3 } from 'three'

export type SiteMaterial = 'pole' | 'plank' | 'timber' | 'rope' | 'concrete' | 'brickwork' | 'brick' | 'rebar' | 'iron' | 'earth' | (string & {})
/** Level of the ground in the frame of the part. */
export type SiteGround = (x: number, z: number) => number
type Point = readonly number[]
interface Piece { tint?: number; shift?: number; courses?: boolean }

export class Sitework {
  /** `sides` of a pole, 7 by default. `lashings: false` leaves out the ropes for views from far away. */
  constructor(options?: { seed?: number; sides?: number; lashings?: boolean })
  frame: Matrix4
  at(matrix?: Matrix4 | null): this
  skin(material: SiteMaterial, rows: [Vector3, Vector3, number, number][][], tint?: number): this
  block(material: SiteMaterial, centre: Vector3, x: Vector3, y: Vector3, z: Vector3, options?: Piece): this
  box(material: SiteMaterial, x: number, y: number, z: number, w: number, h: number, d: number, options?: Piece): this
  beam(material: SiteMaterial, a: Point, b: Point, w?: number, h?: number, options?: Piece): this
  pole(material: SiteMaterial, a: Point, b: Point, r0?: number, r1?: number, options?: { bow?: number; sides?: number; tint?: number }): this
  lash(p: Point, a: Point, b: Point, r?: number): this
  geometries(): Map<string, BufferGeometry>
  toGroup(materials: Readonly<Record<string, Material>>): Group
}
export function poleScaffold(s: Sitework, options: { from?: number; to: number; height: number; gap?: number; width?: number; bay?: number; lift?: number; ground?: SiteGround; boards?: number; missing?: number; ladders?: boolean }): number[]
export function concreteFrame(s: Sitework, options: { from?: number; to: number; depth: number; bays: number; rows?: number; levels: readonly number[]; done?: (bay: number) => number; filled?: number }): void
export function hoarding(s: Sitework, options: { from?: number; to: number; z?: number; height?: number; gate?: readonly [number, number]; ground?: SiteGround; board?: number }): void
export function brickStack(s: Sitework, options?: { x?: number; y?: number; z?: number; length?: number; width?: number; layers?: number; brick?: readonly [number, number, number] }): void
export function boardStack(s: Sitework, options?: { x?: number; y?: number; z?: number; length?: number; across?: number; layers?: number; board?: readonly [number, number] }): void
export function heap(s: Sitework, options?: { x?: number; z?: number; radius?: number; height?: number; material?: SiteMaterial; ground?: SiteGround; seed?: number }): void
export function derrick(s: Sitework, options?: { x?: number; y?: number; z?: number; height?: number; jib?: number; turn?: number; hook?: number; guy?: number; load?: boolean }): { hook: number[] }
/** Needs a browser canvas. */
export function createSiteMaterials(): Record<string, MeshStandardMaterial>
