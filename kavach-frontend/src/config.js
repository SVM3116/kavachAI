// Centralized configuration for the Kavach AI React frontend

// Always use relative paths ("") in production mode when served from Cloud Run
// to ensure API requests hit the same origin (no CORS or localhost issues).
// Fallback to http://localhost:8080 only during local development.

const customUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;

// Dynamically determine host so mobile devices accessing the Vite dev server over LAN
// (e.g. http://192.168.x.x:5173) can reach the FastAPI backend on port 8080.
const devHost = (typeof window !== 'undefined' && window.location && window.location.hostname)
  ? window.location.hostname
  : 'localhost';

export const API_BASE_URL = (import.meta.env.PROD || (customUrl && !customUrl.includes("localhost")))
  ? (customUrl && !customUrl.includes("localhost") ? customUrl : "")
  : `http://${devHost}:8080`;

