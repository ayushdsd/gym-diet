import Constants from 'expo-constants';

// Production API (Render free web service). Can be overridden with app.json "extra.apiUrl"
// or, for local testing, the EXPO_PUBLIC_API_URL environment variable.
const PRODUCTION_API_URL = 'https://gym-diet-api.onrender.com';

function getApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');

  const configuredApiUrl = Constants.expoConfig?.extra?.apiUrl;
  if (typeof configuredApiUrl === 'string' && configuredApiUrl) {
    return configuredApiUrl.replace(/\/$/, '');
  }
  return PRODUCTION_API_URL;
}

export const API_BASE_URL = getApiUrl();

/**
 * The free Render server sleeps after ~15 idle minutes and takes up to a minute to wake.
 * Ping it as soon as the app opens so it is usually awake by the time the user logs in.
 */
export function wakeServer(): void {
  fetch(`${API_BASE_URL}/health`).catch(() => {});
}
