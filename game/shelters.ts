import type { ExitSite } from './training'
export const shelters = [
  { x: 7, y: 42 },
  { x: 113, y: 51 }
]
export function shelter(site: ExitSite) {
  return shelters[site === 0 ? 0 : 1]
}
