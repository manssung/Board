import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import StrategyGenerator from './StrategyGenerator';
import {loadBrokerConditions} from './util/brokerConditions';

jest.mock('./util/brokerConditions',()=>({loadBrokerConditions:jest.fn(),supportsBroker:()=>true}));
jest.mock('./hooks/useUnansweredInquiries',()=>({useUnansweredInquiries:()=>({inquiries:[],loading:false,error:'',lastUpdatedAt:null,refresh:()=>{}})}));

test('첫 로딩 중 입력한 검색어를 유지하고 데이터 도착 즉시 조건을 표시한다',async()=>{
 global.IS_REACT_ACT_ENVIRONMENT=true;
 let resolve;
 loadBrokerConditions.mockReturnValue(new Promise(done=>{resolve=done;}));
 const container=document.createElement('div');document.body.appendChild(container);
 const root=createRoot(container);
 try {
  await act(async()=>root.render(<StrategyGenerator/>));
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='조건식 편집').click());
  await act(async()=>{const select=container.querySelector('#broker-select');select.value='미래에셋증권';Simulate.change(select);});
  const search=container.querySelector('.manual-condition-toolbar input');
  await act(async()=>{search.value='거래대금';Simulate.change(search);});
  expect(container.querySelector('.app-status').textContent).toContain('불러오는 중');
  expect(container.querySelector('[aria-busy="true"]').textContent).toContain('불러오고 있습니다');
  expect(container.textContent).not.toContain('표시할 조건이 없습니다');
  await act(async()=>resolve([{broker:'미래에셋증권',type:'가격/거래량',path:'거래량조건>거래대금 범위',detail:'100백만 이상 500백만 이하'},{type:'가격/거래량',path:'주가 비교',detail:'종가가 시가보다 높음'}]));
  expect(search.value).toBe('거래대금');
  expect(container.querySelector('.condition-item').textContent).toContain('거래대금 범위');
  expect(container.querySelectorAll('.condition-item')).toHaveLength(1);
  expect(container.querySelector('.app-status').textContent).toContain('준비됨');
 } finally {
  await act(async()=>root.unmount());container.remove();delete global.IS_REACT_ACT_ENVIRONMENT;
 }
});
