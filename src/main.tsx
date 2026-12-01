import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/share-tech-mono/400.css'
import './index.css'
import { Root } from './Root'
import { seedNewRun } from './utils/seedRun'

seedNewRun()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
