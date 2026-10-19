import React from 'react';

export default function EditableConditionPreview({ value, onChange, isManual, onReset }) {
  return <div className="settings-preview">
    <label>
      <span>적용할 조건 미리보기</span>
      <textarea aria-label="적용할 조건 미리보기" rows={3} value={value} onChange={event => onChange(event.target.value)} placeholder="적용할 조건 문구를 입력하세요" />
    </label>
    <small>문구를 직접 수정할 수 있습니다. 예: 최근 5봉 이내 1회 발생</small>
    {isManual && <div className="settings-manual-preview">
      <small>직접 수정한 문구가 적용됩니다. 위 설정을 바꿔도 작성한 문구는 유지됩니다.</small>
      <button type="button" onClick={onReset}>위 설정으로 문구 다시 만들기</button>
    </div>}
  </div>;
}
