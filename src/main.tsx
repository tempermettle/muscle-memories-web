import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './ui/styles/tokens.css';
import './ui/styles/motion.css';
import './ui/styles/card.css';
import './ui/styles/table.css';
import './ui/styles/decks.css';

// The built site keeps a copy of itself for playing offline. If the browser won't allow it, nothing else changes.
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
