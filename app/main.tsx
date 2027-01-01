import { createRoot } from 'react-dom/client';
import Dashboard from '../components/dashboard';
import './globals.css';
import './ui.css';
import './analysis.css';
import './pages.css';
import './responsive.css';
import './insights.css';
import './activity.css';
import './home.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing dashboard container');
createRoot(root).render(<Dashboard initialSearch={window.location.search} />);
