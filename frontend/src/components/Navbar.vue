<template>
  <v-app-bar class="site-navbar" color="#151518" elevation="4">
    <template #prepend>
      <router-link class="navbar-brand" to="/">
        <span class="title">🎬 Filmi plakat</span>
      </router-link>
    </template>

    <v-spacer />
    <div class="nav-links">
      <router-link to="/">Filmid</router-link>
      <router-link to="/cinemas">Kinod</router-link>
      <router-link v-if="isLoggedIn" to="/my-tickets">Minu piletid</router-link>
      <router-link v-if="currentUser?.role === 'ADMIN'" to="/admin">Admin</router-link>
    </div>

    <div v-if="!isLoggedIn" class="auth-buttons">
      <v-btn color="primary" @click="openRegister">Регистрация</v-btn>
      <v-btn color="success" @click="openLogin">Вход</v-btn>
    </div>

    <div v-else class="user-menu">
      <span class="user-email">{{ currentUser?.email }}</span>
      <v-btn color="error" @click="logout">Выход</v-btn>
    </div>
  </v-app-bar>

  <RegisterModal v-model="showRegister" @close="showRegister = false" @success="handleRegisterSuccess" />
  <LoginModal v-model="showLogin" @close="showLogin = false" @success="handleLoginSuccess" />
</template>

<script setup>
  import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
  import LoginModal from './LoginModal.vue'
  import RegisterModal from './RegisterModal.vue'

  const showRegister = ref(false)
  const showLogin = ref(false)
  const currentUser = ref(null)

  const isLoggedIn = computed(() => !!currentUser.value)

  function openRegister () {
    showRegister.value = true
  }

  function openLogin () {
    showLogin.value = true
  }

  function handleRegisterSuccess () {
    // После регистрации можно открыть логин
    showRegister.value = false
    showLogin.value = true
  }

  function handleLoginSuccess (data) {
    currentUser.value = data.user
    showLogin.value = false
    window.dispatchEvent(new Event('kino:auth-changed'))
  }

  function showLoginModal () {
    showLogin.value = true
  }

  function logout () {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    currentUser.value = null
    window.dispatchEvent(new Event('kino:auth-changed'))
  }

  // При загрузке компонента проверяем, авторизован ли пользователь
  onMounted(() => {
    window.addEventListener('kino:open-login', showLoginModal)
    const user = localStorage.getItem('user')
    if (user) {
      try {
        currentUser.value = JSON.parse(user)
      } catch (error) {
        console.error(error)
      }
    }
  })

  onBeforeUnmount(() => {
    window.removeEventListener('kino:open-login', showLoginModal)
  })
</script>

<style scoped>
.site-navbar { color: #fff; }
.nav-links { display:flex; gap:18px; margin-right:18px; }
.nav-links a { color:#f0f0f0; text-decoration:none; font-weight:700; }
.navbar-brand {
  text-decoration: none;
  color: white;
}

.title {
  font-size: 20px;
  font-weight: bold;
  color: #e50914;
}

.auth-buttons {
  display: flex;
  gap: 10px;
}

.user-menu {
  display: flex;
  align-items: center;
  gap: 15px;
}

.user-email {
  color: white;
  margin-right: 10px;
}
</style>
