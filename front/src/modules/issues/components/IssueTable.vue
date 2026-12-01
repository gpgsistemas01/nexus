<script setup lang="ts">
import { computed } from 'vue';
import { mdiEyeOutline } from '@mdi/js';
import type { DataTableHeader } from 'vuetify';
import ServerTable from '../../../shared/components/ServerTable.vue';
import TableAction from '../../../shared/components/TableAction.vue';
import { useTableQuery } from '../../../shared/composables/useTableQuery.js';
import type { IssueRow, IssueQuery } from '../issue.js';

const props = defineProps<{
    rows: IssueRow[];
    query: IssueQuery;
    total: number;
    isLoading: boolean;
    isReading: boolean;
    showDepartment: boolean;
}>();
const emit = defineEmits<{
    query: [changes: Partial<IssueQuery>];
    open: [row: IssueRow];
}>();
const headers = computed<DataTableHeader<IssueRow>[]>(() => [
    { title: 'Folio', key: 'referenceNumber', nowrap: true },
    { title: 'Solicitud', key: 'requestDate', nowrap: true },
    ...(props.showDepartment ? [{ title: 'Área', key: 'departmentName' }] : []),
    { title: 'Proyecto', key: 'projectNumber' },
    { title: 'Cliente', key: 'clientName' },
    { title: 'Estado surtido', key: 'fulfillmentStatus', sortable: false },
    { title: '', key: 'actions', sortable: false, headerProps: { 'aria-label': 'Consulta' } },
]);
const columns = {
    referenceNumber: 0,
    requestDate: 1,
    departmentName: 2,
    projectNumber: 3,
    clientName: 4,
};
const { sortBy, changesFromOptions } = useTableQuery(
    () => props.query,
    () => columns,
    'desc',
);

const dateText = (value: string) =>
    new Date(value).toLocaleString('es-MX', {
        timeZone: 'America/Mexico_City',
        dateStyle: 'short',
        timeStyle: 'short',
    });
</script>

<template>
    <ServerTable
        :headers="headers"
        :rows="rows"
        :total="total"
        :page="query.page"
        :page-size="query.length"
        :is-loading="isLoading"
        :sort-by="sortBy"
        must-sort
        @options="emit('query', changesFromOptions($event))"
    >
        <template #[`item.requestDate`]="{ item }">
            {{ item.requesterName }}
            <br />
            <small>{{ dateText(item.requestDate) }}</small>
        </template>
        <template #[`item.departmentName`]="{ item }">
            {{ item.externalIssueProviderName ?? item.departmentName }}
            <p v-if="item.externalIssueProviderName">
                <small>{{ item.departmentName }}</small>
            </p>
        </template>
        <template #[`item.fulfillmentStatus`]="{ item }">
            {{ item.fulfillmentStatus }}
            <p v-if="item.returnCondition">
                <small>{{ item.returnCondition }}</small>
            </p>
            <p v-if="item.historicalDelivery"><small>Regularizada por entrega histórica</small></p>
        </template>
        <template #[`item.actions`]="{ item }">
            <TableAction
                color="filter-clear"
                label="Consultar salida"
                :icon="`svg:${mdiEyeOutline}`"
                :is-disabled="isReading"
                @click="emit('open', item)"
            />
        </template>
    </ServerTable>
</template>
