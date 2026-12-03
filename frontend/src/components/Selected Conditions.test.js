import React, {act, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import SelectedConditions from './Selected Conditions';

let root, container;
function Harness() {
  const [conditions, setConditions] = useState([{path: '거래대금', detail: 'RSI[14,6] 거래대금 1000000원'}]);
  return <SelectedConditions selectedConditions={conditions} onCommentChange={(index, comment) => setConditions(list => list.map((condition, i) => i === index ? {...condition, comment} : condition))} />;
}
beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<Harness />));
  await act(async () => Simulate.click(container.querySelector('.inline-condition-summary')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete global.IS_REACT_ACT_ENVIRONMENT;
});
const edit = async (raw, position = raw.length) => {
  const input = container.querySelector('.inline-condition-value');
  await act(async () => {
    input.value = raw;
    input.setSelectionRange(position, position);
    Simulate.change(input);
  });
  return input;
};
test('수정창을 열 때 기존 숫자에도 쉼표를 표시한다', () => {
  expect(container.querySelector('.inline-condition-value').value).toBe('RSI[14,6] 거래대금 1,000,000원');
});
test('입력 중 천 단위 표기를 적용하고 숫자 중간의 커서를 유지한다', async () => {
  const input = await edit('거래대금 1234500원 이상', '거래대금 1234'.length);
  expect(input.value).toBe('거래대금 1,234,500원 이상');
  expect(input.selectionStart).toBe('거래대금 1,234'.length);
});
test('금액과 함께 편집해도 RSI 인자 구분과 소수를 유지한다', async () => {
  const input = await edit('RSI[14,6] 거래대금 -1000000.50원');
  expect(input.value).toBe('RSI[14,6] 거래대금 -1,000,000.50원');
  expect(input.selectionStart).toBe(input.value.length);
});
test('지표 인자 사이의 쉼표를 입력한 위치를 유지한다', async () => {
  const input = await edit('RSI[14,] 거래대금 1000원', 'RSI[14,'.length);
  expect(input.value).toBe('RSI[14,] 거래대금 1,000원');
  expect(input.selectionStart).toBe('RSI[14,'.length);
});

test('Delete로 천 단위 쉼표를 지운 뒤 다음 숫자를 편집할 수 있다', async () => {
  await edit('거래대금 1000원');
  const input = container.querySelector('.inline-condition-value');
  await act(async () => {
    input.value = '거래대금 1000원';
    input.setSelectionRange('거래대금 1'.length, '거래대금 1'.length);
    Simulate.change(input, {nativeEvent: {inputType: 'deleteContentForward'}});
  });
  expect(input.value).toBe('거래대금 1,000원');
  expect(input.selectionStart).toBe('거래대금 1,'.length);
});

 test('단위 없는 숫자는 지표 인자일 수 있으므로 콤마를 추가하지 않는다', async () => {
  let input = await edit('');
  for (const digit of '999999999') {
    const cursor = input.selectionStart;
    input = await edit(input.value.slice(0, cursor) + digit + input.value.slice(cursor), cursor + 1);
  }
  expect(input.value).toBe('999999999');
  expect(input.selectionStart).toBe(input.value.length);
});

test('기존 금액 중간에 숫자를 추가해도 쉼표와 커서를 정리한다', async () => {
  const input = await edit('거래대금 1,2345,567원', '거래대금 1,2345'.length);
  expect(input.value).toBe('거래대금 12,345,567원');
  expect(input.selectionStart).toBe('거래대금 12,345'.length);
});

test('이동평균 인자를 직접 수정해도 금액처럼 합치지 않는다', async () => {
  const input=await edit('종가 기준 5,20,60 단순 이평이 정배열');
  expect(input.value).toBe('종가 기준 5,20,60 단순 이평이 정배열');
});

test('개발 환경이 아니어도 지원 조건의 상세설정 버튼을 제공한다',async()=>{
 await act(async()=>root.render(<SelectedConditions selectedConditions={[{broker:'NH증권',path:'이동평균 배열',detail:'종가 기준 5,20,60 단순 이평이 정배열',inputSchema:settingsSchema}]} onCommentChange={()=>{}}/>));
 expect([...container.querySelectorAll('button')].some(button=>button.textContent==='상세 설정')).toBe(true);
});

const settingsSchema={kind:'settings',name:'주가 기준',template:'(C1) 기준',fields:[{packet:'C1',type:'select',defaultValue:'종가',options:[{value:'종가',label:'종가'},{value:'시가',label:'시가'}]}]};
function SettingsHarness(){
 const [conditions,setConditions]=useState([{broker:'NH증권',path:'주가 기준',detail:'종가 기준',inputSchema:settingsSchema}]);
 return <SelectedConditions selectedConditions={conditions} onCommentChange={(index,comment)=>setConditions(list=>list.map((condition,i)=>i===index?{...condition,comment}:condition))}/>;
}
test('본문과 상세설정 버튼이 같은 편집기를 열고 취소하면 문장 편집창도 남지 않는다',async()=>{
 await act(async()=>root.render(<SettingsHarness/>));
 await act(async()=>Simulate.click(container.querySelector('.inline-condition-summary')));
 expect(container.querySelector('.condition-settings-panel')).not.toBeNull();expect(container.querySelector('.inline-condition-value')).toBeNull();
 const findButton=text=>[...container.querySelectorAll('button')].find(button=>button.textContent===text);
 await act(async()=>Simulate.click(findButton('취소')));
 expect(container.querySelector('.condition-settings-panel')).toBeNull();expect(container.querySelector('.inline-condition-value')).toBeNull();
 await act(async()=>Simulate.click(container.querySelector('.settings-open-button')));
 expect(container.querySelector('[aria-label="주가 기준 C1"]').value).toBe('종가');
});
test('본문에서 설정 변경 후 적용하면 패널이 닫히고 본문에 변경값을 표시한다',async()=>{
 await act(async()=>root.render(<SettingsHarness/>));
 await act(async()=>Simulate.click(container.querySelector('.inline-condition-summary')));
 await act(async()=>{const select=container.querySelector('[aria-label="주가 기준 C1"]');select.value='시가';Simulate.change(select);});
 expect(container.querySelector('.condition-settings-panel')).not.toBeNull();
 await act(async()=>Simulate.click(container.querySelector('.settings-apply')));
 expect(container.querySelector('.condition-settings-panel')).toBeNull();expect(container.querySelector('.compact-condition-value').textContent).toBe('시가 기준');
 expect(container.querySelector('.inline-condition-value')).toBeNull();
});

function InlineAmountHarness() {
 const [conditions,setConditions]=useState([{
  broker:'미래에셋증권',path:'가격/거래량>거래량조건>거래대금 범위',detail:'0봉전 거래대금이 100백만 이상 500백만 이하',
  inputSchema:{kind:'inline',name:'거래대금 범위',template:'(C1)봉전 거래대금이 (C2)백만 이상 (C3)백만 이하',fields:['0','100','500'].map((defaultValue,i)=>({packet:`C${i+1}`,type:'number',defaultValue}))}
 }]);
 return <SelectedConditions selectedConditions={conditions} onCommentChange={(index,comment)=>setConditions(list=>list.map((condition,i)=>i===index?{...condition,comment}:condition))}/>;
}

test('미래에셋 거래대금 범위 적용 후 편집기를 접고 다시 열어도 수정값을 유지한다',async()=>{
 await act(async()=>root.render(<InlineAmountHarness/>));
 await act(async()=>Simulate.click(container.querySelector('.inline-condition-summary')));
 await act(async()=>{const input=container.querySelector('[aria-label="거래대금 범위 C3"]');input.value='50999';Simulate.change(input);});
 expect(container.querySelector('.settings-apply').disabled).toBe(false);
 await act(async()=>Simulate.click(container.querySelector('.settings-apply')));
 expect(container.querySelector('.kb-inline-editor')).toBeNull();
 expect(container.querySelector('.compact-condition-value').textContent).toBe('0봉전 거래대금이 100백만 이상 50,999백만 이하');
 await act(async()=>Simulate.click(container.querySelector('.inline-condition-summary')));
 expect(container.querySelector('[aria-label="거래대금 범위 C3"]').value).toBe('50999');
});

function ReorderSettingsHarness({duplicate=false}){
 const [conditions,setConditions]=useState((duplicate?['같은 조건','같은 조건']:['첫 조건','둘째 조건']).map(path=>({broker:'NH증권',path,detail:'종가 기준',inputSchema:settingsSchema})));
 return <SelectedConditions selectedConditions={conditions} onCommentChange={(index,comment)=>setConditions(list=>list.map((c,i)=>i===index?{...c,comment}:c))} onMove={(index)=>setConditions(list=>[list[1],list[0]])} onRemove={index=>setConditions(list=>list.filter((_,i)=>i!==index))}/>;
}
test('순서를 바꿔도 미적용 설정과 적용 대상이 같은 조건을 따라간다',async()=>{
 await act(async()=>root.render(<ReorderSettingsHarness/>));
 await act(async()=>Simulate.click(container.querySelectorAll('.inline-condition-summary')[0]));
 await act(async()=>{const select=container.querySelector('[aria-label="주가 기준 C1"]');select.value='시가';Simulate.change(select);});
 await act(async()=>Simulate.click(container.querySelector('[title="아래로 이동"]')));
 expect(container.querySelector('[aria-label="주가 기준 C1"]').value).toBe('시가');
 expect(container.querySelector('.condition-settings-panel').closest('.selected-item').textContent).toContain('첫 조건');
 await act(async()=>Simulate.click(container.querySelector('.settings-apply')));
 const summaries=[...container.querySelectorAll('.inline-condition-summary')];expect(summaries[1].textContent).toContain('시가 기준');expect(summaries[0].textContent).toContain('종가 기준');
});
test('편집 중 앞의 조건을 삭제해도 편집 대상과 미적용 설정을 유지한다',async()=>{
 await act(async()=>root.render(<ReorderSettingsHarness/>));
 await act(async()=>Simulate.click(container.querySelectorAll('.inline-condition-summary')[1]));
 await act(async()=>{const select=container.querySelector('[aria-label="주가 기준 C1"]');select.value='시가';Simulate.change(select);});
 await act(async()=>Simulate.click(container.querySelector('[title="삭제"]')));
 expect(container.querySelector('[aria-label="주가 기준 C1"]').value).toBe('시가');
 expect(container.querySelector('.condition-settings-panel').closest('.selected-item').textContent).toContain('둘째 조건');
});

test('같은 조건을 두 번 추가한 경우에도 이동 중인 편집 초안을 다른 복사본과 섞지 않는다',async()=>{
 await act(async()=>root.render(<ReorderSettingsHarness duplicate/>));
 await act(async()=>Simulate.click(container.querySelectorAll('.inline-condition-summary')[0]));
 await act(async()=>{const select=container.querySelector('[aria-label="주가 기준 C1"]');select.value='시가';Simulate.change(select);});
 await act(async()=>Simulate.click(container.querySelector('[title="아래로 이동"]')));
 expect(container.querySelector('[aria-label="주가 기준 C1"]').value).toBe('시가');
 await act(async()=>Simulate.click(container.querySelector('.settings-apply')));
 const summaries=[...container.querySelectorAll('.inline-condition-summary')];expect(summaries[1].textContent).toContain('시가 기준');expect(summaries[0].textContent).toContain('종가 기준');
});
