// Helpers for a language re-render that must not steal focus or scroll.
const TYPED_FIELDS = "textarea, input:not([type=radio]):not([type=checkbox]):not([type=file]):not([type=hidden])";

export function captureTyped(root: ParentNode): string[] {
  return Array.from(root.querySelectorAll<HTMLInputElement>(TYPED_FIELDS)).map((field) => field.value);
}

export function restoreTyped(root: ParentNode, values: readonly string[]): void {
  root.querySelectorAll<HTMLInputElement>(TYPED_FIELDS).forEach((field, index) => {
    const value = values[index];
    if (value) field.value = value;
  });
}

export function focusLanguageSelect(header: ParentNode): void {
  header.querySelector<HTMLSelectElement>("[data-language]")?.focus({ preventScroll: true });
}
