<template>
  <div class="login-page">
    <el-card class="login-card" shadow="never">
      <div class="login-header">
        <h1>帮我看看</h1>
        <p>{{ activeTab === 'admin' ? '管理员登录' : '运维管理员登录' }}</p>
      </div>

      <el-tabs v-model="activeTab" class="login-tabs" @tab-change="handleTabChange">
        <el-tab-pane label="管理员" name="admin" />
        <el-tab-pane label="运维" name="operator" />
      </el-tabs>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        size="large"
        @keyup.enter="handleLogin"
      >
        <el-form-item label="用户名" prop="username">
          <el-input
            v-model="form.username"
            :placeholder="activeTab === 'admin' ? '请输入管理员用户名' : '请输入运维账号 (yunwei001~005)'"
            prefix-icon="User"
          />
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            prefix-icon="Lock"
            show-password
          />
        </el-form-item>

        <el-form-item>
          <el-button
            type="primary"
            :loading="loading"
            style="width: 100%"
            @click="handleLogin"
          >
            {{ loading ? '登录中...' : '登 录' }}
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAdminStore } from '../../stores/admin'
import { useOperatorStore } from '../../stores/operator'
import { login as operatorLoginApi } from '../../api/operator'

const router = useRouter()
const adminStore = useAdminStore()
const operatorStore = useOperatorStore()

const formRef = ref(null)
const loading = ref(false)
const activeTab = ref('admin')

const form = reactive({
  username: '',
  password: '',
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

function handleTabChange() {
  form.username = ''
  form.password = ''
}

async function handleLogin() {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    if (activeTab.value === 'admin') {
      await adminStore.login(form.username, form.password)
    } else {
      await operatorStore.login(form.username, form.password)
    }
    ElMessage.success('登录成功')
    if (activeTab.value === 'operator') {
      router.push('/operator/dashboard')
    } else {
      router.push('/dashboard')
    }
  } catch (err) {
    // 错误已在拦截器中处理
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
}

.login-card {
  width: 400px;
  padding: 40px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
}

.login-header {
  text-align: center;
  margin-bottom: 20px;
}

.login-header h1 {
  margin: 0;
  font-size: 28px;
  color: #1a1a2e;
}

.login-header p {
  margin: 8px 0 0;
  font-size: 16px;
  color: #999;
}

.login-tabs {
  margin-bottom: 20px;
}

.login-tabs :deep(.el-tabs__item) {
  font-size: 14px;
}
</style>
