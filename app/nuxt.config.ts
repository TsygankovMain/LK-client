export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  runtimeConfig: {
    databaseUrl: process.env.DATABASE_URL,
    sessionCookie: process.env.SESSION_COOKIE || 'cab_session',
  },
  nitro: { preset: 'node-server' },
  devServer: { port: 3000 },
})
