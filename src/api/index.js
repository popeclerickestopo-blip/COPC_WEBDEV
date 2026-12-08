import http from './http.js';
import local from './local.js';

// With VITE_API_URL set (see .env.api) the app talks to the Express server.
// Without it the app runs in demo mode on the browser's own copy of the sample data.
export const MODE = import.meta.env.VITE_API_URL ? 'api' : 'demo';
export const api = MODE === 'api' ? http : local;
