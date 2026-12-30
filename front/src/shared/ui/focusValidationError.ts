const invalidField = '.v-input--error, [aria-invalid="true"], [data-field-error]';
const focusable =
    'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex="-1"]';

export const focusValidationError = (container?: HTMLElement | null, exclude?: string) => {
    const invalid = Array.from(container?.querySelectorAll<HTMLElement>(invalidField) ?? []).find(
        (element) => element.getClientRects().length && (!exclude || !element.closest(exclude)),
    );
    if (!invalid) return;

    invalid.scrollIntoView({ block: 'center', inline: 'nearest' });
    const target = invalid.matches(focusable)
        ? invalid
        : invalid.querySelector<HTMLElement>(focusable);
    target?.focus({ preventScroll: true });
};
