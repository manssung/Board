import React from 'react';

export default function AiNoResult({ coverage = [] }) {
  const explanations = coverage.filter(item => item && (item.request || item.reason));
  return <section className="ai-no-result-panel" aria-label="추천 조건 없음 분석 결과">
    {explanations.length === 0 && <div className="ai-empty-state ai-no-result-state">
      <span aria-hidden="true">?</span>
      <strong>추천할 조건을 찾지 못했습니다.</strong>
      <p>조건 목록을 직접 확인하거나 문의 내용을 구체적으로 작성해 주세요. 저장된 분석 설명이 없습니다.</p>
    </div>}
    {explanations.length > 0 && <div className="ai-no-result-reasons">
      <h4>AI 검토 의견 · 담당자 확인용</h4>
      {explanations.map((item, index) => <article key={index}>
        {item.request && <strong>{item.request}</strong>}
        <p>{item.reason || '이 요청을 제공된 조건으로 표현할 수 있는지 확인이 필요합니다.'}</p>
      </article>)}
      <small>AI의 판단 근거입니다. 실제 지원 여부는 해당 증권사의 조건 목록과 HTS에서 확인해 주세요.</small>
    </div>}
  </section>;
}
