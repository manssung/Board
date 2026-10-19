import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import TemplateConditionSettings from './TemplateConditionSettings';
let container,root;
beforeEach(()=>{global.IS_REACT_ACT_ENVIRONMENT=true;container=document.createElement('div');document.body.appendChild(container);root=createRoot(container);});
afterEach(async()=>{await act(async()=>root.unmount());container.remove();delete global.IS_REACT_ACT_ENVIRONMENT;});
const condition={broker:'신한증권',detail:'기존 수동 작성 문장',inputSchema:{name:'금액 범위',kind:'inline',template:'(C1)원 ~ (C2)원',fields:[{packet:'C1',type:'number',defaultValue:'10',maxLength:5,allowNegative:false,allowDecimal:false},{packet:'C2',type:'number',defaultValue:'50',maxLength:5,allowNegative:false,allowDecimal:false}]}};
const render=async(props)=>act(async()=>root.render(<TemplateConditionSettings condition={condition} {...props}/>));
const button=()=>container.querySelector('.settings-apply');
const change=async(selector,value)=>act(async()=>{const input=container.querySelector(selector);input.value=value;Simulate.change(input);});
test('읽지 못한 기존 문장은 자동 변경하지 않고 유효한 표시값의 명시적 적용은 허용한다',async()=>{
 const apply=jest.fn();await render({onApply:apply});expect(container.textContent).toContain('원본 기본값을 표시');
 expect(button().disabled).toBe(false);expect(apply).not.toHaveBeenCalled();await act(async()=>Simulate.click(button()));expect(apply).toHaveBeenCalledWith('10원 ~ 50원');
});
test('범위 오류는 차단하고 수정하면 즉시 적용 가능하다',async()=>{
 await render({onApply:()=>{}});await change('[aria-label="금액 범위 C1"]','60');expect(button().disabled).toBe(true);expect(container.querySelector('[role="alert"]').textContent).toContain('범위의 시작값');
 await change('[aria-label="금액 범위 C1"]','20');expect(button().disabled).toBe(false);
});
test('기본 선택이 없는 비교 방식은 이유를 표시하고 사용자가 선택하면 활성화한다',async()=>{
 const choice={...condition,inputSchema:{name:'비교',kind:'settings',template:'(T1)',fields:[{packet:'T1',type:'select',defaultValue:'',options:[{value:'이상',label:'이상'},{value:'이하',label:'이하'}]}]}};
 await render({condition:choice,onApply:()=>{}});expect(button().disabled).toBe(true);expect(container.querySelector('[role="alert"]').textContent).toContain('선택 항목');
 await change('[aria-label="비교 T1"]','이하');expect(button().disabled).toBe(false);
});

test('입력 중 잘라내지 않고 확인된 자릿수는 적용 시 검사한다',async()=>{
 const rank={...condition,inputSchema:{name:'거래대금 변동폭 순위',kind:'inline',template:'상위 (RANK)% 이내',fields:[{packet:'RANK',type:'number',defaultValue:'10',maxLength:2,allowNegative:false,allowDecimal:false}]}};
 await render({condition:rank,onApply:()=>{}});
 expect(container.querySelector('input').hasAttribute('maxlength')).toBe(false);
 await change('input','9999');expect(container.querySelector('input').value).toBe('9999');expect(button().disabled).toBe(true);
 await change('input','99');
 expect(button().disabled).toBe(false);
});

test('미리보기 문구를 직접 수정해서 적용한다',async()=>{
 const apply=jest.fn();await render({onApply:apply});
 await change('textarea','10원 ~ 50원, 최근 5봉 이내 1회 발생');
 await act(async()=>Simulate.click(button()));
 expect(apply).toHaveBeenCalledWith('10원 ~ 50원, 최근 5봉 이내 1회 발생');
});

test('직접 작성한 문구는 설정 변경에도 유지하고 명시적으로 자동 문구로 복구한다',async()=>{
 await render({onApply:jest.fn()});
 await change('textarea','최근 5봉 이내 발생');
 await change('[aria-label="금액 범위 C1"]','20');
 expect(container.querySelector('textarea').value).toBe('최근 5봉 이내 발생');
 const reset=[...container.querySelectorAll('button')].find(item=>item.textContent==='위 설정으로 문구 다시 만들기');
 await act(async()=>Simulate.click(reset));
 expect(container.querySelector('textarea').value).toBe('20원 ~ 50원');
});

test('저장한 직접 작성 문구를 다시 열면 보존하고 빈 문구는 적용하지 않는다',async()=>{
 await render({condition:{...condition,comment:'최근 5봉 이내 발생'},onApply:jest.fn()});
 expect(container.querySelector('textarea').value).toBe('최근 5봉 이내 발생');
 await change('textarea','   ');expect(button().disabled).toBe(true);
 expect(container.querySelector('[role="alert"]').textContent).toContain('문구를 입력');
});

test('직접 작성 후 취소는 적용하지 않고 원본 기본값은 수동 문구를 초기화한다',async()=>{
 const apply=jest.fn(),cancel=jest.fn();await render({onApply:apply,onCancel:cancel});
 await change('textarea','최근 3봉 이내 발생');
 await act(async()=>Simulate.click([...container.querySelectorAll('button')].find(item=>item.textContent==='취소')));
 expect(cancel).toHaveBeenCalledTimes(1);expect(apply).not.toHaveBeenCalled();
 await act(async()=>Simulate.click(container.querySelector('.settings-reset')));
 expect(container.querySelector('textarea').value).toBe('10원 ~ 50원');
});

test('미래에셋 순위에서 문구를 입력했다 지운 뒤 상위순을 선택하면 자동 문구로 적용된다',async()=>{
 const rank={broker:'미래에셋증권',detail:'0일전 기준, 외국인 보유율 100종목',inputSchema:{name:'외국인 보유율 순위',kind:'settings',template:'(STERM)일전 기준, 외국인 보유율 (T2) (RANK)종목',fields:[
  {packet:'STERM',type:'number',defaultValue:'0',allowNegative:false,allowDecimal:false},
  {packet:'T2',type:'select',defaultValue:'',options:[{value:'상위순',label:'상위순'},{value:'하위순',label:'하위순'}]},
  {packet:'RANK',type:'number',defaultValue:'100',allowNegative:false,allowDecimal:false},
 ]}};
 const apply=jest.fn();await render({condition:rank,onApply:apply});
 await change('textarea','임시 문구');
 await change('textarea','');expect(button().disabled).toBe(true);
 await change('[aria-label="외국인 보유율 순위 T2"]','상위순');
 expect(button().disabled).toBe(false);
 expect(container.querySelector('textarea').value).toBe('0일전 기준, 외국인 보유율 상위순 100종목');
 await act(async()=>Simulate.click(button()));
 expect(apply).toHaveBeenCalledWith('0일전 기준, 외국인 보유율 상위순 100종목');
 await change('textarea','   ');expect(button().disabled).toBe(true);
 await change('[aria-label="외국인 보유율 순위 RANK"]','50');
 expect(button().disabled).toBe(false);
 expect(container.querySelector('textarea').value).toContain('50종목');
});

test('숫자 바로 입력 조건도 처음부터 문구를 편집해 봉 이내 횟수를 적용할 수 있다',async()=>{
 const volume={broker:'LS증권',detail:'0봉전 거래량이 50000주 이상 200000주 이하',inputSchema:{name:'거래량 범위',kind:'inline',template:'(C1)봉전 거래량이 (C2)주 이상 (C3)주 이하',fields:['C1','C2','C3'].map((packet,index)=>({packet,type:'number',defaultValue:['0','50000','200000'][index],allowNegative:false,allowDecimal:false}))}};
 const apply=jest.fn();await render({condition:volume,compact:true,onApply:apply});
 expect(container.querySelector('textarea')).not.toBeNull();
 await change('textarea','0봉전 거래량이 50,000주 이상 200,000주 이하, 최근 5봉 이내 2회 발생');
 await act(async()=>Simulate.click(button()));
 expect(apply).toHaveBeenCalledWith('0봉전 거래량이 50,000주 이상 200,000주 이하, 최근 5봉 이내 2회 발생');
 await render({condition:{...volume,comment:apply.mock.calls[0][0]},compact:true,onApply:apply});
 expect(container.querySelector('textarea').value).toContain('최근 5봉 이내 2회 발생');
});
