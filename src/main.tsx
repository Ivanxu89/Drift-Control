import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { preloadCarSprites } from './game/carSprites';

preloadCarSprites();

createRoot(document.getElementById('root')!).render(<App />);
