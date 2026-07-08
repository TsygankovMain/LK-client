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
      <div class="login-logo">
        <div class="brand-badge">ЛК</div>
        <div>
          <div class="brand-name">Личный кабинет</div>
          <div class="brand-sub">агента / клиента</div>
        </div>
      </div>
      <div class="field">
        <label>Email или телефон</label>
        <input class="input" v-model="login" />
      </div>
      <div class="field">
        <label>Пароль</label>
        <input class="input" v-model="password" type="password" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">Войти</button>
      <p v-if="error" class="err">{{ error }}</p>
      <p class="login-meta">Вход по паролю · 2FA — Phase 2</p>
    </form>
  </div>
</template>
