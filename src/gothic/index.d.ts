import type { Vector3 } from 'three'
import type { FacadeMesh, Frame } from '../facade/index.js'

type Zone = string
/** Point on plan: x and z in metres. */
export type PlanPoint = readonly [number, number]
export type Plan = readonly PlanPoint[]
/** Point on a front: s along it, y up. */
export type FrontPoint = readonly [number, number]
export type Position = readonly [number, number, number]
/** Opening with its middle `s`, sill `y`, width and full height including the head. */
export interface GothicOpening { s: number; y: number; w: number; h: number; head?: string; rise?: number; n?: number }
export interface TraceryOptions { lights?: number; transoms?: readonly number[]; bar?: number; depth?: number; d?: number; zone?: Zone; glass?: Zone; inside?: Zone | null; light?: 'pointed' | 'ogee' | 'trefoil'; foils?: boolean | 'packed'; bead?: boolean }
export interface BattlementOptions { solid?: number; merlon?: number; width?: number; gap?: number; thickness?: number; d?: number; zone?: Zone; string?: boolean; pierced?: boolean }

export function rect(x0: number, z0: number, x1: number, z1: number): [number, number][]
export function ngon(cx: number, cz: number, half: number, n?: number, turn?: number): [number, number][]
export function sides(plan: Plan): Frame[]
export function offset(plan: Plan, d: number): [number, number][]
export function prism(mesh: FacadeMesh, frame: Frame, s0: number, s1: number, profile: readonly FrontPoint[], zone?: Zone): void
export function floor(mesh: FacadeMesh, plan: Plan, y: number, zone: Zone, options?: { up?: boolean; holes?: readonly Plan[] }): void
export function wall(mesh: FacadeMesh, frame: Frame, y0: number, y1: number, openings?: readonly GothicOpening[], options?: { zone?: Zone; s0?: number; s1?: number; reveal?: number; outline?: readonly FrontPoint[]; d?: number; revealZone?: Zone }): void
export function traceryWindow(mesh: FacadeMesh, frame: Frame, opening: GothicOpening, options?: TraceryOptions): void
export function window(mesh: FacadeMesh, frame: Frame, opening: GothicOpening, options?: TraceryOptions & { hood?: boolean; sill?: boolean; order?: boolean; label?: boolean }): void
export function labelMould(mesh: FacadeMesh, frame: Frame, opening: GothicOpening, options?: { zone?: Zone; width?: number; depth?: number; drop?: number }): void
export function battlement(mesh: FacadeMesh, frame: Frame, s0: number, s1: number, y: number, options?: BattlementOptions): void
export function crown(mesh: FacadeMesh, plan: Plan, y: number, options?: BattlementOptions & { profile?: readonly FrontPoint[] }): void
export function band(mesh: FacadeMesh, plan: Plan, y: number, options?: { depth?: number; height?: number; zone?: Zone }): void
export function plinth(mesh: FacadeMesh, plan: Plan, y: number, options?: { depth?: number; height?: number; zone?: Zone; closed?: boolean }): void
export function rake(mesh: FacadeMesh, frame: Frame, from: FrontPoint, to: FrontPoint, options?: { solid?: number; merlon?: number; pitch?: number; share?: number; thickness?: number; d?: number; zone?: Zone; back?: number }): void
export function crockets(mesh: FacadeMesh, frame: Frame, curve: readonly FrontPoint[], options?: { size?: number; pitch?: number; d?: number; zone?: Zone; skip?: number; from?: number; to?: number }): void
export function leafFinial(mesh: FacadeMesh, position: Position, height: number, zone?: Zone): void
export function pinnacle(mesh: FacadeMesh, position: Position, options?: { size?: number; shaft?: number; spire?: number; crocket?: number; rows?: number; turn?: number; zone?: Zone; panels?: boolean; sides?: number }): void
/** `stages` lists [top height, projection] from the ground up. */
export function buttress(mesh: FacadeMesh, frame: Frame, s: number, width: number, y0: number, stages: readonly FrontPoint[], options?: { zone?: Zone; slope?: number; back?: number; gablet?: boolean; flat?: boolean }): void
export function blindPanels(mesh: FacadeMesh, frame: Frame, s0: number, s1: number, y0: number, y1: number, options?: { count?: number; bar?: number; depth?: number; zone?: Zone; head?: string; loops?: readonly number[]; loop?: { y: number; w: number; h: number; head?: string } | null; field?: Zone; d?: number; glass?: Zone }): void
/** Returns the innermost opening and its depth `d`, ready for a door. */
export function portal(mesh: FacadeMesh, frame: Frame, opening: GothicOpening, options?: { orders?: number; step?: number; depth?: number; zone?: Zone; shaft?: number }): GothicOpening & { d: number }
export function oriel(mesh: FacadeMesh, plan: Plan, y0: number, y1: number, options?: { corbel?: number; windows?: ((side: number, frame: Frame) => readonly ({ o: GothicOpening } & TraceryOptions)[]) | null; parapet?: number; zone?: Zone; reach?: number; crownOptions?: BattlementOptions }): void
export function ogeeHood(mesh: FacadeMesh, frame: Frame, opening: GothicOpening, options?: { grow?: number; lift?: number; width?: number; depth?: number; crocket?: number; finial?: number; d?: number; zone?: Zone; field?: boolean }): void

export function facing(x: number, z: number, nx: number, nz: number, half: number): Frame
export function inward(plan: Plan): Frame[]
export function tudorArch(half: number, rise: number, options?: { haunch?: number; n?: number }): [number, number][]
export function archway(s: number, y: number, spring: number, curve: readonly FrontPoint[]): [number, number][]
export function archPath(s: number, y: number, spring: number, curve: readonly FrontPoint[], grow?: number): [number, number][]
/** `rolls` holds [distance from the opening, radius, depth] of every shaft. */
export function archMoulding(mesh: FacadeMesh, frame: Frame, s: number, y: number, spring: number, curve: readonly FrontPoint[], rolls: readonly Position[], options?: { zone?: Zone; caps?: boolean; base?: number }): void
export function rib(mesh: FacadeMesh, points: readonly Vector3[], width: number, depth: number, zone: Zone, up: Vector3 | ((point: Vector3, index: number) => Vector3)): void
/** Returns the curve of every rib. */
export function fan(mesh: FacadeMesh, foot: Vector3, ends: readonly Vector3[], options?: { sweep?: number; steps?: number; web?: Zone; zone?: Zone; width?: number; depth?: number; rings?: readonly number[]; ribs?: number; start?: number }): Vector3[][]
export function boss(mesh: FacadeMesh, position: Position, radius: number, zone?: Zone): void
export function timberTruss(mesh: FacadeMesh, frame: Frame, s: number, options?: { half?: number; foot?: number; plate?: number; ridge?: number; hammer?: number; collar?: number; thickness?: number; zone?: Zone }): void
export function pierced(mesh: FacadeMesh, frame: Frame, from: FrontPoint, to: FrontPoint, options?: { height?: number; count?: number; thickness?: number; zone?: Zone }): void
