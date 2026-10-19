import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import ConditionSettingsPanel from './ConditionSettingsPanel';

jest.mock('../util/tradeAmountSettings', () => ({
  ...jest.requireActual('../util/tradeAmountSettings'),
  loadAmountSettings: async (broker) => broker === 'KB증권' ? {hasRadio:true,defaultMode:'single',comparisons:['이상','이하'],modes:[{id:'single',template:'거래대금이 (C2)백만원 (T2)',fields:[{key:'C2',value:'10000'}]},{id:'range',template:'거래대금이 (C2)백만원 ~ (C3)백만원',fields:[{key:'C2',value:'10000'},{key:'C3',value:'50000'}]}]} : ({ hasRadio: false, defaultMode: 'range', comparisons: [], modes: [{ id: 'range', template: '(C1)봉전 거래대금 (C2)백만원 ~ (C3)백만원', fields: [{ key: 'C1', value: '0' }, { key: 'C2', value: '10' }, { key: 'C3', value: '50' }] }] }),
}));

test('거래대금 전용 설정도 직접 작성, 적용, 재진입 보존을 지원한다', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');document.body.appendChild(container);
  const root = createRoot(container), apply = jest.fn();
  const condition = { broker: '신한증권', detail: '0봉전 거래대금 10백만원 ~ 50백만원' };
  try {
    await act(async () => root.render(<ConditionSettingsPanel condition={condition} onApply={apply} />));
    await act(async () => { const input = container.querySelector('textarea');input.value = '최근 5봉 이내 거래대금 50백만원 이상';Simulate.change(input); });
    await act(async () => Simulate.click(container.querySelector('.settings-apply')));
    expect(apply).toHaveBeenCalledWith('최근 5봉 이내 거래대금 50백만원 이상');
    await act(async () => root.render(<ConditionSettingsPanel condition={{...condition, comment: apply.mock.calls[0][0]}} onApply={apply} />));
    expect(container.querySelector('textarea').value).toBe('최근 5봉 이내 거래대금 50백만원 이상');
  } finally { await act(async () => root.unmount());container.remove();delete global.IS_REACT_ACT_ENVIRONMENT; }
});

// A missing default comparison is the real KB catalogue shape.
test('KB 거래대금 문구를 수정한 뒤 이상 선택도 함께 반영해서 적용한다', async () => {
  const container=document.createElement('div');document.body.appendChild(container);
  const root=createRoot(container),apply=jest.fn();global.IS_REACT_ACT_ENVIRONMENT=true;
  const condition={broker:'KB증권',detail:'거래대금이 10,000백만원'};
  try {
    await act(async()=>root.render(<ConditionSettingsPanel condition={condition} onApply={apply}/>));
    await act(async()=>{const input=container.querySelector('textarea');input.value='거래대금이 500백만원, 최근 5봉 이내 2회 발생';Simulate.change(input);});
    await act(async()=>{const select=container.querySelector('select');select.value='이상';Simulate.change(select);});
    expect(container.querySelector('textarea').value).toBe('거래대금이 500백만원 이상, 최근 5봉 이내 2회 발생');
    expect(container.querySelector('.settings-apply').disabled).toBe(false);
    await act(async()=>Simulate.click(container.querySelector('.settings-apply')));
    expect(apply).toHaveBeenCalledWith('거래대금이 500백만원 이상, 최근 5봉 이내 2회 발생');
  } finally {await act(async()=>root.unmount());container.remove();delete global.IS_REACT_ACT_ENVIRONMENT;}
});
