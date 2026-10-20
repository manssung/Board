import { mergeConditionPreview } from './mergeConditionPreview';

export const initialConditionPreviewState = { mode: 'automatic', text: '', error: '' };
const MERGE_ERROR = '직접 작성한 문구에 설정 변경을 자동 반영하지 못했습니다. 문구를 직접 수정하거나 ‘위 설정으로 문구 다시 만들기’를 눌러 주세요.';

// Every transition keeps the text and validation state together.
export function conditionPreviewReducer(state, action) {
  switch (action.type) {
    case 'RESET':
      return initialConditionPreviewState;
    case 'EDIT_TEXT':
      return action.text === null
        ? initialConditionPreviewState
        : { mode: 'manual', text: action.text, error: '' };
    case 'CHANGE_SETTINGS': {
      if (state.mode === 'automatic' || !state.text.trim()) return initialConditionPreviewState;
      const merged = mergeConditionPreview(state.text, action.before, action.after);
      if (merged === null || action.error) {
        return { mode: 'conflict', text: state.text, error: action.error || MERGE_ERROR };
      }
      return { mode: 'manual', text: merged, error: '' };
    }
    default:
      return state;
  }
}

export function getConditionPreview(state, result) {
  const isManual = state.mode !== 'automatic';
  return {
    detail: isManual ? state.text : result.detail ?? '',
    error: state.mode === 'conflict' ? state.error : isManual
      ? (!state.text.trim() ? '적용할 조건 문구를 입력해 주세요.' : '')
      : result.error,
    isManual,
  };
}
