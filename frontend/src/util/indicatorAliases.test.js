import { normalizeIndicatorText, getIndicatorKeys } from './indicatorAliases';
import { getRecommendationCandidates } from './conditionCandidateFilter';
import { buildPrompt } from './aiRecommendationRequest';

test.each(['선행스펜1','선행스팬 1','선행1','선행 span 1'])('%s은 같은 선행1 후보를 검색한다', name => {
 const decoys=Array.from({length:260},(_,index)=>({path:'가격 상향돌파 이동평균 고가 '+index,detail:'상향돌파'}));
 const target={path:'일목균형표 가격 돌파',detail:'종가가 선행1 상향돌파'};
 expect(getRecommendationCandidates('현재캔들이 '+name+'을 상향돌파',[...decoys,target])).toContain(target);
});
test.each(['MFI','Money Flow Index','money flow index','자금흐름지수'])('%s의 약어와 정식 명칭을 연결한다', name => {
 const decoys=Array.from({length:260},(_,index)=>({path:'상승 추세 '+index,detail:'상향돌파 이동평균 고가'}));
 const target={path:'Money Flow Index',detail:'MFI 20 이상'};
 expect(getRecommendationCandidates(name+' 상승',[...decoys,target])).toContain(target);
});
test('선행1/선행2와 다른 자금흐름 지표를 혼동하지 않는다',()=>{
 expect(getIndicatorKeys('선행스팬2')).toEqual(['선행2']);
 expect(getIndicatorKeys('선행10')).toEqual([]);
 expect(getIndicatorKeys('Chaikin Money Flow')).not.toContain('mfi');
 expect(getIndicatorKeys('MFIx')).toEqual([]);
 expect(normalizeIndicatorText('RSI 14,6')).toContain('14,6');
});
test('기본 문장에 없어도 선택항목 속 선행1 후보를 보존하고 모델에 제공한다',()=>{
 const target={path:'일목균형표 비교',detail:'종가가 전환선 상향돌파',inputSchema:{fields:[{options:[{value:'선행1',label:'선행1'}]}]}};
 const decoys=Array.from({length:260},()=>({path:'가격 돌파',detail:'상향돌파 이동평균 고가'}));
 expect(getRecommendationCandidates('선행스팬1 상향돌파',[...decoys,target])).toContain(target);
 const prompt=buildPrompt('선행스펜1 돌파',[target],'KB증권');
 expect(prompt).toContain('선행1 = 선행스팬1 = 선행스펜1');
 expect(prompt).toContain('MFI = Money Flow Index');
 expect(prompt).toContain('제공 선택항목:선행1');
 expect(target.detail).toBe('종가가 전환선 상향돌파');
});
