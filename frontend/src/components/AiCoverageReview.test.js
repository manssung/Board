import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import AiCoverageReview from './AiCoverageReview';
import { readInboxAnalysis, writeInboxAnalysis } from '../util/inboxAnalysisCache';

let container, root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT=true; container=document.createElement('div'); document.body.appendChild(container); root=createRoot(container); window.localStorage.clear(); });
afterEach(async () => { await act(async () => root.unmount()); container.remove(); delete global.IS_REACT_ACT_ENVIRONMENT; });

test('저장된 일부 추천의 미반영 이유와 수치 미확정 이유를 모두 보여주고 반영된 항목은 제외한다', async () => {
  const inquiry={id:'partial-coverage',broker:'KB증권',query:'상승률, 거래대금, 시가총액'};
  const result={conditions:[{path:'등락율 범위'}], coverage:[
    {request:'상승률 10% 이상',status:'covered',reason:'등락율 범위에 반영했습니다.'},
    {request:'거래대금 1천억 이상',status:'needs_confirmation',reason:'비교 방식을 확인해야 합니다.'},
    {request:'시가총액 5조 이하',status:'needs_confirmation',reason:'해당 요청을 표현하는 조건을 찾지 못했습니다.'},
  ]};
  writeInboxAnalysis(inquiry,result);
  await act(async () => root.render(<AiCoverageReview coverage={readInboxAnalysis(inquiry).result.coverage} />));
  expect(container.textContent).toContain('2건');
  expect(container.textContent).toContain('비교 방식을 확인해야 합니다.');
  expect(container.textContent).toContain('해당 요청을 표현하는 조건을 찾지 못했습니다.');
  expect(container.textContent).not.toContain('등락율 범위에 반영했습니다.');
});

test.each([undefined, [], [{request:'거래대금',status:'covered',reason:'반영 완료'}]])('확인할 항목이 없으면 영역을 표시하지 않는다: %j', async coverage => {
  await act(async () => root.render(<AiCoverageReview coverage={coverage} />));
  expect(container.querySelector('section')).toBeNull();
});
