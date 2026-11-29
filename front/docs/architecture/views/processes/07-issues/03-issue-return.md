# Salida: devolución por saldo leído

**Casos relacionados:** CU-SAL-06/13/20.

## Secuencia aplicada

**Identificador:** `DIA-VUE-SEQ-017`.

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    box Interfaz
    participant Form@{ "type": "boundary" } as IssueReturn<br/>Form.vue
    end
    box Coordinación
    participant Page@{ "type": "control" } as IssueReturn<br/>Page.vue
    participant Return@{ "type": "control" } as useIssue<br/>Return.ts
    participant Record@{ "type": "control" } as useRecord<br/>Form.ts
    participant Save@{ "type": "control" } as useRecord<br/>Save.ts
    end
    box Reglas y datos
    participant Rules as issue<br/>Rules.ts
    end
    Page->>Return: nowrap: useIssueReturn({ resource, document,<br/>detail, onSaved, onDenied })
    Return->>Rules: nowrap: getIssueReturnableQuantity(options.detail)
    Rules-->>Return: nowrap: availableQuantity
    U->>Form: nowrap: submit
    Form->>Page: nowrap: emit('submit')
    Page->>Record: nowrap: form.submit()
    opt nowrap: !isDisabled()
        Record->>Record: nowrap: validated()
        Record->>Save: nowrap: save.execute(operation)
    end
```

## Ejecución del callback y resultado

**Identificador:** `DIA-VUE-SEQ-032`.

```mermaid
sequenceDiagram
    autonumber
    box Coordinación
    participant Page@{ "type": "control" } as IssueReturn<br/>Page.vue
    participant Parent@{ "type": "control" } as IssueEditor<br/>Page.vue
    participant Screen@{ "type": "control" } as Issue<br/>Page.vue
    participant Actions@{ "type": "control" } as useIssue<br/>Actions.ts
    participant Return@{ "type": "control" } as useIssue<br/>Return.ts
    participant Record@{ "type": "control" } as useRecord<br/>Form.ts
    participant Save@{ "type": "control" } as useRecord<br/>Save.ts
    end
    box Integración
    participant Service@{ "type": "boundary" } as issue<br/>Service.ts
    end
    Save->>Record: nowrap: operation(controller.signal)
    Record->>Return: nowrap: operation(values, signal)
    Return->>Service: nowrap: issueService.returnDetail({ resource, documentId,<br/>detailId, payload, signal })
    alt nowrap: try
        Service-->>Return: nowrap: MutationConfirmation
        Return-->>Record: nowrap: result
        Record-->>Save: nowrap: result
        opt nowrap: !controller.signal.aborted
            Save->>Page: nowrap: options.onSaved(result)
            Page->>Parent: nowrap: emit('saved', result)
            Parent->>Parent: nowrap: returnDetail = undefined
            Parent->>Screen: nowrap: emit('detailSaved', result)
            Screen->>Actions: nowrap: handleDetailSaved(result)
            Actions->>Actions: nowrap: loadEditor({ row: editor.document,<br/>mode: editor.mode === 'view' ? 'view' : 'return',<br/>afterReturn: true })
        end
    else nowrap: catch(cause)
        Service-->>Return: nowrap: throw ApiError
        opt nowrap: ISSUE_RETURN_COST_SOURCE_REQUIRED
            Return->>Return: nowrap: actualizar opciones con cause.meta.sources
        end
        Return-->>Record: nowrap: throw cause
        Record-->>Save: nowrap: throw cause
        opt nowrap: !controller.signal.aborted && cause instanceof<br/>ApiError
            Save->>Return: nowrap: options.setErrors(cause.fieldErrors)
            Return-->>Page: nowrap: { errors, message, isConflicted }
        end
    end
```

El formulario recibe el documento y la partida elegible desde **Consultar salida**.
En una tira, inicializa la cantidad a devolver con la altura disponible y muestra
ese campo en sólo lectura.
Al confirmar, la consulta vuelve a cargar los saldos del mismo folio y el listado
actualiza la condición de devolución.
Si falla la lectura posterior, se cierra el documento anterior y se puede reintentar la lectura.
Cuando el servidor pide el surtido de origen, el composable conserva la captura y
carga los orígenes con saldo. Al seleccionarlo, el siguiente envío agrega
`sourceMovementDetailId` a la devolución.

## Fuentes de los participantes

[IssueReturnForm.vue](../../../../../src/modules/issues/components/IssueReturnForm.vue),
[IssueReturnPage.vue](../../../../../src/modules/issues/pages/IssueReturnPage.vue),
[useIssueReturn.ts](../../../../../src/modules/issues/composables/useIssueReturn.ts),
[useRecordForm.ts](../../../../../src/shared/composables/useRecordForm.ts),
[useRecordSave.ts](../../../../../src/shared/composables/useRecordSave.ts),
[issueRules.ts](../../../../../src/modules/issues/issueRules.ts),
[IssueEditorPage.vue](../../../../../src/modules/issues/pages/IssueEditorPage.vue),
[IssuePage.vue](../../../../../src/modules/issues/pages/IssuePage.vue),
[useIssueActions.ts](../../../../../src/modules/issues/composables/useIssueActions.ts),
[issueService.ts](../../../../../src/modules/issues/services/issueService.ts).

## Secuencias relacionadas

[DIA-VUE-SEQ-051](../02-shared-runtime/08-record-save.md), [DIA-VUE-SEQ-052](07-issue-save-transport.md#returndetailoptions), [DIA-VUE-DOC-002](../../development/design-and-construction-patterns/08-document-responsibilities.md#secuencia-de-guardado-confirmado).
