import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { seedFromString, setSeed } from './utils/random'

// Optional: reproduzierbarer Lauf über ?seed=… (Zahl oder beliebiger Text)
const seedParam = new URLSearchParams(window.location.search).get('seed')
if (seedParam) {
  setSeed(seedFromString(seedParam))
  console.info(`[Phase Six] Seed aktiv: ${seedParam}`)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
