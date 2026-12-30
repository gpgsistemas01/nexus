# Contratos TypeScript: issues

Generado con `npm run docs:generate`. No editar manualmente.

[Alcance y notación](index.md#alcance-y-notación).

## HistoricalDeliveryDialog.defineProps

**Fuente:** [src/modules/issues/components/HistoricalDeliveryDialog.vue](../../../../../src/modules/issues/components/HistoricalDeliveryDialog.vue) · línea 18, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `values` | `values: { reason: string; declaredDelivered: boolean; };` |
| `preview` | `preview: HistoricalDeliveryPreview \| null;` |
| `receipt` | `receipt: HistoricalDeliveryReceipt \| null;` |
| `selected` | `selected: string[];` |
| `isWorking` | `isWorking: boolean;` |
| `recoveryRequired` | `recoveryRequired: boolean;` |
| `canConfirm` | `canConfirm: boolean;` |
| `error` | `error: string;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [HistoricalDeliveryPreview](../../../../../src/modules/issues/historicalDelivery.ts) | `preview` |
| association | [HistoricalDeliveryReceipt](../../../../../src/modules/issues/historicalDelivery.ts) | `receipt` |

## HistoricalDeliveryDialog.defineEmits

**Fuente:** [src/modules/issues/components/HistoricalDeliveryDialog.vue](../../../../../src/modules/issues/components/HistoricalDeliveryDialog.vue) · línea 31, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `update` | `update: [field: 'reason', value: string];` |
| `declare` | `declare: [value: boolean];` |
| `select` | `select: [id: string];` |
| `selectPage` | `selectPage: [selected: boolean];` |
| `load` | `load: [page?: number];` |
| `confirm` | `confirm: [];` |
| `recover` | `recover: [];` |
| `close` | `close: [];` |

## IssueDetailsTable.defineProps

**Fuente:** [src/modules/issues/components/IssueDetailsTable.vue](../../../../../src/modules/issues/components/IssueDetailsTable.vue) · línea 33, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `rows` | `rows: IssueDetail[];` |
| `showSku` | `showSku: boolean;` |
| `mode` | `mode: IssueMode;` |
| `resource` | `resource: IssueResource;` |
| `isDisabled` | `isDisabled: boolean;` |
| `canReadCosts` | `canReadCosts: boolean;` |
| `isHistorical` | `isHistorical: boolean;` |
| `canReturnDetails` | `canReturnDetails: boolean;` |
| `captureInitialProject` | `captureInitialProject: boolean;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `rows` |
| dependency | [IssueMode](../../../../../src/modules/issues/issue.ts) | `mode` |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |

## IssueDetailsTable.defineEmits

**Fuente:** [src/modules/issues/components/IssueDetailsTable.vue](../../../../../src/modules/issues/components/IssueDetailsTable.vue) · línea 44, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `remove` | `remove: [id: string];` |
| `supply` | `supply: [id: string, changes: IssueSupplyChanges];` |
| `return` | `return: [row: IssueDetail];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueSupplyChanges](../../../../../src/modules/issues/issue.ts) | `supply` |
| dependency | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `return` |

## IssueEditor.defineProps

**Fuente:** [src/modules/issues/components/IssueEditor.vue](../../../../../src/modules/issues/components/IssueEditor.vue) · línea 27, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `historicalDelivery` | `historicalDelivery?: HistoricalDeliveryEvidence;` |
| `title` | `title: string;` |
| `showSku` | `showSku: boolean;` |
| `values` | `values: IssueValues;` |
| `errors` | `errors: Partial<Record<IssueField, string>>;` |
| `message` | `message: string;` |
| `isSubmitting` | `isSubmitting: boolean;` |
| `isConflicted` | `isConflicted: boolean;` |
| `canEditHeader` | `canEditHeader: boolean;` |
| `canEditDetails` | `canEditDetails: boolean;` |
| `canReturnDetails` | `canReturnDetails: boolean;` |
| `mode` | `mode: IssueMode;` |
| `resource` | `resource: IssueResource;` |
| `selects` | `selects: IssueHeaderSelect[];` |
| `canChooseRequesterType` | `canChooseRequesterType: boolean;` |
| `canCreateClient` | `canCreateClient: boolean;` |
| `canReadCosts` | `canReadCosts: boolean;` |
| `canSupplyOnCreate` | `canSupplyOnCreate: boolean;` |
| `willSupplyOnCreate` | `willSupplyOnCreate: boolean;` |
| `supplyImmediately` | `supplyImmediately: boolean;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [HistoricalDeliveryEvidence](../../../../../src/modules/issues/historicalDelivery.ts) | `historicalDelivery` |
| association | [IssueValues](../../../../../src/modules/issues/issue.ts) | `values` |
| dependency | [IssueField](../../../../../src/modules/issues/issue.ts) | `errors` |
| dependency | [IssueMode](../../../../../src/modules/issues/issue.ts) | `mode` |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |
| association | [IssueHeaderSelect](../../../../../src/modules/issues/issue.ts) | `selects` |

## IssueEditor.defineEmits

**Fuente:** [src/modules/issues/components/IssueEditor.vue](../../../../../src/modules/issues/components/IssueEditor.vue) · línea 49, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `update` | `update: [field: IssueField, value: string \| IssueDetail[]];` |
| `blur` | `blur: [field: IssueField];` |
| `search` | `search: [kind: IssueHeaderSelect['kind'], value: string];` |
| `more` | `more: [kind: IssueHeaderSelect['kind']];` |
| `retry` | `retry: [kind: IssueHeaderSelect['kind']];` |
| `remove` | `remove: [id: string];` |
| `supply` | `supply: [id: string, changes: IssueSupplyChanges];` |
| `return` | `return: [detail: IssueDetail];` |
| `update:supplyImmediately` | `'update:supplyImmediately': [value: boolean];` |
| `submit` | `submit: [];` |
| `close` | `close: [];` |
| `reload` | `reload: [];` |
| `createClient` | `createClient: [search: string];` |
| `createExternal` | `createExternal: [search: string];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueField](../../../../../src/modules/issues/issue.ts) | `update` |
| dependency | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `update` |
| dependency | [IssueField](../../../../../src/modules/issues/issue.ts) | `blur` |
| dependency | [IssueHeaderSelect](../../../../../src/modules/issues/issue.ts) | `search` |
| dependency | [IssueHeaderSelect](../../../../../src/modules/issues/issue.ts) | `more` |
| dependency | [IssueHeaderSelect](../../../../../src/modules/issues/issue.ts) | `retry` |
| dependency | [IssueSupplyChanges](../../../../../src/modules/issues/issue.ts) | `supply` |
| dependency | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `return` |

## IssueFilters.defineProps

**Fuente:** [src/modules/issues/components/IssueFilters.vue](../../../../../src/modules/issues/components/IssueFilters.vue) · línea 11, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `values` | `values: IssueFilters;` |
| `selects` | `selects: IssueFilterSelect[];` |
| `isLoading` | `isLoading: boolean;` |
| `isDepartmentLocked` | `isDepartmentLocked: boolean;` |
| `error` | `error: string;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [IssueFilters](../../../../../src/modules/issues/issue.ts) | `values` |
| association | [IssueFilterSelect](../../../../../src/modules/issues/issue.ts) | `selects` |

## IssueFilters.defineEmits

**Fuente:** [src/modules/issues/components/IssueFilters.vue](../../../../../src/modules/issues/components/IssueFilters.vue) · línea 18, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `update` | `update: [field: keyof IssueFilters, value: string];` |
| `apply` | `apply: [];` |
| `clear` | `clear: [];` |
| `refresh` | `refresh: [];` |
| `searchOptions` | `searchOptions: [kind: IssueFilterSelect['kind'], value: string];` |
| `more` | `more: [kind: IssueFilterSelect['kind']];` |
| `retry` | `retry: [kind: IssueFilterSelect['kind']];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueFilters](../../../../../src/modules/issues/issue.ts) | `update` |
| dependency | [IssueFilterSelect](../../../../../src/modules/issues/issue.ts) | `searchOptions` |
| dependency | [IssueFilterSelect](../../../../../src/modules/issues/issue.ts) | `more` |
| dependency | [IssueFilterSelect](../../../../../src/modules/issues/issue.ts) | `retry` |

## IssueLineEntryForm.defineProps

**Fuente:** [src/modules/issues/components/IssueLineEntryForm.vue](../../../../../src/modules/issues/components/IssueLineEntryForm.vue) · línea 15, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `columns` | `columns: string[];` |
| `label` | `label: string;` |
| `values` | `values: { itemId: string; quantity: string };` |
| `errors` | `errors: Partial<Record<'itemId' \| 'quantity', string>>;` |
| `state` | `state: LookupState;` |
| `selected` | `selected?: LookupItem;` |
| `presentation` | `presentation: string;` |
| `isDisabled` | `isDisabled: boolean;` |
| `isReadingCode` | `isReadingCode: boolean;` |
| `minimum` | `minimum: string;` |
| `isRoll` | `isRoll: boolean;` |
| `isStrip` | `isStrip: boolean;` |
| `directUnit` | `directUnit: string;` |
| `showMode` | `showMode: boolean;` |
| `modeSelected` | `modeSelected: boolean;` |
| `canEnterQuantity` | `canEnterQuantity: boolean;` |
| `rollBase` | `rollBase: number;` |
| `rollLength` | `rollLength: number;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [LookupState](../../../../../src/shared/lookup.ts) | `state` |
| association | [LookupItem](../../../../../src/shared/lookup.ts) | `selected` |

## IssueLineEntryForm.defineEmits

**Fuente:** [src/modules/issues/components/IssueLineEntryForm.vue](../../../../../src/modules/issues/components/IssueLineEntryForm.vue) · línea 35, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `update` | `update: [field: 'itemId' \| 'quantity', value: string];` |
| `search` | `search: [value: string, opened?: boolean];` |
| `menu` | `menu: [isOpen: boolean];` |
| `more` | `more: [];` |
| `retry` | `retry: [];` |
| `add` | `add: [];` |
| `mode` | `mode: [value: boolean];` |

## IssueReturnForm.defineProps

**Fuente:** [src/modules/issues/components/IssueReturnForm.vue](../../../../../src/modules/issues/components/IssueReturnForm.vue) · línea 12, columna 13. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `context` | `context: string;` |
| `eyebrow` | `eyebrow: string;` |
| `presentation` | `presentation: string;` |
| `supplied` | `supplied: number;` |
| `returned` | `returned: number;` |
| `available` | `available: number;` |
| `values` | `values: { returnQuantity: string; observations: string };` |
| `errors` | `errors: Partial<Record<'returnQuantity' \| 'observations', string>>;` |
| `message` | `message: string;` |
| `isSubmitting` | `isSubmitting: boolean;` |
| `isConflicted` | `isConflicted: boolean;` |
| `isHistorical` | `isHistorical?: boolean;` |
| `physicalReturnConfirmed` | `physicalReturnConfirmed?: boolean;` |
| `physicalReturnError` | `physicalReturnError?: string;` |
| `sources` | `sources: IssueReturnSource[];` |
| `sourceMovementDetailId` | `sourceMovementDetailId: string;` |
| `sourceError` | `sourceError?: string;` |
| `isStrip` | `isStrip?: boolean;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [IssueReturnSource](../../../../../src/modules/issues/composables/useIssueReturn.ts) | `sources` |

## IssueReturnForm.defineEmits

**Fuente:** [src/modules/issues/components/IssueReturnForm.vue](../../../../../src/modules/issues/components/IssueReturnForm.vue) · línea 32, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `update` | `update: [field: 'returnQuantity' \| 'observations', value: string];` |
| `blur` | `blur: [field: 'returnQuantity' \| 'observations'];` |
| `submit` | `submit: [];` |
| `close` | `close: [];` |
| `reload` | `reload: [];` |
| `confirmPhysicalReturn` | `confirmPhysicalReturn: [value: boolean];` |
| `selectSource` | `selectSource: [id: string];` |

## IssueRollCutGroups.defineProps

**Fuente:** [src/modules/issues/components/IssueRollCutGroups.vue](../../../../../src/modules/issues/components/IssueRollCutGroups.vue) · línea 8, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `rows` | `rows: IssueDetail[];` |
| `isDisabled` | `isDisabled: boolean` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `rows` |

## IssueRollCutGroups.defineEmits

**Fuente:** [src/modules/issues/components/IssueRollCutGroups.vue](../../../../../src/modules/issues/components/IssueRollCutGroups.vue) · línea 9, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `assign` | `assign: [id: string, group: number]` |

## IssueSupplyField.defineProps

**Fuente:** [src/modules/issues/components/IssueSupplyField.vue](../../../../../src/modules/issues/components/IssueSupplyField.vue) · línea 11, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `field` | `field: 'quantityToSupply' \| 'projectConvertedQuantity' \| 'supply';` |
| `item` | `item: IssueDetail;` |
| `isDisabled` | `isDisabled: boolean;` |
| `isInitial` | `isInitial?: boolean;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `item` |

## IssueSupplyField.defineEmits

**Fuente:** [src/modules/issues/components/IssueSupplyField.vue](../../../../../src/modules/issues/components/IssueSupplyField.vue) · línea 17, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `supply` | `supply: [changes: IssueSupplyChanges]` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueSupplyChanges](../../../../../src/modules/issues/issue.ts) | `supply` |

## IssueTable.defineProps

**Fuente:** [src/modules/issues/components/IssueTable.vue](../../../../../src/modules/issues/components/IssueTable.vue) · línea 10, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `rows` | `rows: IssueRow[];` |
| `query` | `query: IssueQuery;` |
| `total` | `total: number;` |
| `isLoading` | `isLoading: boolean;` |
| `isReading` | `isReading: boolean;` |
| `showDepartment` | `showDepartment: boolean;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [IssueRow](../../../../../src/modules/issues/issue.ts) | `rows` |
| dependency | [IssueQuery](../../../../../src/modules/issues/issue.ts) | `query` |

## IssueTable.defineEmits

**Fuente:** [src/modules/issues/components/IssueTable.vue](../../../../../src/modules/issues/components/IssueTable.vue) · línea 18, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `query` | `query: [changes: Partial<IssueQuery>];` |
| `open` | `open: [row: IssueRow];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueQuery](../../../../../src/modules/issues/issue.ts) | `query` |
| dependency | [IssueRow](../../../../../src/modules/issues/issue.ts) | `open` |

## ReadTarget

**Fuente:** [src/modules/issues/composables/useIssueActions.ts](../../../../../src/modules/issues/composables/useIssueActions.ts) · línea 33, columna 5. **Declaración:** type.

| Miembro | Firma completa |
| --- | --- |
| `row` | `row: IssueRow;` |
| `mode` | `mode: IssueOpenMode;` |
| `afterReturn` | `afterReturn?: boolean` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [IssueRow](../../../../../src/modules/issues/issue.ts) | `row` |
| dependency | [IssueOpenMode](../../../../../src/modules/issues/issue.ts) | `mode` |

## IssueReturnSource

**Fuente:** [src/modules/issues/composables/useIssueReturn.ts](../../../../../src/modules/issues/composables/useIssueReturn.ts) · línea 14, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `id` | `id: string;` |
| `date` | `date: string \| null;` |
| `quantity` | `quantity: number;` |

## HistoricalDeliveryCandidate

**Fuente:** [src/modules/issues/historicalDelivery.ts](../../../../../src/modules/issues/historicalDelivery.ts) · línea 3, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `id` | `id: string;` |
| `revision` | `revision: string;` |
| `referenceNumber` | `referenceNumber: string;` |
| `requestDate` | `requestDate: string;` |
| `departmentName` | `departmentName: string;` |
| `projectNumber` | `projectNumber: string;` |
| `details` | `details: { id: string; name: string; quantity: number; suppliedQuantity: number; returnedQuantity: number; pendingQuantity: number; }[];` |

## HistoricalDeliveryPreview

**Fuente:** [src/modules/issues/historicalDelivery.ts](../../../../../src/modules/issues/historicalDelivery.ts) · línea 19, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `resource` | `resource: IssueResource;` |
| `cutoffDate` | `cutoffDate: string;` |
| `page` | `page: number;` |
| `total` | `total: number;` |
| `hasMore` | `hasMore: boolean;` |
| `documents` | `documents: HistoricalDeliveryCandidate[];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |
| association | [HistoricalDeliveryCandidate](../../../../../src/modules/issues/historicalDelivery.ts) | `documents` |

## HistoricalDeliveryCommand

**Fuente:** [src/modules/issues/historicalDelivery.ts](../../../../../src/modules/issues/historicalDelivery.ts) · línea 27, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `operationId` | `operationId: string;` |
| `cutoffDate` | `cutoffDate: string;` |
| `deliveredAt` | `deliveredAt: string \| null;` |
| `reason` | `reason: string;` |
| `declaredDelivered` | `declaredDelivered: true;` |
| `documents` | `documents: { id: string; revision: string }[];` |

## HistoricalDeliveryReceipt

**Fuente:** [src/modules/issues/historicalDelivery.ts](../../../../../src/modules/issues/historicalDelivery.ts) · línea 35, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `id` | `id: string;` |
| `resource` | `resource: IssueResource;` |
| `documents` | `documents: { id: string; referenceNumber: string }[];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |

## HistoricalDeliveryEvidence

**Fuente:** [src/modules/issues/historicalDelivery.ts](../../../../../src/modules/issues/historicalDelivery.ts) · línea 40, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `id` | `id: string;` |
| `reason` | `reason: string;` |
| `cutoffDate` | `cutoffDate: string;` |
| `deliveredAt` | `deliveredAt: string \| null;` |
| `createdAt` | `createdAt: string;` |
| `user` | `user: { name: string } \| null;` |

## IssueReturnCondition

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 6, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
(typeof ISSUE_RETURN_CONDITIONS)[keyof typeof ISSUE_RETURN_CONDITIONS]
```

## IssueResource

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 9, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
'materials' | 'consumables' | 'wastes'
```

## IssueMode

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 10, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
'create' | 'edit' | 'header' | 'append' | 'view' | 'supply' | 'return'
```

## IssueRequesterType

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 11, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
'internal' | 'external'
```

## IssueRow

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 12, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `historicalDelivery` | `historicalDelivery?: HistoricalDeliveryEvidence;` |
| `id` | `id: string;` |
| `referenceNumber` | `referenceNumber: string;` |
| `requestDate` | `requestDate: string;` |
| `requesterId` | `requesterId: string;` |
| `requesterName` | `requesterName: string;` |
| `externalIssueProviderId` | `externalIssueProviderId?: string;` |
| `externalIssueProviderName` | `externalIssueProviderName?: string;` |
| `historicalExternalContactName` | `historicalExternalContactName?: string;` |
| `advisorId` | `advisorId: string;` |
| `advisorName` | `advisorName: string;` |
| `clientId` | `clientId: string;` |
| `clientName` | `clientName: string;` |
| `departmentId` | `departmentId: string;` |
| `departmentName` | `departmentName: string;` |
| `projectNumber` | `projectNumber: string;` |
| `observations` | `observations: string;` |
| `status` | `status: string;` |
| `fulfillmentStatus` | `fulfillmentStatus: string;` |
| `returnCondition` | `returnCondition?: IssueReturnCondition;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [HistoricalDeliveryEvidence](../../../../../src/modules/issues/historicalDelivery.ts) | `historicalDelivery` |
| dependency | [IssueReturnCondition](../../../../../src/modules/issues/issue.ts) | `returnCondition` |

## IssueDetail

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 34, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `sku` | `sku?: string;` |
| `id` | `id: string;` |
| `itemId` | `itemId: string;` |
| `supplierId` | `supplierId: string;` |
| `supplierName` | `supplierName?: string;` |
| `name` | `name: string;` |
| `base` | `base: number \| null;` |
| `height` | `height: number \| null;` |
| `presentation` | `presentation: string;` |
| `unitMeasure` | `unitMeasure: string;` |
| `quantity` | `quantity: number;` |
| `rollGroup` | `rollGroup?: number;` |
| `rollLength` | `rollLength?: number;` |
| `convertedQuantity` | `convertedQuantity: number;` |
| `suppliedQuantity` | `suppliedQuantity: number;` |
| `quantityToSupply` | `quantityToSupply: string;` |
| `returnedQuantity` | `returnedQuantity: number;` |
| `maxUnitCost` | `maxUnitCost: number \| null;` |
| `deliveredAmount` | `deliveredAmount?: number;` |
| `projectConvertedQuantity` | `projectConvertedQuantity: string;` |
| `convertedQuantityDifference` | `convertedQuantityDifference?: number;` |
| `isSupplied` | `isSupplied: boolean;` |
| `isOriginallySupplied` | `isOriginallySupplied: boolean;` |
| `isCanceled` | `isCanceled: boolean;` |
| `fulfillmentStatus` | `fulfillmentStatus?: string;` |

## IssueSupplyChanges

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 61, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
Partial<
    Pick<IssueDetail, 'isSupplied' | 'quantityToSupply' | 'projectConvertedQuantity' | 'rollGroup'>
>
```

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `type` |

## IssueDocument

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 64, columna 1. **Declaración:** interface.

**Extensión/implementación:** `extends IssueRow`.

| Miembro | Firma completa |
| --- | --- |
| `updatedAt` | `updatedAt: string;` |
| `details` | `details: IssueDetail[];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| inheritance | [IssueRow](../../../../../src/modules/issues/issue.ts) | `extends` |
| association | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `details` |

## IssueValues

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 68, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `requesterType` | `requesterType: IssueRequesterType;` |
| `externalIssueProviderId` | `externalIssueProviderId: string;` |
| `clientId` | `clientId: string;` |
| `advisorId` | `advisorId: string;` |
| `departmentId` | `departmentId: string;` |
| `requesterId` | `requesterId: string;` |
| `projectNumber` | `projectNumber: string;` |
| `requestDate` | `requestDate: string;` |
| `observations` | `observations: string;` |
| `details` | `details: IssueDetail[];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueRequesterType](../../../../../src/modules/issues/issue.ts) | `requesterType` |
| association | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `details` |

## IssueField

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 80, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
keyof IssueValues
```

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueValues](../../../../../src/modules/issues/issue.ts) | `type` |

## IssueWriteMode

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 81, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
'create' | 'edit' | 'header' | 'append' | 'supply'
```

## IssueOpenMode

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 82, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
'edit' | 'view' | 'supply' | 'return'
```

## IssueWriteTarget

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 83, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
| { mode: 'create'; document?: never }
    | { mode: Exclude<IssueWriteMode, 'create'>; document: IssueDocument }
```

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueWriteMode](../../../../../src/modules/issues/issue.ts) | `type` |
| dependency | [IssueDocument](../../../../../src/modules/issues/issue.ts) | `type` |

## IssueTarget

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 86, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
IssueWriteTarget | { mode: 'view' | 'return'; document: IssueDocument }
```

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueWriteTarget](../../../../../src/modules/issues/issue.ts) | `type` |
| dependency | [IssueDocument](../../../../../src/modules/issues/issue.ts) | `type` |

## IssueFilters

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 87, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `startDate` | `startDate: string;` |
| `endDate` | `endDate: string;` |
| `clientId` | `clientId: string;` |
| `departmentId` | `departmentId: string;` |
| `personId` | `personId: string;` |
| `itemId` | `itemId: string;` |
| `fulfillmentStatusId` | `fulfillmentStatusId: string;` |
| `observationsSearch` | `observationsSearch: string;` |

## IssueQuery

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 97, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
RecordQuery & IssueFilters
```

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [RecordQuery](../../../../../src/shared/list.ts) | `type` |
| dependency | [IssueFilters](../../../../../src/modules/issues/issue.ts) | `type` |

## IssueLookup

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 98, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
'clients' | 'departments' | 'persons' | 'statuses' | 'items'
```

## IssueHeaderSelect

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 99, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `field` | `field: 'clientId' \| 'advisorId' \| 'departmentId' \| 'requesterId' \| 'externalIssueProviderId';` |
| `kind` | `kind: 'clients' \| 'advisors' \| 'departments' \| 'requesters' \| 'externalProviders';` |
| `label` | `label: string;` |
| `state` | `state: LookupState;` |
| `initialOption` | `initialOption?: LookupItem;` |
| `createLabel` | `createLabel?: string;` |
| `isDisabled` | `isDisabled: boolean;` |
| `hint` | `hint: string;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [LookupState](../../../../../src/shared/lookup.ts) | `state` |
| association | [LookupItem](../../../../../src/shared/lookup.ts) | `initialOption` |

## IssueFilterSelect

**Fuente:** [src/modules/issues/issue.ts](../../../../../src/modules/issues/issue.ts) · línea 109, columna 1. **Declaración:** interface.

| Miembro | Firma completa |
| --- | --- |
| `field` | `field: 'clientId' \| 'departmentId' \| 'personId' \| 'fulfillmentStatusId' \| 'itemId';` |
| `kind` | `kind: 'clients' \| 'departments' \| 'persons' \| 'statuses' \| 'items';` |
| `label` | `label: string;` |
| `state` | `state: LookupState;` |
| `isDisabled` | `isDisabled: boolean;` |
| `hint` | `hint: string;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| association | [LookupState](../../../../../src/shared/lookup.ts) | `state` |

## ExternalIssueProviderEditorPage.defineProps

**Fuente:** [src/modules/issues/pages/ExternalIssueProviderEditorPage.vue](../../../../../src/modules/issues/pages/ExternalIssueProviderEditorPage.vue) · línea 17, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `provider` | `provider?: ExternalIssueProvider;` |
| `fixedDepartment` | `fixedDepartment?: LookupItem;` |
| `initialName` | `initialName?: string;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [ExternalIssueProvider](../../../../../src/modules/issues/services/issueExternalDirectoryService.ts) | `provider` |
| association | [LookupItem](../../../../../src/shared/lookup.ts) | `fixedDepartment` |

## ExternalIssueProviderEditorPage.defineEmits

**Fuente:** [src/modules/issues/pages/ExternalIssueProviderEditorPage.vue](../../../../../src/modules/issues/pages/ExternalIssueProviderEditorPage.vue) · línea 22, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `close` | `close: [];` |
| `reload` | `reload: [];` |
| `saved` | `saved: [provider: ExternalIssueProvider]` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [ExternalIssueProvider](../../../../../src/modules/issues/services/issueExternalDirectoryService.ts) | `saved` |

## HistoricalDeliveryPage.defineProps

**Fuente:** [src/modules/issues/pages/HistoricalDeliveryPage.vue](../../../../../src/modules/issues/pages/HistoricalDeliveryPage.vue) · línea 6, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `resource` | `resource: IssueResource;` |
| `userId` | `userId: string` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |

## HistoricalDeliveryPage.defineEmits

**Fuente:** [src/modules/issues/pages/HistoricalDeliveryPage.vue](../../../../../src/modules/issues/pages/HistoricalDeliveryPage.vue) · línea 7, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `close` | `close: [];` |
| `saved` | `saved: [];` |
| `unauthorized` | `unauthorized: []` |

## IssueEditorPage.defineProps

**Fuente:** [src/modules/issues/pages/IssueEditorPage.vue](../../../../../src/modules/issues/pages/IssueEditorPage.vue) · línea 27, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `resource` | `resource: IssueResource;` |
| `target` | `target: IssueTarget;` |
| `draft` | `draft?: DocumentDraft;` |
| `canChangeDepartment` | `canChangeDepartment: boolean;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |
| dependency | [IssueTarget](../../../../../src/modules/issues/issue.ts) | `target` |
| dependency | [DocumentDraft](../../../../../src/shared/composables/useDocumentDraft.ts) | `draft` |

## IssueEditorPage.defineEmits

**Fuente:** [src/modules/issues/pages/IssueEditorPage.vue](../../../../../src/modules/issues/pages/IssueEditorPage.vue) · línea 33, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `saved` | `saved: [result: MutationConfirmation];` |
| `detailSaved` | `detailSaved: [result: MutationConfirmation];` |
| `close` | `close: [];` |
| `reload` | `reload: [];` |
| `changeMode` | `changeMode: [mode: 'edit' \| 'append' \| 'supply'];` |
| `createClient` | `createClient: [request: LookupCreation];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [MutationConfirmation](../../../../../src/shared/http/recordContract.ts) | `saved` |
| dependency | [MutationConfirmation](../../../../../src/shared/http/recordContract.ts) | `detailSaved` |
| dependency | [LookupCreation](../../../../../src/shared/lookup.ts) | `createClient` |

## IssueLineEntryPage.defineProps

**Fuente:** [src/modules/issues/pages/IssueLineEntryPage.vue](../../../../../src/modules/issues/pages/IssueLineEntryPage.vue) · línea 15, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `columns` | `columns: string[];` |
| `draft` | `draft?: DocumentDraft;` |
| `resource` | `resource: IssueResource;` |
| `isDisabled` | `isDisabled: boolean;` |
| `canRead` | `canRead: boolean;` |
| `onlyInStock` | `onlyInStock: boolean;` |
| `isWarehouse` | `isWarehouse: boolean;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [DocumentDraft](../../../../../src/shared/composables/useDocumentDraft.ts) | `draft` |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |

## IssueLineEntryPage.defineEmits

**Fuente:** [src/modules/issues/pages/IssueLineEntryPage.vue](../../../../../src/modules/issues/pages/IssueLineEntryPage.vue) · línea 24, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `add` | `add: [line: IssueDetail]` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `add` |

## IssuePage.defineProps

**Fuente:** [src/modules/issues/pages/IssuePage.vue](../../../../../src/modules/issues/pages/IssuePage.vue) · línea 34, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `resource` | `resource: IssueResource` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |

## IssuePage.defineEmits

**Fuente:** [src/modules/issues/pages/IssuePage.vue](../../../../../src/modules/issues/pages/IssuePage.vue) · línea 35, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `createClient` | `createClient: [request: LookupCreation]` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [LookupCreation](../../../../../src/shared/lookup.ts) | `createClient` |

## IssueReturnPage.defineProps

**Fuente:** [src/modules/issues/pages/IssueReturnPage.vue](../../../../../src/modules/issues/pages/IssueReturnPage.vue) · línea 8, columna 27. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `resource` | `resource: IssueResource;` |
| `document` | `document: IssueDocument;` |
| `detail` | `detail: IssueDetail;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |
| association | [IssueDocument](../../../../../src/modules/issues/issue.ts) | `document` |
| association | [IssueDetail](../../../../../src/modules/issues/issue.ts) | `detail` |

## IssueReturnPage.defineEmits

**Fuente:** [src/modules/issues/pages/IssueReturnPage.vue](../../../../../src/modules/issues/pages/IssueReturnPage.vue) · línea 13, columna 26. **Declaración:** SFC contract.

| Miembro | Firma completa |
| --- | --- |
| `saved` | `saved: [result: MutationConfirmation];` |
| `close` | `close: [];` |
| `denied` | `denied: [status: number];` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| dependency | [MutationConfirmation](../../../../../src/shared/http/recordContract.ts) | `saved` |

## ExternalIssueProvider

**Fuente:** [src/modules/issues/services/issueExternalDirectoryService.ts](../../../../../src/modules/issues/services/issueExternalDirectoryService.ts) · línea 31, columna 1. **Declaración:** type.

**Definición completa:**

```typescript
ReturnType<typeof provider>
```

## IssueLookupRequest

**Fuente:** [src/modules/issues/services/issueLookupService.ts](../../../../../src/modules/issues/services/issueLookupService.ts) · línea 9, columna 1. **Declaración:** interface.

**Extensión/implementación:** `extends LookupQuery`.

| Miembro | Firma completa |
| --- | --- |
| `kind` | `kind: IssueLookup;` |
| `resource` | `resource: IssueResource;` |
| `filters` | `filters?: Record<string, string \| string[]>;` |
| `showStock` | `showStock?: boolean;` |

| Relación | Destino | Origen de la referencia |
| --- | --- | --- |
| inheritance | [LookupQuery](../../../../../src/shared/lookup.ts) | `extends` |
| dependency | [IssueLookup](../../../../../src/modules/issues/issue.ts) | `kind` |
| dependency | [IssueResource](../../../../../src/modules/issues/issue.ts) | `resource` |
