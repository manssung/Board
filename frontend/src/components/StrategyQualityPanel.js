import React, { useMemo } from 'react';
import { buildStrategyIssues, getAiChangeSummary } from '../util/strategyQuality';

export default function StrategyQualityPanel({ conditions, aiRecommendationCount, remainingAiDraftCount, onFocusCondition }) {
  const issues = useMemo(() => buildStrategyIssues(conditions), [conditions]);
  const changes = useMemo(() => getAiChangeSummary(conditions, aiRecommendationCount, remainingAiDraftCount), [conditions, aiRecommendationCount, remainingAiDraftCount]);
  const hasAiHistory = aiRecommendationCount > 0 || changes.applied > 0;
  if (!issues.length && !hasAiHistory) return null;
  return <section className="strategy-quality-panel" aria-label="전략 작업 점검">
    {issues.length > 0 && <div className="strategy-quality-content">
      <div className="quality-summary warning"><strong>현재 조건식 확인 항목 {issues.length}건</strong><span>빈 설정값·숫자 범위·중복을 점검합니다.</span></div>
      {issues.map((issue, index) => <button type="button" className={`quality-issue ${issue.type}`} key={`${issue.index}-${index}`} onClick={() => onFocusCondition(issue.index)}>
        <span>{issue.type === 'error' ? '오류' : '확인'}</span><strong>{issue.title}</strong><em>{issue.action} →</em>
      </button>)}
    </div>}
    {hasAiHistory && <details className="quality-change-details">
      <summary>AI 변경 내역</summary>
      <div className="strategy-quality-content quality-change-grid">
        <div><span>AI 추천 적용</span><strong>{changes.applied}</strong></div>
        <div><span>적용 후 수정</span><strong>{changes.modified}</strong></div>
        <div><span>직접 추가</span><strong>{changes.manual}</strong></div>
        <div><span>미적용·제외</span><strong>{changes.excluded}</strong></div>
      </div>
    </details>}
  </section>;
}
