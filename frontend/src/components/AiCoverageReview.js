import React from 'react';

export default function AiCoverageReview({ coverage = [], collapsible = false }) {
  const pending = coverage.filter(item => item && item.status === 'needs_confirmation' && (item.request || item.reason));
  if (!pending.length) return null;
  const content = <>
    <p>AI 분석 기준으로 반영하지 못했거나 설정을 확정하지 못한 요청입니다. 아래 이유를 확인해 주세요.</p>
    {pending.map((item, index) => <article key={index}>
      {item.request && <strong>{item.request}</strong>}
      <p>{item.reason || '제공된 조건으로 요청을 반영할 수 있는지 확인이 필요합니다.'}</p>
    </article>)}
    <small>이후 직접 수정한 내용은 이 분석 설명에 자동 반영되지 않습니다.</small>
  </>;
  if (collapsible) return <details className="ai-coverage-review ai-coverage-review-collapsible">
    <summary>AI 분석 당시 확인 항목 <span>{pending.length}건</span></summary>
    <div className="ai-coverage-review-body">{content}</div>
  </details>;
  return <section className="ai-coverage-review" aria-label="미반영 및 추가 확인 항목">
    <h4>미반영·추가 확인 항목 <span>{pending.length}건</span></h4>
    {content}
  </section>;
}
