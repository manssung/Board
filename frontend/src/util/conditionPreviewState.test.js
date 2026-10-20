import { conditionPreviewReducer as reduce, getConditionPreview, initialConditionPreviewState as initial } from './conditionPreviewState';
import { renderConditionPreview } from './renderConditionPreview';

const edit = text => ({type:'EDIT_TEXT',text});
const settings = (before,after,error) => ({type:'CHANGE_SETTINGS',before,after,error});

test('문구를 썼다 지운 후 순위를 선택하면 빈 수동 편집 상태를 해제한다', () => {
 const typed = reduce(initial,edit('임시 문구'));
 const blank = reduce(typed,edit('   '));
 expect(getConditionPreview(blank,{}).error).toContain('문구를 입력');
 const selected = reduce(blank,settings('외국인 보유율 100종목','외국인 보유율 상위순 100종목'));
 expect(getConditionPreview(selected,{detail:'외국인 보유율 상위순 100종목'})).toEqual({detail:'외국인 보유율 상위순 100종목',error:undefined,isManual:false});
});

test('설정 변경을 순차 처리할 때 최신 수동 문구와 추가 설명을 유지한다', () => {
 let state=reduce(initial,edit('거래대금이 500백만원, 최근 5봉 이내 2회 발생'));
 state=reduce(state,settings('거래대금이 10,000백만원','거래대금이 10,000백만원 이상'));
 state=reduce(state,settings('거래대금이 10,000백만원 이상','거래대금이 10,000백만원 이하'));
 expect(state.text).toBe('거래대금이 500백만원 이하, 최근 5봉 이내 2회 발생');
 expect(state.mode).toBe('manual');
});

test('병합 실패는 작성 문구를 보존하고 재작성 또는 기본값 복구로 해제한다', () => {
 const manual=reduce(initial,edit('담당자 작성 문구'));
 const conflict=reduce(manual,settings('거래대금 100백만원','거래대금 200백만원'));
 expect(conflict.mode).toBe('conflict');
 expect(getConditionPreview(conflict,{}).detail).toBe('담당자 작성 문구');
 expect(getConditionPreview(conflict,{}).error).toContain('자동 반영하지 못했습니다');
 expect(getConditionPreview(reduce(conflict,edit('수정한 문구')),{}).error).toBe('');
 expect(reduce(conflict,{type:'RESET'})).toEqual(initial);
});

test('설정 오류를 수동 문구와 함께 보존하고 기본값 복구 후에도 현재 오류를 표시한다', () => {
 const manual=reduce(initial,edit('거래량 10주 ~ 50주, 최근 5봉 이내'));
 const conflict=reduce(manual,settings('거래량 10주 ~ 50주','거래량 60주 ~ 50주','범위 오류'));
 expect(conflict.text).toBe(manual.text);
 expect(getConditionPreview(conflict,{}).error).toBe('범위 오류');
 expect(getConditionPreview(reduce(conflict,{type:'RESET'}),{error:'범위 오류'}).error).toBe('범위 오류');
});

test('자동 상태의 설정 변경과 저장 문구 초기화는 불필요한 수동 상태를 만들지 않는다', () => {
 expect(reduce(initial,settings('10주','20주'))).toEqual(initial);
 expect(reduce(reduce(initial,edit('저장 문구')),edit(null))).toEqual(initial);
});

test('공통 미리보기는 미선택 항목과 금액 및 지표 인자 구분자를 일관되게 렌더링한다', () => {
 expect(renderConditionPreview('거래대금이 (C2)백만원 (T2)',{C2:'10000'})).toBe('거래대금이 10,000백만원');
 expect(renderConditionPreview('이평 (P1),(P2),(P3)',{P1:'5',P2:'20',P3:'60'})).toBe('이평 5,20,60');
});
