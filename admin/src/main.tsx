import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './admin.css'
import '../../src/styles/kaos-global-form.css'
import { AdminApp } from './AdminApp'

createRoot(document.getElementById('admin-root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
)
