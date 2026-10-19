const { formatConditionDetail } = require('./formatConditionDetail');
const { applyTemplate } = require('./conditionTemplate');
function normalizeAiResult(data, conditionList) {
  const rawList = Array.isArray(data.matches) ? data.matches : [];
  const seenIndex = new Set();
  const matchedItems = [];
  let rejected = false;

  rawList.forEach((result) => {
    const matchedIndex = Number(result?.originalIndex);
    if (seenIndex.has(matchedIndex)) return;
    if (
      Number.isInteger(matchedIndex) && result?.originalIndex != null &&
      matchedIndex !== -1 &&
      conditionList[matchedIndex] &&
      !seenIndex.has(matchedIndex)
    ) {
      const source = conditionList[matchedIndex];
      let detail = applyTemplate(source.detail, result);
      // A valid catalogue condition remains a reviewable draft even when settings cannot be mapped.
      const retainDraft = (detail === null || result.confidence === 'low') && typeof source.detail === 'string' && source.detail.trim().length > 0;
      const requiresConfirmation = result.requiresConfirmation === true || retainDraft;
      if (retainDraft) detail = source.detail;
      if (detail === null) {
        rejected = true;
        return;
      }
      seenIndex.add(matchedIndex);
      matchedItems.push({
        ...conditionList[matchedIndex],
        detail: formatConditionDetail(detail),
        aiReason: typeof result.reason === 'string' ? result.reason.trim() : '',
        aiConfidence: ['high', 'medium', 'low'].includes(String(result.confidence).toLowerCase())
          ? String(result.confidence).toLowerCase()
          : 'medium',
        nextOperator: result.nextOperator === 'or' ? 'or' : 'and',
        requiresConfirmation,
        confirmationNote: requiresConfirmation ? [typeof result.confirmationNote === 'string' ? result.confirmationNote.trim() : '', retainDraft ? '관련 조건 후보입니다. 요청 설정을 확정하지 못해 원본 기본값을 유지했습니다. 담당자가 수치·비교 방식·기간을 수정하거나 제외해 주세요.' : ''].filter(Boolean).join(' ') || '요청 수치와 비교 방식을 확인해 주세요.' : '',
      });
    } else { rejected = true; }
  });

  const coverage = Array.isArray(data.coverage)
    ? data.coverage.filter((item) => item && typeof item.request === 'string').map((item) => ({
      request: item.request.trim(),
      status: item.status === 'covered' ? 'covered' : 'needs_confirmation',
      reason: typeof item.reason === 'string' ? item.reason.trim() : '',
    })).filter((item) => item.request)
    : [];

  // Keep usable drafts; missing catalogue entries require reviewing the remaining logical links.
  if (rejected) matchedItems.forEach(item => {
    item.requiresConfirmation = true;
    item.confirmationNote = [item.confirmationNote, '일부 후보를 목록에서 확인하지 못했습니다. 조건 누락과 AND/OR 연결을 검토해 주세요.'].filter(Boolean).join(' ');
  });
  if (rejected || matchedItems.length === 0 || matchedItems.some(item=>item.requiresConfirmation)) {
    coverage.forEach((item) => {
      item.status = 'needs_confirmation';
      item.reason = '추천 조건의 수치·비교 방식 또는 요청 반영 여부를 확인해야 합니다. ' + item.reason;
    });
  }
  if (rejected && coverage.length === 0) coverage.push({ request: '추천 조건 검증', status: 'needs_confirmation', reason: '원본 입력 형식과 맞지 않거나 근거가 부족한 조건이 있어 재확인이 필요합니다.' });
  if (coverage.length === 0) matchedItems.filter(item => item.requiresConfirmation).forEach(item => {
    coverage.push({ request: item.path || '추천 조건 설정 확인', status: 'needs_confirmation', reason: item.confirmationNote });
  });
  return { conditions: matchedItems, coverage };
}
module.exports = { normalizeAiResult };
