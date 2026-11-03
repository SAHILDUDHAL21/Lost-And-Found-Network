import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Old-diary handwriting font (bundled locally, no CDN)
import '@fontsource/caveat/400.css'
import '@fontsource/caveat/700.css'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
