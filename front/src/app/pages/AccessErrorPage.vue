<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { mdiCloudOffOutline, mdiLockOutline } from '@mdi/js';
import AppStatusPage from '../components/AppStatusPage.vue';
import { protectedDestination } from '../router/protectedDestination.js';
import { useVisibleRefresh } from '../../shared/composables/useVisibleRefresh.js';

defineProps<{ isUnavailable?: boolean }>();
const route = useRoute();
const router = useRouter();
const isChecking = ref(false);
const message = ref('');
const destination = computed(() => protectedDestination(router, route.query.returnTo));
const isSessionUnavailable = computed(() => route.name === 'session-unavailable');
let lastAttemptAt = Date.now();

const checkAccess = async () => {
    if (isChecking.value) return;

    isChecking.value = true;
    lastAttemptAt = Date.now();

    try {
        await router.replace(destination.value);
        if (router.currentRoute.value.name === 'session-unavailable')
            message.value = 'El servidor sigue sin estar disponible.';
        else if (router.currentRoute.value.name === 'forbidden')
            message.value = 'Tu cuenta todavía no tiene permiso para abrir este módulo.';
    } catch {
        message.value = 'No se pudo abrir el módulo. Vuelve a intentarlo.';
    } finally {
        isChecking.value = false;
    }
};

const canCheckConnection = () => navigator.onLine && !isChecking.value;

const onReconnected = () => {
    if (
        isSessionUnavailable.value &&
        document.visibilityState === 'visible' &&
        canCheckConnection()
    )
        void checkAccess();
};

useVisibleRefresh({
    active: isSessionUnavailable,
    refresh: checkAccess,
    canRefresh: canCheckConnection,
    lastAttemptAt: () => lastAttemptAt,
});
onMounted(() => window.addEventListener('online', onReconnected));
onBeforeUnmount(() => window.removeEventListener('online', onReconnected));
</script>

<template>
    <AppStatusPage
        :code="isUnavailable ? 'Conexión' : '403'"
        :icon="isUnavailable ? mdiCloudOffOutline : mdiLockOutline"
        :title="isUnavailable ? 'No se pudo comprobar la sesión' : 'Acceso no permitido'"
        :description="
            isUnavailable
                ? 'Nexus volverá a comprobar el acceso automáticamente. También puedes reintentar ahora.'
                : 'Tu cuenta no tiene permiso para abrir este módulo. Solicita acceso al responsable del sistema o inicia sesión con tu cuenta autorizada.'
        "
        :notice="message"
    >
        <template #actions>
            <button
                class="status-action status-action--primary"
                type="button"
                :disabled="isChecking"
                :aria-busy="isChecking"
                @click="checkAccess"
            >
                {{ isChecking ? 'Comprobando acceso…' : 'Volver a comprobar el acceso' }}
            </button>
            <RouterLink
                class="status-action"
                :to="{ name: 'login', query: { returnTo: destination } }"
            >
                Iniciar sesión
            </RouterLink>
        </template>
    </AppStatusPage>
</template>
