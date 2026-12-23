export const roundTo = (value, decimals = 6) => {
    const factor = 10 ** decimals;
    return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
};

const decimalParts = value => {
    const [mantissa, exponent = '0'] = String(value ?? 0).trim().toLowerCase().split('e');
    const [whole, fraction = ''] = mantissa.split('.');
    return { coefficient: BigInt(whole + fraction), scale: fraction.length - Number(exponent) };
};

// Calcula el piso en decimal para conservar los importes que ya tienen la precisión requerida.
export const floorCost = (factors, decimals = 6, divisor = 1) => {
    if (!Number.isFinite(Number(divisor)) || !(Number(divisor) > 0)
        || factors.some(value => !Number.isFinite(Number(value)))) return NaN;

    let numerator = 1n;
    let scale = decimals;
    for (const factor of factors) {
        const { coefficient, scale: factorScale } = decimalParts(factor);
        numerator *= coefficient;
        scale -= factorScale;
    }
    const denominatorParts = decimalParts(divisor);
    scale += denominatorParts.scale;
    const denominator = denominatorParts.coefficient * 10n ** BigInt(Math.max(-scale, 0));
    numerator *= 10n ** BigInt(Math.max(scale, 0));

    const quotient = numerator / denominator;
    const adjustment = numerator % denominator < 0n ? 1n : 0n;
    return Number(quotient - adjustment) / 10 ** decimals;
};

const FLOAT_EPSILON = 0.000001;

export const normalizeDecimal = (value) => {

    const rounded = roundTo(value);

    return Math.abs(rounded) <= FLOAT_EPSILON
        ? 0
        : rounded;
};
