import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './ui/styles/tokens.css';
import './ui/styles/motion.css';
import './ui/styles/card.css';
import './ui/styles/table.css';
import './ui/styles/decks.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
