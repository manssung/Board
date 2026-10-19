import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import AiNoResult from './AiNoResult';
import { useAiWorkflow } from '../hooks/useAiWorkflow';
import { normalizeAiResult } from '../util/normalizeAiResult';
import { readInboxAnalysis, writeInboxAnalysis } from '../util/inboxAnalysisCache';

let container, root, workflow;
function Harness() {
  workflow = useAiWorkflow();
  return workflow.aiWorkflowPhase === 'no_result' ? <AiNoResult coverage={workflow.lastAiResult?.coverage} /> : <div>다른 작업</div>;
}
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; container=document.createElement('div'); document.body.appendChild(container); root=createRoot(container); window.localStorage.clear(); });
afterEach(async () => { await act(async () => root.unmount()); container.remove(); delete global.IS_REACT_ACT_ENVIRONMENT; });
const reason = '제공된 조건 목록에는 ADX의 +DI(PDI) 값이 전날 대비 상승했는지 직접 비교하는 조건이 없습니다. ADX 자체의 추세, 반전, 또는 ADX와 ADXR의 비교 조건만 존재합니다.';

test.each([false, true])('조건 0개인 분석도 AI 검토 이유를 보존하고 표시한다 (저장 결과: %s)', async (cached) => {
  await act(async () => root.render(<Harness />));
  let result = normalizeAiResult({ matches: [], coverage: [{ request: '+DI가 전날 대비 상승', status: 'needs_confirmation', reason }] }, []);
  if (cached) {
    const inquiry = { id: 'no-result-reason', broker: 'KB증권', query: '+DI가 전날 대비 상승' };
    writeInboxAnalysis(inquiry, result);
    result = readInboxAnalysis(inquiry).result;
  }
  await act(async () => workflow.setNoAiResults({ count: 0, coverage: result.coverage }));
  expect(container.textContent).toContain('AI 검토 의견 · 담당자 확인용');
  expect(container.textContent).toContain('+DI가 전날 대비 상승');
  expect(container.textContent).toContain(reason);
  expect(container.textContent).not.toContain('추천할 조건을 찾지 못했습니다.');
  expect(container.querySelector('.ai-empty-state')).toBeNull();
  await act(async () => workflow.startAiWorkflow());
  expect(container.textContent).not.toContain(reason);
});

test('설명이 없는 기존 결과는 공통 안내를 표시하고 임의의 이유를 만들지 않는다', async () => {
  await act(async () => root.render(<Harness />));
  await act(async () => workflow.setNoAiResults());
  expect(container.textContent).toContain('저장된 분석 설명이 없습니다.');
  expect(container.querySelector('.ai-no-result-reasons')).toBeNull();
});
