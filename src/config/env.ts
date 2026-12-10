export const ENV = {
  apiBaseUrl:
    process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ||
    'https://glucovisionbackend.vercel.app',
  firebase: {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() || '',
    authDomain:
      process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ||
      'glucowatch-58883.firebaseapp.com',
    projectId:
      process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() || 'glucowatch-58883',
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim() || '',
  },
};

export function isFirebaseConfigured(): boolean {
  const { apiKey, projectId, appId } = ENV.firebase;
  return Boolean(
    apiKey &&
      !apiKey.includes('your_web_api_key') &&
      projectId &&
      appId &&
      !appId.includes('your_web_app_id')
  );
}
