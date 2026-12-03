import { onBeforeUnmount, onMounted, watch } from 'vue';
import type { Ref } from 'vue';

export const useVisibleRefresh = (options: {
    refresh: () => unknown;
    canRefresh: () => boolean;
    lastAttemptAt: () => number;
    active?: Ref<boolean>;
    intervalMs?: number;
}) => {
    const intervalMs = options.intervalMs ?? 30_000;
    let interval: ReturnType<typeof setInterval> | undefined;

    const isActive = () => options.active?.value ?? true;

    const refreshVisible = () => {
        if (
            document.visibilityState === 'visible' &&
            isActive() &&
            options.canRefresh() &&
            Date.now() - options.lastAttemptAt() >= intervalMs
        )
            void options.refresh();
    };

    onMounted(() => {
        window.addEventListener('focus', refreshVisible);
        document.addEventListener('visibilitychange', refreshVisible);
        watch(
            isActive,
            (active) => {
                clearInterval(interval);
                if (active) interval = setInterval(refreshVisible, intervalMs);
            },
            { immediate: true },
        );
    });
    onBeforeUnmount(() => {
        clearInterval(interval);
        window.removeEventListener('focus', refreshVisible);
        document.removeEventListener('visibilitychange', refreshVisible);
    });
};
