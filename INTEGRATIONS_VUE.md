# Vue 3 Integration Example - Advanced Liveness SDK

## Composable

```typescript
// composables/useLiveness.ts
import { ref, reactive, onMounted, onUnmounted } from 'vue';
import LivenessSDK from 'advanced-liveness-sdk';

export const useLiveness = (config: any = {}) => {
  const sdk = ref<typeof LivenessSDK | null>(null);
  const state = reactive({
    initialized: false,
    loading: false,
    error: null as string | null,
    result: null as any,
    progress: 0,
  });

  onMounted(async () => {
    try {
      sdk.value = new LivenessSDK({
        apiUrl: '/api/verify-liveness',
        uploadMode: 'direct',
        enableActiveMode: true,
        enableAntiSpoof: true,
        ...config,
      });

      sdk.value.on('progress', (event) => {
        state.progress = event.progress;
      });

      sdk.value.on('error', (error) => {
        state.error = error.message;
        state.loading = false;
      });

      sdk.value.on('success', (result) => {
        state.result = result;
        state.loading = false;
      });

      state.initialized = true;
    } catch (err: any) {
      state.error = err.message;
    }
  });

  onUnmounted(() => {
    if (sdk.value) {
      sdk.value.cleanup();
    }
  });

  const initialize = async (containerId: string) => {
    if (!sdk.value) throw new Error('SDK not initialized');
    const container = document.getElementById(containerId);
    if (!container) throw new Error('Container not found');
    await sdk.value.initialize(container);
  };

  const start = async () => {
    if (!sdk.value) throw new Error('SDK not initialized');
    state.loading = true;
    state.error = null;
    await sdk.value.start();
  };

  const reset = () => {
    state.loading = false;
    state.error = null;
    state.result = null;
    state.progress = 0;
  };

  return {
    sdk,
    state,
    initialize,
    start,
    reset,
  };
};
```

## Component - Options API

```vue
<!-- components/LivenessOptions.vue -->
<template>
  <div class="liveness-wrapper">
    <!-- Loading -->
    <div v-if="state.loading && !state.result" class="loading">
      <div class="spinner"></div>
      <p>Verifying... {{ state.progress }}%</p>
    </div>

    <!-- Error -->
    <div v-if="state.error" class="error">
      <p>{{ state.error }}</p>
      <button @click="handleRetry">Retry</button>
    </div>

    <!-- Camera -->
    <div
      v-if="state.initialized && !state.result && !state.error"
      id="liveness-container"
      class="liveness-container"
    ></div>

    <!-- Success -->
    <div v-if="state.result && state.result.success" class="success">
      <h2>Verification Successful</h2>
      <p>Score: {{ (state.result.livenessScore * 100).toFixed(0) }}%</p>
      <button @click="handleProceed">Continue</button>
    </div>

    <!-- Failed -->
    <div v-if="state.result && !state.result.success" class="failed">
      <h2>Verification Failed</h2>
      <button @click="handleRetry">Try Again</button>
    </div>
  </div>
</template>

<script>
import { useLiveness } from '../composables/useLiveness';

export default {
  setup() {
    const { state, initialize, start, reset } = useLiveness();

    const initializeLiveness = async () => {
      try {
        await initialize('liveness-container');
        await start();
      } catch (error) {
        console.error('Initialization failed:', error);
      }
    };

    const handleRetry = () => {
      reset();
      initializeLiveness();
    };

    const handleProceed = () => {
      window.location.href = '/verified';
    };

    return {
      state,
      handleRetry,
      handleProceed,
      initializeLiveness,
    };
  },

  mounted() {
    this.initializeLiveness();
  },
};
</script>

<style scoped>
.liveness-wrapper {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
  padding: 20px;
}

.liveness-container {
  width: 100%;
  height: 600px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 400px;
  background: #f9f9f9;
  border-radius: 8px;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #e0e0e0;
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error {
  padding: 20px;
  background: #fee;
  border: 1px solid #fcc;
  border-radius: 8px;
  color: #c33;
  margin: 20px 0;
}

.error button {
  margin-top: 10px;
  padding: 8px 16px;
  background: #c33;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.success {
  padding: 40px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 8px;
  text-align: center;
  color: #0369a1;
}

.success button {
  margin-top: 20px;
  padding: 10px 24px;
  background: #0369a1;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.failed {
  padding: 40px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  text-align: center;
  color: #dc2626;
}

.failed button {
  margin-top: 20px;
  padding: 10px 24px;
  background: #dc2626;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
</style>
```

## Component - Composition API

```vue
<!-- components/Liveness.vue -->
<template>
  <div class="liveness-wrapper">
    <div v-if="!state.result" class="camera-wrapper">
      <div
        id="liveness-container"
        class="liveness-container"
        :style="{ display: state.loading ? 'none' : 'block' }"
      ></div>
      <Transition name="fade">
        <div v-if="state.loading" class="loading">
          <div class="spinner"></div>
          <p>{{ state.progress }}% complete</p>
        </div>
      </Transition>
      <Transition name="fade">
        <div v-if="state.error" class="error">
          <p>{{ state.error }}</p>
          <button @click="retry">Retry</button>
        </div>
      </Transition>
    </div>

    <Transition name="fade">
      <div v-if="state.result" class="result">
        <div v-if="state.result.success" class="success">
          <h2>✓ Verified</h2>
          <p>Score: {{ (state.result.livenessScore * 100).toFixed(0) }}%</p>
        </div>
        <div v-else class="failed">
          <h2>✗ Failed</h2>
          <button @click="retry">Try Again</button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useLiveness } from '../composables/useLiveness';

const { state, initialize, start, reset } = useLiveness();

const initializeLiveness = async () => {
  try {
    await initialize('liveness-container');
    await start();
  } catch (error) {
    console.error('Error:', error);
  }
};

const retry = () => {
  reset();
  initializeLiveness();
};

onMounted(() => {
  initializeLiveness();
});
</script>

<style scoped>
.liveness-wrapper {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
}

.camera-wrapper {
  position: relative;
  width: 100%;
  height: 600px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.liveness-container {
  width: 100%;
  height: 100%;
}

.loading {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.8);
  color: white;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid rgba(255, 255, 255, 0.3);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: white;
  padding: 20px;
  border-radius: 8px;
  text-align: center;
  color: #c33;
}

.result {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.success {
  text-align: center;
  padding: 40px;
  background: #f0f9ff;
  border-radius: 8px;
  color: #0369a1;
}

.failed {
  text-align: center;
  padding: 40px;
  background: #fef2f2;
  border-radius: 8px;
  color: #dc2626;
}

.failed button {
  margin-top: 20px;
  padding: 10px 24px;
  background: #dc2626;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
```

## Store (Pinia)

```typescript
// stores/liveness.ts
import { defineStore } from 'pinia';
import { ref, reactive } from 'vue';
import LivenessSDK from 'advanced-liveness-sdk';

export const useLivenessStore = defineStore('liveness', () => {
  const sdk = ref<typeof LivenessSDK | null>(null);
  const state = reactive({
    initialized: false,
    loading: false,
    error: null as string | null,
    result: null as any,
  });

  const initSDK = async () => {
    sdk.value = new LivenessSDK({
      apiUrl: '/api/verify-liveness',
      uploadMode: 'direct',
    });

    sdk.value.on('error', (error) => {
      state.error = error.message;
    });

    sdk.value.on('success', (result) => {
      state.result = result;
    });

    state.initialized = true;
  };

  const initialize = async (containerId: string) => {
    if (!sdk.value) await initSDK();
    const container = document.getElementById(containerId);
    if (container) {
      await sdk.value!.initialize(container);
    }
  };

  const start = async () => {
    state.loading = true;
    if (sdk.value) {
      await sdk.value.start();
    }
    state.loading = false;
  };

  const reset = () => {
    state.loading = false;
    state.error = null;
    state.result = null;
  };

  return {
    sdk,
    state,
    initSDK,
    initialize,
    start,
    reset,
  };
});
```

## Router Integration

```typescript
// router/index.ts
import { createRouter, createWebHistory } from 'vue-router';
import { useLivenessStore } from '../stores/liveness';

const routes = [
  {
    path: '/liveness',
    component: () => import('../pages/Liveness.vue'),
  },
  {
    path: '/verified',
    component: () => import('../pages/Verified.vue'),
    meta: { requiresLiveness: true },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, from, next) => {
  if (to.meta.requiresLiveness) {
    const livenessStore = useLivenessStore();
    if (!livenessStore.state.result?.success) {
      next('/liveness');
    } else {
      next();
    }
  } else {
    next();
  }
});

export default router;
```
