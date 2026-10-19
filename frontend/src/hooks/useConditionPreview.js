import { useState } from 'react';

export default function useConditionPreview(result) {
  const [manualText, setManualText] = useState(null);
  const detail = manualText ?? result.detail ?? '';
  const error = manualText === null ? result.error : !manualText.trim() ? '적용할 조건 문구를 입력해 주세요.' : '';
  return { detail, error, isManual: manualText !== null, setText: setManualText, resumeIfEmpty: () => setManualText(previous => previous !== null && !previous.trim() ? null : previous), reset: () => setManualText(null) };
}
