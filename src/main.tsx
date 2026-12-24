import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import '@fontsource/great-vibes/vietnamese-400.css'
import '@fontsource/great-vibes/latin-400.css'
import '@fontsource/playfair-display/vietnamese-400.css'
import '@fontsource/playfair-display/latin-400.css'
import '@fontsource/playfair-display/vietnamese-600.css'
import '@fontsource/playfair-display/latin-600.css'
import '@fontsource/playfair-display/vietnamese-700.css'
import '@fontsource/playfair-display/latin-700.css'
import '@fontsource/playfair-display/vietnamese-600-italic.css'
import '@fontsource/playfair-display/latin-600-italic.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-500.css'
import '@fontsource/be-vietnam-pro/latin-500.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-700.css'
import '@fontsource/be-vietnam-pro/latin-700.css'
import '@fontsource/baloo-2/vietnamese-700.css'
import '@fontsource/baloo-2/latin-700.css'
import '@fontsource/baloo-2/vietnamese-800.css'
import '@fontsource/baloo-2/latin-800.css'
import '@fontsource/mali/vietnamese-500.css'
import '@fontsource/mali/latin-500.css'
import '@fontsource/mali/vietnamese-600.css'
import '@fontsource/mali/latin-600.css'
import '@fontsource/mali/vietnamese-700.css'
import '@fontsource/mali/latin-700.css'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
)
