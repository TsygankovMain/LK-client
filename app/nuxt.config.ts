export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  runtimeConfig: {
    sessionCookie: process.env.SESSION_COOKIE || 'cab_session',
    public: {
      // Bitrix24 Открытые линии.
      // olChatUrl — публичная страница ОЛ, встраивается iframe'ом на /support
      //   (развёрнутый чат во всю область). Override: env NUXT_PUBLIC_OL_CHAT_URL.
      // olWidgetSrc — плавающая кнопка-виджет (не используется; оставлено на будущее).
      olChatUrl: 'https://nfr-mainsoft.bitrix24.ru/online/partnerskiy-chat',
      olWidgetSrc: '',
    },
  },
  nitro: {
    preset: 'node-server',
    // Internal file-storage snapshot. `useStorage('data')` maps to the fs driver:
    // `/data` (a named Docker volume) in production, `./.data` in dev.
    storage: { data: { driver: 'fs', base: '/data' } },
    devStorage: { data: { driver: 'fs', base: './.data' } },
  },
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
