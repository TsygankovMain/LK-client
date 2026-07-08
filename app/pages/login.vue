<script setup lang="ts">
const login = ref('i.sokolov@vektor.ru')
const password = ref('demo12345')
const error = ref('')
async function submit() {
  error.value = ''
  try {
    await useApi()('/auth/login', { method: 'POST', body: { login: login.value, password: password.value } })
    await navigateTo('/')
  } catch (e: any) { error.value = e?.data?.statusMessage || 'Ошибка входа' }
}
</script>
<template>
  <div class="login-wrap">
    <form class="login-card" @submit.prevent="submit">
      <h1>Личный кабинет</h1>
      <label>Email или телефон</label>
      <input v-model="login" />
      <label>Пароль</label>
      <input v-model="password" type="password" />
      <button type="submit">Войти</button>
      <p v-if="error" class="err">{{ error }}</p>
      <p class="meta">Вход по паролю · 2FA — Phase 2</p>
    </form>
  </div>
</template>
