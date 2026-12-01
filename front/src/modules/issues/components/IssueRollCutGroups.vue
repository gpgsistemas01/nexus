<script setup lang="ts">
import { computed } from 'vue';
import { VSelect } from 'vuetify/components/VSelect';
import { roundTo } from '@nexus/numbers';
import { numberText } from '../../../shared/utils/formatNumbers.js';
import type { IssueDetail } from '../issue.js';

const props = defineProps<{ rows: IssueDetail[]; isDisabled: boolean }>();
const emit = defineEmits<{ assign: [id: string, group: number] }>();

const keyFor = (row: IssueDetail) => `${row.itemId}:${row.supplierId}`;

const groups = computed(() => {
    const summary = new Map<string, { row: IssueDetail; length: number }>();

    for (const row of props.rows) {
        const key = `${keyFor(row)}:${row.rollGroup}`;
        const current = summary.get(key);
        if (current) current.length = roundTo(current.length + row.quantity);
        else summary.set(key, { row, length: row.quantity });
    }

    return [...summary.values()];
});

const rollOptions = computed(() => {
    const byOffer = new Map<string, number[]>();

    for (const row of props.rows) {
        const key = keyFor(row);
        const assigned = byOffer.get(key);
        if (assigned) assigned.push(row.rollGroup ?? 1);
        else byOffer.set(key, [row.rollGroup ?? 1]);
    }

    return new Map(
        [...byOffer].map(([key, assigned]) => {
            const options = Array.from({ length: assigned.length }, (_, index) => index + 1);
            return [key, [...new Set([...options, ...assigned])].sort((a, b) => a - b)];
        }),
    );
});
</script>

<template>
    <section
        v-if="rows.length"
        aria-label="Rollos de origen"
        class="mt-4"
    >
        <h4>Rollos de origen</h4>
        <p>Asigne el mismo número a las tiras que se cortarán de un rollo.</p>
        <p>Al surtir, el sobrante de cada rollo ingresa al inventario de Mermas.</p>
        <VSelect
            v-for="(row, index) in rows"
            :key="row.id"
            :label="`Rollo de origen para tira ${index + 1} · ${row.name} (${numberText(row.quantity)} m)`"
            :items="rollOptions.get(keyFor(row))"
            :model-value="row.rollGroup"
            :disabled="isDisabled"
            @update:model-value="emit('assign', row.id, $event)"
        />
        <ul class="ml-4">
            <li
                v-for="{ row, length } in groups"
                :key="`${keyFor(row)}:${row.rollGroup}`"
            >
                {{ row.name }} · {{ row.supplierName }} · Rollo {{ row.rollGroup }}:
                {{ numberText(length) }} m de {{ numberText(row.rollLength) }} m.
                <strong v-if="length > (row.rollLength ?? 0)">
                    El corte supera el largo del rollo.
                </strong>
                <span v-else>
                    Sobrante: {{ numberText(row.base) }} ×
                    {{ numberText(roundTo((row.rollLength ?? 0) - length)) }} m.
                </span>
            </li>
        </ul>
    </section>
</template>
