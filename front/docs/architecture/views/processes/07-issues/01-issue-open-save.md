# Salida: apertura, modos y escritura

**Casos relacionados:** CU-SAL-02/03/04/09/10/11/16/17/18.

## Apertura y resolución del modo

**Identificador:** `DIA-VUE-SEQ-015`.

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    box Coordinación
    participant Page@{ "type": "control" } as Issue<br/>Page.vue
    participant Actions@{ "type": "control" } as useIssue<br/>Actions.ts
    participant Reader@{ "type": "control" } as useDocument<br/>Read.ts
    participant State@{ "type": "control" } as useList<br/>Editor.ts
    end
    box Reglas y datos
    participant Rules as issue<br/>Rules.ts
    end
    U->>Page: nowrap: Consultar salida
    Page->>Actions: nowrap: actions.open(row, 'view')
    opt nowrap: permiso de consulta
        Actions->>Actions: nowrap: guardar destino para reintento
        Actions->>Reader: nowrap: reader.load(row.id)
        Reader-->>Actions: nowrap: document
        opt nowrap: respuesta válida
            Actions->>State: nowrap: abrir consulta con el documento leído
            State-->>Page: nowrap: editor
            U->>Page: nowrap: Editar o Surtir salida
            Page->>Actions: nowrap: actions.changeMode(mode)
            opt nowrap: consulta abierta y permiso de la operación
                Actions->>Rules: nowrap: resolveIssueEditMode(document) o canSupplyIssue(document)
                opt nowrap: estado habilitado
                    Actions->>State: nowrap: remontar en edición o surtido con el documento leído
                end
            end
        end
    end
```

## Escritura de alta y edición

**Identificador:** `DIA-VUE-SEQ-027`.

```mermaid
sequenceDiagram
    autonumber
    box Coordinación
    participant Page@{ "type": "control" } as IssueEditor<br/>Page.vue
    participant Editor@{ "type": "control" } as useIssue<br/>Editor.ts
    participant Record@{ "type": "control" } as useRecord<br/>Form.ts
    participant Save@{ "type": "control" } as useRecord<br/>Save.ts
    end
    box Reglas y datos
    participant Mapper as issueRequest<br/>Mapper.ts
    end
    box Integración
    participant Service@{ "type": "boundary" } as issue<br/>Service.ts
    end
    Page->>Record: nowrap: editor.submit()
    opt nowrap: isIssueWriteTarget(target) && !isDisabled()
        Record->>Record: nowrap: validated()
        Record->>Save: nowrap: save.execute(operation)
        Save->>Record: nowrap: operation(controller.signal)
        Record->>Editor: nowrap: operation(values, signal)
        Editor->>Mapper: nowrap: mapIssueFormToRequest(values,<br/>options.resource, target.mode)
        Mapper-->>Editor: nowrap: payload
        Editor->>Service: nowrap: issueService.save({ resource:<br/>options.resource, target, payload, signal<br/>})
        Service-->>Editor: nowrap: MutationConfirmation
        Editor-->>Record: nowrap: result
        Record-->>Save: nowrap: result
        opt nowrap: !controller.signal.aborted
            Save->>Page: nowrap: options.onSaved(result)
            Page->>Page: nowrap: emit('saved', result)
        end
    end
```

En la edición, el payload incluye la revisión leída, las partidas nuevas y los
identificadores de las partidas retiradas. En el alta, la casilla de surtido
envía la preferencia explícita cuando está disponible.

## Fuentes de los participantes

[IssuePage.vue](../../../../../src/modules/issues/pages/IssuePage.vue),
[useIssueActions.ts](../../../../../src/modules/issues/composables/useIssueActions.ts),
[useDocumentRead.ts](../../../../../src/shared/composables/useDocumentRead.ts),
[useListEditor.ts](../../../../../src/shared/composables/useListEditor.ts),
[issueRules.ts](../../../../../src/modules/issues/issueRules.ts),
[IssueEditorPage.vue](../../../../../src/modules/issues/pages/IssueEditorPage.vue),
[useIssueEditor.ts](../../../../../src/modules/issues/composables/useIssueEditor.ts),
[useRecordForm.ts](../../../../../src/shared/composables/useRecordForm.ts),
[useRecordSave.ts](../../../../../src/shared/composables/useRecordSave.ts),
[issueRequestMapper.ts](../../../../../src/modules/issues/mappers/issueRequestMapper.ts),
[issueService.ts](../../../../../src/modules/issues/services/issueService.ts).

## Secuencias relacionadas

[DIA-VUE-SEQ-042](05-issue-read-transport.md#documento-solicitado-y-documento-recibido), [DIA-VUE-SEQ-045](07-issue-save-transport.md#endpoint-y-confirmación-de-la-operación), [DIA-VUE-DOC-002](../../development/design-and-construction-patterns/08-document-responsibilities.md#secuencia-de-guardado-confirmado), [DIA-VUE-SEQ-051](../02-shared-runtime/08-record-save.md).
