import { useCallback, useReducer } from 'react';
import { conditionPreviewReducer, getConditionPreview, initialConditionPreviewState } from '../util/conditionPreviewState';

export default function useConditionPreview(result, generatedText = result.detail || '') {
  const [state, dispatch] = useReducer(conditionPreviewReducer, initialConditionPreviewState);
  const setText = useCallback(text => dispatch({ type: 'EDIT_TEXT', text }), []);
  const reset = useCallback(() => dispatch({ type: 'RESET' }), []);
  const changeSettings = useCallback((nextResult, nextText = nextResult.detail || '') => {
    dispatch({ type: 'CHANGE_SETTINGS', before: generatedText, after: nextText, error: nextResult.error });
  }, [generatedText]);
  return { ...getConditionPreview(state, result), setText, changeSettings, reset };
}
