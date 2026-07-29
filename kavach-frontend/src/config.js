// Centralized configuration for the Kavach AI React frontend

// Always use relative paths ("") in production mode when served from Cloud Run
// to ensure API requests hit the same origin (no CORS or localhost issues).
// Fallback to http://localhost:8080 only during local development.

const customUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;

export const API_BASE_URL = (import.meta.env.PROD || (customUrl && !customUrl.includes("localhost")))
  ? (customUrl && !customUrl.includes("localhost") ? customUrl : "")
  : "http://localhost:8080";
