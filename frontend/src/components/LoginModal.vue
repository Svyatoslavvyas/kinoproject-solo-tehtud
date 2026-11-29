<template>
  <v-dialog v-model="isOpen" max-width="500">
    <v-card>
      <v-card-title>Вход</v-card-title>
      <v-card-text>
        <v-form @submit.prevent="login">
          <v-text-field
            v-model="form.email"
            :error-messages="errors.email"
            label="Email"
            required
            type="email"
          />

          <v-text-field
            v-model="form.password"
            :error-messages="errors.password"
            label="Пароль"
            required
            type="password"
          />

          <v-alert v-if="errors.general" class="mt-4" type="error">
            {{ errors.general }}
          </v-alert>

          <v-alert v-if="successMessage" class="mt-4" type="success">
            {{ successMessage }}
          </v-alert>

          <div class="d-flex gap-3 mt-6">
            <v-btn color="red" @click="closeModal">Отмена</v-btn>
            <v-btn color="primary" :loading="loading" type="submit">
              Вход
            </v-btn>
          </div>
        </v-form>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup>
  import { ref, watch } from 'vue'
  import { API_URL } from '@/config'

  const emit = defineEmits(['close', 'success', 'update:modelValue'])
  const props = defineProps({
    modelValue: Boolean,
  })

  const isOpen = ref(props.modelValue)

  watch(() => props.modelValue, newVal => {
    isOpen.value = newVal
  })
  const loading = ref(false)
  const successMessage = ref('')

  const form = ref({
    email: '',
    password: '',
  })

  const errors = ref({
    email: '',
    password: '',
    general: '',
  })

  function closeModal () {
    isOpen.value = false
    emit('close')
    resetForm()
  }

  function resetForm () {
    form.value = {
      email: '',
      password: '',
    }
    errors.value = {
      email: '',
      password: '',
      general: '',
    }
    successMessage.value = ''
  }

  function validateForm () {
    errors.value = {
      email: '',
      password: '',
      general: '',
    }

    if (!form.value.email) {
      errors.value.email = 'Email обязателен'
      return false
    }

    if (!form.value.password) {
      errors.value.password = 'Пароль обязателен'
      return false
    }

    return true
  }

  async function login () {
    if (!validateForm()) return

    loading.value = true
    errors.value.general = ''

    try {
      const response = await fetch(`${API_URL}/users/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: form.value.email,
          password: form.value.password,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        errors.value.general = data.error || 'Ошибка при входе'
        return
      }

      const data = await response.json()

      // Сохраняем токен в localStorage
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))

      successMessage.value = 'Вход успешен!'
      emit('success', data)
      setTimeout(() => {
        closeModal()
      }, 1500)
    } catch (error) {
      errors.value.general = 'Ошибка сети: ' + error.message
      console.error(error)
    } finally {
      loading.value = false
    }
  }
</script>

<style scoped>
.gap-3 {
  gap: 12px;
}
</style>
