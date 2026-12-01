import { computed, reactive } from 'vue';
import { PERMISSIONS } from '@nexus/permissions';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { purchaseLookupService } from '../services/purchaseLookupService.js';
import { emptyPurchaseFilters } from '../purchaseForm.js';
import type { PurchaseResource } from '../purchase.js';

export const usePurchaseFilters = (
    resource: PurchaseResource,
    has: (permission: string) => boolean,
) => {
    const values = reactive(emptyPurchaseFilters());
    const canSuppliers = computed(() => has(PERMISSIONS.SUPPLIERS_READ));
    const canPersons = computed(() => has(PERMISSIONS.PERSONS_READ));
    const suppliers = useRemoteLookup(
        (search, page, signal) =>
            purchaseLookupService.list({ kind: 'suppliers', resource, search, page }, signal),
        canSuppliers,
    );
    const persons = useRemoteLookup(
        (search, page, signal) =>
            purchaseLookupService.list({ kind: 'persons', resource, search, page }, signal),
        canPersons,
    );

    const canItems = computed(() => has(PERMISSIONS.MATERIALS_READ));
    const items = useRemoteLookup(
        (search, page, signal) =>
            purchaseLookupService.list({ kind: 'items', resource, search, page }, signal),
        canItems,
    );

    const clear = () => {
        Object.assign(values, emptyPurchaseFilters());
        suppliers.updateSearch('');
        persons.updateSearch('');
        items.updateSearch('');
    };

    return { values, suppliers, persons, items, canSuppliers, canPersons, canItems, clear };
};
