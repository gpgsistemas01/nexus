import { randomUUID } from 'node:crypto';
import { normalizeDecimal } from '../../../shared/utils/numberUtils.js';

export const groupIssueRollStrips = (strips, stockKey) => {
    const groups = new Map();
    for (const strip of strips) {
        const key = `${stockKey(strip)}:${strip.rollGroup}`;
        if (!groups.has(key)) {
            groups.set(key, { sourceMovementDetailId: randomUUID(), strips: [], length: 0 });
        }
        const group = groups.get(key);
        group.strips.push(strip);
        group.length = normalizeDecimal(group.length + Number(strip.quantity));
    }
    return [...groups.values()];
};
