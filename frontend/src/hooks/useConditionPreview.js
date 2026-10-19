import { useCallback, useState } from 'react';
import { mergeConditionPreview } from '../util/mergeConditionPreview';

export default function useConditionPreview(result, generatedText = result.detail || '') {
  const [manualText, setManualText] = useState(null);
  const [conflict, setConflict] = useState('');
  const setText = useCallback(text => { setManualText(text); setConflict(''); }, []);
  const reset = () => { setManualText(null); setConflict(''); };
  const changeSettings = (nextResult, nextText = nextResult.detail || '') => {
    if (manualText === null || !manualText.trim()) { reset(); return; }
    const merged = mergeConditionPreview(manualText, generatedText, nextText);
    if (merged === null || nextResult.error) {
      setConflict(nextResult.error || '직접 작성한 문구에 설정 변경을 자동 반영하지 못했습니다. 문구를 직접 수정하거나 ‘위 설정으로 문구 다시 만들기’를 눌러 주세요.');
      return;
    }
    setManualText(merged);
    setConflict('');
  };
  const detail = manualText ?? result.detail ?? '';
  const error = conflict || (manualText === null ? result.error : !manualText.trim() ? '적용할 조건 문구를 입력해 주세요.' : '');
  return { detail, error, isManual: manualText !== null, setText, changeSettings, reset };
}
