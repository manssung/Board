import { buildStrategyIssues, getAiChangeSummary, getCatalogHealth } from './strategyQuality';

describe('strategy quality', () => {
  test('빈 설정값과 중복 조건을 찾는다', () => {
    const issues = buildStrategyIssues([
      { type: '가격', path: '종가', comment: '' },
      { type: '가격', path: '종가', comment: '' },
    ]);
    expect(issues.some((issue) => issue.type === 'error')).toBe(true);
    expect(issues.some((issue) => issue.title.includes('중복'))).toBe(true);
  });

  test('실제 카탈로그 상태를 요약한다', () => {
    expect(getCatalogHealth([{ path: '가격 > 종가' }]).tone).toBe('success');
    expect(getCatalogHealth([], { error: '실패' }).tone).toBe('error');
  });

  test('AI 적용·수정·직접 추가를 구분한다', () => {
    const result = getAiChangeSummary([
      { detail: '10 이상', comment: '20 이상', aiReason: '추천' },
      { detail: '거래량 증가', comment: '거래량 증가' },
    ], 3, 1);
    expect(result).toEqual({ applied: 1, modified: 1, manual: 1, excluded: 1 });
  });
});

test('AI 확인 메모는 현재 검증에서 반복하지 않고 실제 범위 오류는 검출한다', () => {
  const items = [{ path:'거래대금', detail:'100원 ~ 50원', requiresConfirmation:true, confirmationNote:'AI 분석 당시 메모' }];
  const issues = buildStrategyIssues(items);
  expect(issues).toHaveLength(1);
  expect(issues[0].title).toContain('범위 시작값');
  expect(issues[0].title).not.toContain('AI 분석 당시 메모');
  expect(buildStrategyIssues([{...items[0], comment:'20원 ~ 50원'}])).toEqual([]);
});

test('단위가 다른 범위를 단순한 숫자 크기로 역전 판정하지 않는다', () => {
  expect(buildStrategyIssues([{path:'금액', detail:'5천원 ~ 1만원'}])).toEqual([]);
  expect(buildStrategyIssues([{path:'금액', detail:'1,000원 ~ 500원'}])[0].type).toBe('error');
});
