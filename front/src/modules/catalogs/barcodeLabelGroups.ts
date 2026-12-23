const separators = new Set(['de', 'del', 'para', 'con', 'sin', 'x', 'mm', 'cm', 'm', 'kg']);
const colors = new Set([
    'amarillo',
    'amarilla',
    'azul',
    'beige',
    'blanco',
    'blanca',
    'cafe',
    'cian',
    'claro',
    'clara',
    'color',
    'dorado',
    'dorada',
    'gris',
    'magenta',
    'marino',
    'marron',
    'morado',
    'morada',
    'naranja',
    'negro',
    'negra',
    'oscuro',
    'oscura',
    'plateado',
    'plateada',
    'rojo',
    'roja',
    'rosa',
    'verde',
    'violeta',
]);

const vinylGroups = [
    ['Estático', ['estatico', 'estatica']],
    ['Microperforado', ['microperforado', 'microperforada']],
    ['Mate', ['mate']],
    ['Brillante', ['brillante']],
    ['Transparente', ['transparente']],
] as const;

const lonaFamilies = [
    ['Lona Front', ['front', 'frontlit', 'frontlite']],
    ['Lona Backlite', ['back', 'backlit', 'backlite']],
    ['Lona Mesh', ['mesh', 'malla']],
    ['Lona Blockout', ['blockout', 'block out']],
] as const;

const familiesByName = [
    { title: 'Foamboard', names: ['foamboard', 'foam board', 'carton pluma'] },
    { title: 'PVC espumado', names: ['pvc espumado', 'pvc espumada'] },
    { title: 'PVC', names: ['pvc'] },
    { title: 'Acrílico', names: ['acrilico', 'acrilicos'] },
    { title: 'Coroplast', names: ['coroplast'] },
    { title: 'Estireno', names: ['estireno', 'poliestireno'] },
    { title: 'Cartón', names: ['carton', 'cartones'] },
    {
        title: 'Papel',
        names: ['papel', 'papeles'],
        groups: [
            ['Bond', ['bond']],
            ['Fotográfico', ['fotografico', 'foto']],
            ['Kraft', ['kraft']],
            ['Sublimación', ['sublimacion']],
        ],
    },
    {
        title: 'Cinta',
        names: ['cinta', 'cintas'],
        groups: [
            ['Aislar', ['aislar', 'aislante']],
            ['Doble cara', ['doble cara', 'doble faz']],
            ['Empaque', ['empaque', 'embalaje']],
            ['Enmascarar', ['enmascarar', 'masking']],
            ['Transferencia', ['transferencia', 'transfer']],
        ],
    },
    { title: 'Tinta', names: ['tinta', 'tintas'] },
    { title: 'Laminado', names: ['laminado', 'laminados'], groups: vinylGroups },
    {
        title: 'Brocas',
        names: ['broca', 'brocas'],
        groups: [
            ['SDS', ['sds']],
            ['Concreto', ['concreto']],
            ['Metal', ['metal']],
        ],
    },
    {
        title: 'Cable',
        names: ['cable', 'cables'],
        groups: [
            ['Acerado', ['acerado']],
            ['Bocina', ['bocina']],
            ['Polo', ['polo', 'polos']],
            ['POT', ['pot']],
        ],
    },
    {
        title: 'Discos',
        names: ['disco', 'discos'],
        groups: [
            ['Corte', ['corte']],
            ['Desbaste', ['desbaste']],
        ],
    },
    {
        title: 'Pintura',
        names: ['pintura', 'pinturas', 'pintur aen'],
        groups: [
            ['Aerosol', ['aerosol']],
            ['Automotiva', ['automotiva', 'automotriz']],
            ['Esmalte', ['esmalte']],
            ['Vinílica', ['vinilica']],
        ],
    },
    {
        title: 'Tubos',
        names: ['tubo', 'tubos'],
        groups: [
            ['Aluminio', ['aluminio']],
            ['Conduit galvanizado', ['conduit galvanizado']],
            ['Conduit PVC', ['conduit pvc']],
        ],
    },
    { title: 'Pijas', names: ['pija', 'pijas'] },
    { title: 'Rondanas', names: ['rondana', 'rondanas'] },
    { title: 'Taquetes', names: ['taquete', 'taquetes'] },
    { title: 'Tornillos', names: ['tornillo', 'tornillos', 'tornilleria'] },
    { title: 'Poliuretano', names: ['poliuretano', 'poliretano'] },
] as const;

type GroupRules = readonly (readonly [string, readonly string[]])[];

const matchGroup = (name: string, rules: GroupRules = []) =>
    rules.find(([, terms]) => terms.some((term) => name.includes(` ${term} `)))?.[0];

const classifyLabel = (name: string) => {
    const words = name
        .normalize('NFD')
        .replace(/\p{M}+/gu, '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => /^[a-z]/.test(word) && !separators.has(word));
    const firstProductWord = words.findIndex((word) => !colors.has(word));

    if (firstProductWord === -1) return { title: undefined };

    const product = words.slice(firstProductWord);
    const family = product[0]!;
    const productName = `${product.join(' ')} `;
    const groupName = ` ${productName}`;

    if (family === 'vinil' || family === 'vinilo') {
        const isCutVinyl = product.includes('corte');
        const group = matchGroup(groupName, vinylGroups);

        return {
            title: isCutVinyl ? 'Vinil de corte' : 'Vinil',
            group: group && (isCutVinyl ? group : `Vinil ${group.toLocaleLowerCase('es-MX')}`),
        };
    }

    if (family === 'lona' || family === 'lonas') {
        return { title: matchGroup(groupName, lonaFamilies) ?? 'Lona' };
    }

    const rule = familiesByName.find(({ names }) =>
        names.some((alias) => productName.startsWith(`${alias} `)),
    );

    if (rule) {
        return {
            title: rule.title,
            group: matchGroup(groupName, 'groups' in rule ? rule.groups : undefined),
        };
    }

    return { title: family[0]!.toUpperCase() + family.slice(1) };
};

interface LabelFamily<Row> {
    title: string;
    type: string;
    labels: Row[];
    groups: Map<string, Row[]>;
}

export const groupBarcodeLabels = <Row extends { name: string; type: LabelFamily<Row>['type'] }>(
    rows: Row[],
) => {
    const families = new Map<string, LabelFamily<Row>>();

    for (const row of rows) {
        const { title = row.type === 'CONSUMABLE' ? 'Consumibles' : 'Materiales', group } =
            classifyLabel(row.name);
        const key = `${row.type}:${title}`;
        const family: LabelFamily<Row> = families.get(key) ?? {
            title,
            type: row.type,
            labels: [],
            groups: new Map<string, Row[]>(),
        };

        if (group) {
            const labels = family.groups.get(group) ?? [];
            labels.push(row);
            family.groups.set(group, labels);
        } else {
            family.labels.push(row);
        }

        families.set(key, family);
    }

    return [...families.values()]
        .sort((a, b) => a.title.localeCompare(b.title, 'es-MX') || a.type.localeCompare(b.type))
        .map((family) => ({
            title: family.title,
            type: family.type,
            sections: [
                ...(family.labels.length ? [{ title: '', labels: family.labels }] : []),
                ...[...family.groups]
                    .sort(([a], [b]) => a.localeCompare(b, 'es-MX'))
                    .map(([title, labels]) => ({ title, labels })),
            ],
        }));
};
