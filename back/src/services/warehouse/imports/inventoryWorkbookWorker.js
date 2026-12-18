import { parentPort, workerData } from 'node:worker_threads';
import { Workbook, isResourceLimitError } from '@sheetkit/node';
import unzipper from 'unzipper';
import { createSpreadsheet, spreadsheetColumn } from '../../../utils/spreadsheetUtils.js';
import { InventoryImportError } from '../../../errors/warehouse/inventoryImportError.js';
import { errorMap } from '../../../messages/codeMessages.js';
import { INVENTORY_CREATE_OBSERVATIONS, INVENTORY_IMPORT_FORMAT, INVENTORY_STOCK_COUNT_FORMAT, INVENTORY_STOCK_COUNT_FIELDS,
    INVENTORY_STOCK_COUNT_SEAL_CELL, INVENTORY_IMPORT_PROCESSING_LIMITS as processing } from '../../../constants/inventoryImport.js';
import { ARTICLE_IMPORT_RESOURCE, INVENTORY_IMPORT_LIMITS as limits,
    INVENTORY_IMPORT_MODE_LABELS } from '../../../shared/constants/inventoryImport.js';

const fail = kind => { throw new InventoryImportError(kind); };
const scalar = value => {
    if (value === undefined || value === null) return '';
    if (!['string', 'number', 'boolean'].includes(typeof value)) fail('FILE');
    if (typeof value === 'number' && !Number.isFinite(value)) fail('FILE');
    if (String(value).length > limits.maxCellLength) fail('LIMIT');
    return typeof value === 'string' ? value.trim() : value;
};

const read = async ({ bytes, config }) => {
    const buffer = Buffer.from(bytes);
    if (!buffer.length || buffer.length > limits.maxBytes) fail('LIMIT');
    const zip = await unzipper.Open.buffer(buffer);
    if (zip.files.length > processing.maxZipEntries
        || zip.files.reduce((sum, file) => sum + file.uncompressedSize, 0) > processing.maxUncompressedBytes) fail('LIMIT');
    if (zip.files.some(file => /vbaProject|externalLinks|embeddings|activeX/i.test(file.path))) fail('FILE');
    // Comprobar el tamaño real al inflar: la cabecera ZIP recibida no es una fuente confiable.
    let expanded = 0;
    for (const file of zip.files) {
        const inspect = /(?:^\[Content_Types\]\.xml$|\.rels$)/i.test(file.path);
        const chunks = [];
        for await (const chunk of file.stream()) {
            expanded += chunk.length;
            if (expanded > processing.maxUncompressedBytes) fail('LIMIT');
            if (inspect) chunks.push(chunk);
        }
        if (inspect && /macroEnabled|vbaProject|oleObject|TargetMode\s*=\s*["']External["']/i.test(Buffer.concat(chunks).toString('utf8'))) fail('FILE');
    }
    const workbook = await Workbook.openBuffer(buffer, {
        maxOuterInputBytes: limits.maxBytes, maxUnzipSize: processing.maxUncompressedBytes,
        maxXmlPartBytes: processing.maxUncompressedBytes, maxZipEntries: processing.maxZipEntries,
        readMode: 'eager'
    });
    if (workbook.sheetNames.length !== 3
        || !['Datos', 'Instrucciones', 'Catalogos'].every(name => workbook.sheetNames.includes(name))) fail('FILE');
    const readCell = (sheet, cell) => {
        const value = workbook.getCellValue(sheet, cell);
        if (typeof value === 'string' && (workbook.getCellRichText(sheet, cell) || workbook.getCellHyperlink(sheet, cell))) fail('FILE');
        return scalar(value);
    };
    const isStockCount = config.mode === 'adjust';
    if (readCell('Instrucciones', 'B2') !== config.resource
        || readCell('Instrucciones', 'B3') !== config.mode) fail('FILE');
    const format = readCell('Instrucciones', 'B1');
    if (isStockCount && format === 'NEXUS_INVENTORY_V3') fail('TEMPLATE_EXPIRED');
    if (format !== (isStockCount ? INVENTORY_STOCK_COUNT_FORMAT : INVENTORY_IMPORT_FORMAT)) fail('FILE');
    const templateSeal = isStockCount ? readCell('Instrucciones', INVENTORY_STOCK_COUNT_SEAL_CELL) : undefined;
    const documentValues = {};
    if (isStockCount) {
        for (const { key, label, row } of INVENTORY_STOCK_COUNT_FIELDS) {
            if (readCell('Instrucciones', `A${row}`) !== label) fail('FILE');
            documentValues[key] = readCell('Instrucciones', `B${row}`);
        }
    }
    const layout = [config.columns, ...(config.legacyLayouts ?? [])].find(columns =>
        readCell('Datos', `${spreadsheetColumn(columns.length + 1)}1`) === ''
        && columns.every(([header], index) => readCell('Datos', `${spreadsheetColumn(index + 1)}1`) === header)
    );
    if (!layout) fail('FILE');
    const columns = layout.map((_, index) => spreadsheetColumn(index + 1));
    const acceptedFields = new Set(config.columns.map(([, key]) => key));
    if (config.mode === 'create' && config.resource !== ARTICLE_IMPORT_RESOURCE) {
        const { key, label, row } = INVENTORY_CREATE_OBSERVATIONS;
        if (layout === config.columns) {
            if (readCell('Instrucciones', `A${row}`) !== label) fail('FILE');
            documentValues[key] = readCell('Instrucciones', `B${row}`);
        } else {
            acceptedFields.add(key);
        }
    }
    const rows = [];
    const maxSheetRow = limits.maxRows * 10 + 1;
    const traversal = { limits: { maxRows: maxSheetRow + 1, maxColumns: columns.length + 1,
        maxCells: (maxSheetRow + 1) * (columns.length + 1), maxOutputBytes: processing.maxUncompressedBytes } };
    for (const row of workbook.getRowsIterator('Datos', traversal)) {
        if (row.row > maxSheetRow || row.cells.some(cell => !columns.includes(cell.column))) fail('LIMIT');
        if (row.row === 1) continue;
        const cells = new Map(row.cells.map(cell => [cell.column, cell]));
        const values = columns.map(column => {
            const cell = cells.get(column);
            if (cell && !['empty', 'string', 'number', 'boolean'].includes(cell.valueType)) fail('FILE');
            return readCell('Datos', `${column}${row.row}`);
        });
        const selected = layout.flatMap(([, key], index) => acceptedFields.has(key) ? [[key, values[index]]] : []);
        if (selected.every(([, value]) => value === '')) continue;
        if (rows.length >= limits.maxRows) fail('LIMIT');
        rows.push({ row: row.row, values: { ...Object.fromEntries(selected), ...documentValues } });
    }
    if (!rows.length) fail('FILE');
    return isStockCount ? { rows, templateSeal } : rows;
};

const createDataWorkbook = (columns, rows) => {
    const workbook = createSpreadsheet('Datos');
    workbook.setPanes('Datos', 'A2');
    const headerStyle = workbook.addStyle({ font: { bold: true, color: '#FFFFFF' },
        fill: { pattern: 'solid', fgColor: '#174A5B' }, alignment: { wrapText: true, vertical: 'center' } });
    columns.forEach(([header, key], index) => {
        const column = spreadsheetColumn(index + 1);
        workbook.setColWidth('Datos', column, key === 'materialId' ? 80 : ['id', 'supplierId'].includes(key) ? 40 : 25);
        workbook.setCellStyle('Datos', `${column}1`, headerStyle);
    });
    workbook.setRowValues('Datos', 1, 'A', columns.map(([header]) => header));
    workbook.setRowHeight('Datos', 1, 32);
    rows.forEach((row, index) => workbook.setRowValues('Datos', index + 2, 'A', columns.map(([, key]) => row[key] ?? '')));
    return workbook;
};

const template = async ({ config, rows = [], catalogs, templateSeal }) => {
    const workbook = createDataWorkbook(config.columns, rows);
    workbook.newSheet('Instrucciones');
    workbook.setColWidth('Instrucciones', 'A', 32);
    workbook.setColWidth('Instrucciones', 'B', 110);
    const isWaste = config.resource === 'wastes';
    const isArticle = config.resource === ARTICLE_IMPORT_RESOURCE;
    const isStockCount = config.mode === 'adjust';
    const applicableCatalogs = [];
    if (isArticle) {
        applicableCatalogs.push(
            { key: 'type', header: 'Tipo', values: ['Material', 'Consumible'] },
            { key: 'presentationName', header: 'Presentación', values: (catalogs.presentations ?? []).map(item => item.name) },
            { key: 'unitLabel', header: 'Unidad', values: catalogs.units ?? [] }
        );
    } else if (config.mode === 'create') {
        applicableCatalogs.push({
            key: 'supplierCode',
            header: 'Proveedor (código | nombre)',
            values: (catalogs.suppliers ?? []).map(item => `${item.code} | ${item.tradeName}`)
        });
        if (isWaste) {
            applicableCatalogs.push({ key: 'materialId', header: 'Material de referencia', values: catalogs.materials ?? [] });
        } else {
            applicableCatalogs.push(
                { key: 'presentationName', header: 'Presentación', values: (catalogs.presentations ?? []).map(item => item.name) },
                { key: 'unitLabel', header: 'Unidad', values: catalogs.units ?? [] }
            );
        }
    } else if (config.mode === 'adjust') {
        applicableCatalogs.push({ key: 'reasonId', header: 'Motivo', values: catalogs.reasons ?? [] });
    }
    const operationDescription = isArticle
        ? (config.mode === 'create'
            ? 'Registra artículos en el catálogo sin vincular proveedores ni crear existencias.'
            : 'Edita los datos del catálogo. Si el artículo tiene un proveedor vinculado, conserva presentación, unidad y medidas. Cambia el tipo sólo si no tiene operaciones pendientes.')
        : config.mode === 'create'
        ? `Alta crea registros nuevos. ${isWaste
            ? 'Completa proveedor, material de referencia, mínimo, costo y cantidad inicial; captura medidas o pesos según la presentación.'
            : 'Completa proveedor, material, presentación, unidad, mínimo, costo y cantidad inicial.'}`
        : config.mode === 'update'
            ? isWaste
                ? 'Editar datos modifica nombre, mínimo, costo y activo de la merma. El saldo se conserva.'
                : 'Editar datos modifica el mínimo, costo y estado de la oferta de ese proveedor. El saldo y el artículo se conservan.'
            : 'Ajustar existencias reemplaza el saldo con el conteo físico final. Captura el motivo y las observaciones del documento en las dos celdas de esta hoja. Son obligatorios si algún saldo cambia.';
    const limitDescription = config.mode === 'create'
        ? `Hasta ${limits.maxRows} filas y ${limits.maxBytes / (1024 * 1024)} MiB por archivo. Conserva hojas y encabezados; retira filas vacías que no quieras importar.`
        : `Hasta ${limits.maxRows} filas y ${limits.maxBytes / (1024 * 1024)} MiB por archivo. La plantilla incluye registros coincidentes; si hay más, filtra por ${isArticle ? 'nombre' : 'proveedor o nombre'} y procesa grupos de hasta ${limits.maxRows}. Conserva hojas y encabezados.`;
    const referenceDescription = config.mode === 'create'
        ? (isArticle ? 'Captura los datos del artículo en las columnas blancas.'
            : 'Nexus activa todas las altas y calcula la conversión a partir de la cantidad inicial y las medidas de cada fila. Captura el saldo en Cantidad inicial.')
        : 'Las columnas grises son datos de consulta e identificadores/versiones del destino. No las edites: consérvalos para identificar el registro y sus datos actuales.';
    const captureDescription = isArticle
        ? 'Una fila por artículo. Elige Tipo, Presentación y Unidad de Catalogos. Captura Base y Altura juntas cuando correspondan, sin fórmulas.'
        : config.mode === 'adjust'
        ? 'Captura el saldo como número, sin fórmulas. Deja en blanco el Stock contado de los registros que no hayas contado.'
        : config.mode === 'create'
            ? 'Una fila por registro. Usa números sin signo de moneda ni fórmulas.'
            : 'Una fila por registro. Usa números sin signo de moneda. Activo: SI o NO. No uses fórmulas.';
    const catalogCaptureInstructions = [
        ...(applicableCatalogs.some(({ key }) => key === 'supplierCode')
            ? ['Proveedor: elige la opción completa con código y nombre.'] : []),
        ...(applicableCatalogs.some(({ key }) => key === 'presentationName' || key === 'unitLabel')
            ? ['Presentación y unidad: elige la opción completa tal como aparece.'] : []),
        ...(applicableCatalogs.some(({ key }) => key === 'materialId')
            ? ['Material de referencia: conserva el ID de la opción completa. Nexus toma el nombre de la merma del artículo seleccionado.'] : []),
        ...(applicableCatalogs.some(({ key }) => key === 'reasonId')
            ? ['Motivo: usa el valor completo con formato UUID | nombre.'] : [])
    ];
    const createObservations = config.mode === 'create' && !isArticle;
    const instructions = [
        ['Formato', isStockCount ? INVENTORY_STOCK_COUNT_FORMAT : INVENTORY_IMPORT_FORMAT],
        ['Recurso', config.resource], ['Operacion', config.mode],
        ...(createObservations ? [[INVENTORY_CREATE_OBSERVATIONS.label, '']] : []),
        ...(isStockCount ? INVENTORY_STOCK_COUNT_FIELDS.map(({ label }) => [label, '']) : []),
        ...(isStockCount ? [['Sello de emisión', templateSeal]] : []),
        ['Operación del archivo', `${INVENTORY_IMPORT_MODE_LABELS[config.mode]}. Selecciona la misma operación al importar. Para otra operación descarga otra plantilla.`],
        ['Qué hacer', operationDescription],
        ...(createObservations ? [['Observaciones', 'Escribe en B4 una nota opcional para todo el archivo.']] : []),
        ['Límites', limitDescription],
        ['Columnas editables', `Para esta operación captura sólo: ${config.columns.filter(([, key]) => !config.readonlyFields.includes(key)).map(([header]) => header).join(', ')}.`],
        ['Columnas grises', `${referenceDescription} Las columnas blancas son las de captura indicadas para esta operación.`],
        ['Identificadores', config.mode === 'create'
            ? 'El sistema genera los IDs de los registros nuevos.'
            : 'Los IDs y versiones del destino se incluyen automáticamente; no los escribas ni cambies. El nombre no identifica el destino.'],
        ['Captura', captureDescription],
        ...(applicableCatalogs.length ? [['Catálogos', `Catalogos incluye sólo: ${applicableCatalogs.map(({ header }) => header).join(', ')}. ${catalogCaptureInstructions.join(' ')} No son registros de inventario para importar.`]] : []),
        ['Duplicados', isStockCount
            ? 'Nexus valida identidad y duplicados entre las filas con Stock contado. Un error en una de esas filas bloquea la confirmación.'
            : 'Se revisan por identidad dentro del archivo y contra los registros existentes. Si una fila está repetida o tiene errores, no se aplica ninguna fila.'],
        ...(config.mode === 'create' && !isArticle ? [['Cantidad inicial', 'Es cantidad por presentación, no área ni peso. Pieza exige enteros.']] : []),
        ...(config.mode === 'adjust' ? [
            ['Vigencia', `Sube el archivo dentro de las ${limits.stockCountTemplateHours} horas desde que Nexus genera la plantilla. Conserva el sello de emisión.`],
            ['Conteo físico', 'Stock contado es el saldo final en la unidad del registro. Cero es válido. Si dejas la celda en blanco, la fila se mostrará como Sin conteo. Stock actual y Conversión son referencias y no se suman.'],
            ['Corte del conteo', 'Usa un conteo físico actual y evita movimientos mientras capturas. Si cambió una versión, descarga una plantilla nueva y vuelve a verificar el conteo.']
        ] : []),
        ...(config.mode === 'create' && isWaste ? [['Medidas', 'Base y altura en metros. En Rollo deja ambas vacías: el servidor las calcula con los tres pesos en kg.']] : []),
        ...(config.mode === 'update' && !isArticle ? [['Actualización', isWaste
            ? 'Material, mínimo, costo y activo corresponden a la merma. Un vacío no borra datos.'
            : 'El mínimo, costo y estado corresponden a cada combinación de artículo y proveedor. Usa 0 para desactivar su alerta de stock bajo.']] : []),
        ['Confirmación', 'Validar sólo genera una vista previa. Confirmar aplica todas las filas válidas juntas; si alguna falla, no se aplica ninguna.'],
        ['Archivos', 'El servidor descarta el XLSX después del análisis. El original de tu equipo permanece bajo tu control.']
    ];
    const textStyle = workbook.addStyle({ alignment: { wrapText: true, vertical: 'top' } });
    instructions.forEach((row, index) => {
        workbook.setRowValues('Instrucciones', index + 1, 'A', row);
        workbook.setRowHeight('Instrucciones', index + 1, 40);
        for (const column of ['A', 'B']) workbook.setCellStyle('Instrucciones', `${column}${index + 1}`, textStyle);
    });
    workbook.newSheet('Catalogos');
    workbook.setRowValues('Catalogos', 1, 'A', applicableCatalogs.length
        ? applicableCatalogs.map(({ header }) => header)
        : ['Sin catálogos aplicables']);
    applicableCatalogs.forEach(({ key }, index) => {
        workbook.setColWidth('Catalogos', spreadsheetColumn(index + 1), key === 'materialId' ? 100 : key === 'reasonId' ? 65 : 45);
    });
    const count = Math.max(0, ...applicableCatalogs.map(({ values }) => values.length));
    for (let index = 0; index < count; index++) {
        workbook.setRowValues('Catalogos', index + 2, 'A', applicableCatalogs.map(({ values }) => values[index] ?? null));
    }
    const lists = Object.fromEntries(applicableCatalogs.map(({ key, values }, index) => [
        key, [spreadsheetColumn(index + 1), values.length]
    ]));
    if (isStockCount) {
        const inputStyle = workbook.addStyle({
            fill: { pattern: 'solid', fgColor: '#FFF2CC' }, alignment: { wrapText: true, vertical: 'top' }
        });
        for (const { key, row } of INVENTORY_STOCK_COUNT_FIELDS) {
            const cell = `B${row}`;
            workbook.setCellStyle('Instrucciones', cell, inputStyle);
            const list = lists[key];
            if (list?.[1]) workbook.addDataValidation('Instrucciones', { sqref: cell, validationType: 'list', allowBlank: true,
                formula1: `'Catalogos'!$${list[0]}$2:$${list[0]}$${list[1] + 1}` });
        }
    }
    const referenceFill = { pattern: 'solid', fgColor: '#E7EDF0' };
    const identityStyle = workbook.addStyle({ fill: referenceFill });
    const conversionStyle = isStockCount
        ? workbook.addStyle({ fill: referenceFill, customNumFmt: '0.00' })
        : identityStyle;
    for (let index = 0; index < config.columns.length; index++) {
        const key = config.columns[index][1];
        const column = spreadsheetColumn(index + 1);
        const sqref = `${column}2:${column}${limits.maxRows + 1}`;
        if (key === 'isActive' && !config.readonlyFields.includes(key)) workbook.addDataValidation('Datos', { sqref, validationType: 'list', allowBlank: false, formula1: '"SI,NO"' });
        const list = lists[key];
        if (list?.[1]) workbook.addDataValidation('Datos', { sqref, validationType: 'list', allowBlank: false,
            formula1: `'Catalogos'!$${list[0]}$2:$${list[0]}$${list[1] + 1}` });
        if (config.readonlyFields.includes(key)) {
            const style = key === 'convertedQuantity' ? conversionStyle : identityStyle;
            for (let row = 2; row <= limits.maxRows + 1; row++) workbook.setCellStyle('Datos', `${column}${row}`, style);
        }
    }
    return new Uint8Array(await workbook.writeBuffer());
};

const errors = async ({ rows }) => {
    const columns = [['fila', 'row'], ['nombre', 'name'], ['columna', 'column'], ['mensaje', 'message']];
    const workbook = createDataWorkbook(columns, rows);
    workbook.setColWidth('Datos', 'D', 90);
    const textStyle = workbook.addStyle({ alignment: { wrapText: true, vertical: 'top' } });
    rows.forEach((_row, index) => {
        workbook.setRowHeight('Datos', index + 2, 60);
        for (let column = 1; column <= columns.length; column++) workbook.setCellStyle('Datos', `${spreadsheetColumn(column)}${index + 2}`, textStyle);
    });
    return new Uint8Array(await workbook.writeBuffer());
};

try {
    const actions = { read, template, errors };
    if (!Object.hasOwn(actions, workerData.action)) fail('FILE');
    const result = await actions[workerData.action](workerData);
    parentPort.postMessage({ result });
} catch (error) {
    const kind = isResourceLimitError(error) || error.code === errorMap.inventoryImport.LIMIT
        ? 'LIMIT'
        : error.code === errorMap.inventoryImport.TEMPLATE_EXPIRED ? 'TEMPLATE_EXPIRED' : 'FILE';
    parentPort.postMessage({ error: { kind } });
}
