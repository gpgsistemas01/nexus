import { floorCost } from '@nexus/numbers';

type NumericDisplayValue = string | number | null | undefined;
type NumberDisplayOptions = Pick<Intl.NumberFormatOptions, 'useGrouping'>;
const QUANTITY_DECIMAL_DIGITS = 2;

const formatNumber = (value: NumericDisplayValue, options: Intl.NumberFormatOptions) =>
    value == null ? '—' : Number(value).toLocaleString('es-MX', options);

export const numberText = (value: NumericDisplayValue) =>
    formatNumber(value, { maximumFractionDigits: 6 });

export const currencyText = (value: NumericDisplayValue, maximumFractionDigits = 2) =>
    formatNumber(value == null ? value : floorCost([value], maximumFractionDigits), {
        style: 'currency',
        currency: 'MXN',
        maximumFractionDigits,
    });

export const quantityWithTwoDecimalsText = (
    value: NumericDisplayValue,
    options: NumberDisplayOptions = {},
) => {
    const displayValue =
        value != null && Math.abs(Number(value)) < 0.5 * 10 ** -QUANTITY_DECIMAL_DIGITS ? 0 : value;
    return formatNumber(displayValue, {
        maximumFractionDigits: QUANTITY_DECIMAL_DIGITS,
        minimumFractionDigits: QUANTITY_DECIMAL_DIGITS,
        ...options,
    });
};

export const convertedQuantityText = (
    value: NumericDisplayValue,
    _unitMeasure: string,
    options: NumberDisplayOptions = {},
) => quantityWithTwoDecimalsText(value, options);
