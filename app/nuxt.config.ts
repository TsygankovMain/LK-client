export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  runtimeConfig: {
    databaseUrl: process.env.DATABASE_URL,
    sessionCookie: process.env.SESSION_COOKIE || 'cab_session',
  },
  nitro: { preset: 'node-server' },
  devServer: { port: 3000 },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap' },
      ],
    },
  },
})
