// Merge only the part changed by a setting. Keep unrelated user text intact.
export function mergeConditionPreview(text, before, after) {
  before = String(before || '').trim();
  after = String(after || '').trim();
  if (before === after) return text;
  if (!before) return null;
  const insert = (at, length, replacement) => {
    let rest = text.slice(at + length);
    if (!length && /^\s*(이상|이하|초과|미만)\s*$/.test(replacement)) rest = rest.replace(/^\s*(이상|이하|초과|미만)/, '');
    return text.slice(0, at) + replacement + rest;
  };
  const whole = text.indexOf(before);
  if (whole >= 0 && text.indexOf(before, whole + before.length) < 0) {
    if (after.startsWith(before)) return insert(whole + before.length, 0, after.slice(before.length));
    return text.slice(0, whole) + after + text.slice(whole + before.length);
  }
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = before.length, nextEnd = after.length;
  while (end > start && nextEnd > start && before[end - 1] === after[nextEnd - 1]) { end--; nextEnd--; }
  const oldPart = before.slice(start, end), newPart = after.slice(start, nextEnd);
  // A replacement needs surrounding context; matching a bare digit is ambiguous.
  for (const size of [16, 8, 4, 3]) {
    const left = before.slice(Math.max(0, start - size), start);
    const right = before.slice(end, end + size);
    const anchor = left + oldPart + right;
    if (!anchor || (!left && !right)) continue;
    const at = text.indexOf(anchor);
    if (at < 0 || text.indexOf(anchor, at + anchor.length) >= 0) continue;
    return insert(at + left.length, oldPart.length, newPart);
  }
  return null;
}
