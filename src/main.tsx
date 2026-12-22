import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  return (
    <main style={{ maxWidth: '36rem', margin: '20vh auto', padding: '0 1.5rem', font: '1.1rem/1.5 Georgia, serif' }}>
      <h1>Muscle Memories</h1>
      <p>A card game that plays like a fighting game. The table is on its way.</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
