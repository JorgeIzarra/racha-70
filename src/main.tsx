import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { initMusic } from './ui/music';
import './ui/styles.css';

initMusic();
createRoot(document.getElementById('root')!).render(<App />);
