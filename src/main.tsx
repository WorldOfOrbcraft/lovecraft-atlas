import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { preloadFirstPage, Shell } from './shell'
import '@dajiaohuang/orbcraft/styles/tokens.css'
import '@dajiaohuang/orbcraft/styles/base.css'
import '@dajiaohuang/orbcraft/styles/components.css'
import '@dajiaohuang/orbcraft/styles/ui.css'
import './style.css'

const start = () => createRoot(document.getElementById('root')!).render(<StrictMode><Shell /></StrictMode>)
preloadFirstPage().then(start, start)
