import type {Unit} from './catalog'
export const previewFit=(role:Unit)=>({
  scale:role.vehicle?3.05:role.id==='march'?3.9:5.3,
  y:role.vehicle?270:role.id==='march'?372:356
})
