import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { login as loginApi } from '../api/operator'

export const useOperatorStore = defineStore('operator', () => {
  const token = ref(localStorage.getItem('operator_token') || '')
  const operatorInfo = ref(JSON.parse(localStorage.getItem('operator_info') || 'null'))

  const isLoggedIn = computed(() => !!token.value)

  async function login(username, password) {
    const res = await loginApi({ username, password })
    token.value = res.data.token
    operatorInfo.value = res.data.operator
    localStorage.setItem('operator_token', res.data.token)
    localStorage.setItem('operator_info', JSON.stringify(res.data.operator))
  }

  function logout() {
    token.value = ''
    operatorInfo.value = null
    localStorage.removeItem('operator_token')
    localStorage.removeItem('operator_info')
  }

  return { token, operatorInfo, isLoggedIn, login, logout }
})
