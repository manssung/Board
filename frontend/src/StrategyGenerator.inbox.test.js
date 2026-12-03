import React from 'react';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import StrategyGenerator from './StrategyGenerator';
import {writeInboxAnalysis} from './util/inboxAnalysisCache';

const mockInquiry = {id:'101',broker:'신한증권',title:'조건문의',query:'종가가 시가보다 높은 종목',author:'테스트',receivedAt:'2026-11-03 09:00'};
const mockInquiries = [mockInquiry];
const mockGenerate = jest.fn();
jest.mock('./hooks/useUnansweredInquiries',()=>({useUnansweredInquiries:()=>({inquiries:mockInquiries,loading:false,error:'',refresh:()=>{},lastUpdatedAt:null})}));
jest.mock('./hooks/useBrokerData',()=>({useBrokerData:()=>({allConditions:[],isLoading:false,error:null})}));
jest.mock('./hooks/useAiStrategyGenerator',()=>({useAiStrategyGenerator:()=>({isAiLoading:false,generateStrategy:mockGenerate})}));
const result = {conditions:[{broker:'신한증권',path:'주가 비교',detail:'종가가 시가보다 높음',aiReason:'가격 대소 비교'}],coverage:[]};
let root,container;
const click = async label => {
  const button=[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===label);
  expect(button).toBeDefined();
  await act(async()=>button.click());
};
beforeEach(()=>{
  global.IS_REACT_ACT_ENVIRONMENT=true;
  window.localStorage.clear();
  mockGenerate.mockClear();
  container=document.createElement('div');document.body.appendChild(container);root=createRoot(container);
  global.fetch=jest.fn(async()=>({ok:true,json:async()=>({results:{}})}));
});
afterEach(async()=>{
  await act(async()=>root.unmount());container.remove();
  delete global.fetch;delete global.IS_REACT_ACT_ENVIRONMENT;
});

test('저장된 추천이 있는 다른 증권사 문의를 열면 오른쪽에 추천을 표시한다',async()=>{
  writeInboxAnalysis(mockInquiry,result);
  await act(async()=>root.render(<StrategyGenerator/>));
  await act(async()=>container.querySelector('.board-inquiry-row').click());
  expect(container.querySelector('#right-panel').textContent).toContain('종가가 시가보다 높음');
  expect(container.querySelector('.active-inquiry-label').textContent).toContain('조건문의');
  expect(container.querySelector('.ai-inquiry-toolbar .ai-clear-query-button')).not.toBeNull();
  expect(mockGenerate).not.toHaveBeenCalled();
});

test('같은 문의가 나중에 완료되면 다시 선택할 때 저장된 추천을 불러온다',async()=>{
  await act(async()=>root.render(<StrategyGenerator/>));
  await act(async()=>container.querySelector('.board-inquiry-row').click());
  expect(container.querySelector('.inbox-result-state')).not.toBeNull();
  await click('미응답 문의 선택');
  writeInboxAnalysis(mockInquiry,result);
  await act(async()=>container.querySelector('.board-inquiry-row').click());
  expect(container.querySelector('#right-panel').textContent).toContain('종가가 시가보다 높음');
  expect(mockGenerate).not.toHaveBeenCalled();
});

test('로컬 결과가 없어도 공용 저장소에서 추천 조건 없는 검토 의견을 불러온다',async()=>{
  const review={conditions:[],coverage:[{request:mockInquiry.query,status:'needs_confirmation',reason:'가격 비교 설정 확인이 필요합니다.'}]};
  global.fetch.mockResolvedValue({ok:true,json:async()=>({results:{'101':review}})});
  await act(async()=>root.render(<StrategyGenerator/>));
  await act(async()=>container.querySelector('.board-inquiry-row').click());
  expect(container.querySelector('#right-panel').textContent).toContain('가격 비교 설정 확인이 필요합니다.');
  expect(container.querySelector('.workspace-start')).toBeNull();
  expect(mockGenerate).not.toHaveBeenCalled();
});

test('결과 조회 도중 문의를 수정하면 이전 문의의 늦은 응답을 표시하지 않는다',async()=>{
  let finish;
  global.fetch.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
  await act(async()=>root.render(<StrategyGenerator/>));
  await act(async()=>container.querySelector('.board-inquiry-row').click());
  await act(async()=>Simulate.change(container.querySelector('.ai-query-input'),{target:{value:'다른 문의 내용'}}));
  await act(async()=>finish({ok:true,json:async()=>({results:{'101':result}})}));
  expect(container.querySelector('#right-panel').textContent).not.toContain('종가가 시가보다 높음');
  expect(container.querySelector('.ai-query-input').value).toBe('다른 문의 내용');
  expect(mockGenerate).not.toHaveBeenCalled();
});
