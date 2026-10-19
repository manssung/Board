import React from 'react';

export default function EditableConditionPreview({ value, onChange, isManual, onReset }) {
  return <div className="settings-preview">
    <label>
      <span>적용할 조건 미리보기</span>
      <textarea aria-label="적용할 조건 미리보기" rows={3} value={value} onChange={event => onChange(event.target.value)} placeholder="적용할 조건 문구를 입력하세요" />
    </label>
    <small>문구를 직접 수정할 수 있습니다. 예: 최근 5봉 이내 1회 발생</small>
    {isManual && <div className="settings-manual-preview">
      <small>위 설정 변경도 문구에 반영하며, 추가한 설명은 유지합니다. 자동 반영이 어려우면 안내를 확인해 주세요.</small>
      <button type="button" onClick={onReset}>위 설정으로 문구 다시 만들기</button>
    </div>}
  </div>;
}
