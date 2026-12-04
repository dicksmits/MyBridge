import './index.css';
import {createRoot} from 'react-dom/client';
import App from './App';
import {registerServiceWorker} from './utils/pwa';

createRoot(document.getElementById('root')!).render(<App />);

void registerServiceWorker();
