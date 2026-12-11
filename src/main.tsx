import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { preloadFirstPage, Shell } from './shell'
import './style.css'

const start = () => createRoot(document.getElementById('root')!).render(<StrictMode><Shell /></StrictMode>)
preloadFirstPage().then(start, start)
