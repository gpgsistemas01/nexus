import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), 'BACKEND_');
    const proxy = {
        // Sólo la API y la acción de cierre de sesión pertenecen a Express.
        '^/(api|cerrar-sesion)(/|$)': {
            target: env.BACKEND_PROXY_TARGET || 'http://127.0.0.1:3000',
            changeOrigin: true,
            ws: true,
        },
    };
    return {
        plugins: [vue()],
        // Prepara también los controles de las rutas diferidas para evitar que
        // Vite recargue la página al descubrirlos durante el primer login.
        optimizeDeps: {
            include: ['@mdi/js', 'vuetify/components/*', 'vuetify/directives/*'],
        },
        resolve: {
            alias: {
                '@nexus/purchase-statuses': fileURLToPath(
                    new URL(
                        '../back/src/shared/constants/goodsReceiptStatuses.js',
                        import.meta.url,
                    ),
                ),
                '@nexus/historical-deliveries': fileURLToPath(
                    new URL('../back/src/shared/constants/historicalDelivery.js', import.meta.url),
                ),
                '@nexus/inventory-imports': fileURLToPath(
                    new URL('../back/src/shared/constants/inventoryImport.js', import.meta.url),
                ),
                '@nexus/input-validation': fileURLToPath(
                    new URL('../back/src/shared/constants/inputValidation.js', import.meta.url),
                ),
                '@nexus/numbers': fileURLToPath(
                    new URL('../back/src/shared/utils/numberUtils.js', import.meta.url),
                ),
                '@nexus/piece-quantity': fileURLToPath(
                    new URL('../back/src/shared/inventory/pieceQuantity.js', import.meta.url),
                ),
                '@nexus/stock-quantity': fileURLToPath(
                    new URL('../back/src/shared/inventory/stockQuantity.js', import.meta.url),
                ),
                '@nexus/client-names': fileURLToPath(
                    new URL('../back/src/shared/utils/clientNames.js', import.meta.url),
                ),
                '@nexus/issue-header-rules': fileURLToPath(
                    new URL('../back/src/shared/inventory/issueHeaderRules.js', import.meta.url),
                ),
                '@nexus/issue-statuses': fileURLToPath(
                    new URL('../back/src/shared/constants/fulfillmentStatuses.js', import.meta.url),
                ),

                '@nexus/login-validation': fileURLToPath(
                    new URL('../back/src/shared/validation/loginValidation.js', import.meta.url),
                ),
                '@nexus/purchase-calculations': fileURLToPath(
                    new URL(
                        '../back/src/shared/inventory/goodsReceiptCalculations.js',
                        import.meta.url,
                    ),
                ),
                '@nexus/date-time': fileURLToPath(
                    new URL('../back/src/shared/utils/timeZone.js', import.meta.url),
                ),
                '@nexus/form-validation': fileURLToPath(
                    new URL('../back/src/shared/validation/validators.js', import.meta.url),
                ),
                '@nexus/waste-measurements': fileURLToPath(
                    new URL('../back/src/shared/inventory/wasteMeasurements.js', import.meta.url),
                ),
                '@nexus/catalogs': fileURLToPath(
                    new URL('../back/src/shared/constants/catalogs.js', import.meta.url),
                ),
                '@nexus/permissions': fileURLToPath(
                    new URL('../back/src/shared/constants/permissions.js', import.meta.url),
                ),
                '@nexus/api-success-codes': fileURLToPath(
                    new URL('../back/src/shared/constants/apiSuccessCodes.js', import.meta.url),
                ),
                '@nexus/api-messages': fileURLToPath(
                    new URL('../back/src/shared/messages/apiMessages.js', import.meta.url),
                ),
            },
        },
        server: { host: '0.0.0.0', port: 5173, strictPort: true, proxy },
        preview: { proxy },
    };
});
