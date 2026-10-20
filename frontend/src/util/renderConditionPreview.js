import { formatConditionDetail } from './formatConditionDetail';

// Preview incomplete settings too; builders remain responsible for validation.
export function renderConditionPreview(template, values) {
  return formatConditionDetail(String(template || '')
    .replace(/\(([A-Z][A-Z0-9_]*)\)/g, (_, packet) => values[packet] ?? '')
    .replace(/\s+/g, ' ').trim());
}
