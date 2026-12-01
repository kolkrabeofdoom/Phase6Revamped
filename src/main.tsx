import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { seedFromString, setSeed } from './utils/random'

// Jeder Lauf hat einen Seed: aus ?seed=… (Zahl oder Text) oder zufällig erzeugt.
// So ist die Spiel-Zufallsquelle immer von Math.random (z. B. Audio-Rauschen) getrennt
// und jeder Lauf lässt sich über den Seed in der Charakterübersicht nachspielen.
const seedParam = new URLSearchParams(window.location.search).get('seed')
const seed = seedParam ? seedFromString(seedParam) : crypto.getRandomValues(new Uint32Array(1))[0]
setSeed(seed)
console.info(`[Phase Six] Seed: ${seed}`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
