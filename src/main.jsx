import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { LoyaltyProvider } from './hooks/LoyaltyProvider.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LoyaltyProvider>
      <App />
    </LoyaltyProvider>
  </StrictMode>,
)
