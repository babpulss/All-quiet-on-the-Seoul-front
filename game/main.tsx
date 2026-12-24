import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Campaign } from './campaign'
import type { Files } from '../art/units/sprites'

const files: Files = JSON.parse(document.getElementById('assets')!.textContent!)
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const client = new Campaign(files, reduced)
createRoot(document.getElementById('app')!).render(<App client={client} />)
