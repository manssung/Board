import React, { useEffect, useState, useId } from 'react';
import { buildConditionDetail, readConditionValues, splitConditionTemplate } from '../util/conditionInputSchema';
import '../css/ConditionSettingsPanel.css';
import EditableConditionPreview from './EditableConditionPreview';
import useConditionPreview from '../hooks/useConditionPreview';
import { formatConditionDetail } from '../util/formatConditionDetail';
export default function TemplateConditionSettings({ condition, onApply, onCancel, compact = false }) {
 const schema=condition.inputSchema;
 const id=useId();
 const [values,setValues]=useState({});
 const [recognized,setRecognized]=useState(false);
 const result=buildConditionDetail(schema,values);
 const generatedText=nextValues=>formatConditionDetail(splitConditionTemplate(schema.template).map((part,index)=>index%2?(nextValues[part]??''):part).join('').replace(/\s+/g,' ').trim());
 const preview=useConditionPreview(result,generatedText(values));
 const setPreviewText=preview.setText;
 useEffect(()=>{
  const current=readConditionValues(schema,condition.comment??condition.detail);
  setValues(current||Object.fromEntries(schema.fields.map(field=>[field.packet,field.defaultValue])));
  setRecognized(!!current);
  setPreviewText(!current && condition.comment !== undefined ? condition.comment : null);
 },[schema,condition.comment,condition.detail,setPreviewText]);
 const update=(packet,value)=>{const nextValues={...values,[packet]:value};preview.changeSettings(buildConditionDetail(schema,nextValues),generatedText(nextValues));setValues(nextValues);};
 const renderField=field=>field.type==='number'?<input className="kb-token-number" aria-label={`${schema.name} ${field.packet}`} type="text" inputMode="decimal" title={Number.isFinite(field.maxLength) ? `적용 가능: 숫자 최대 ${field.maxLength}자리` : undefined} value={values[field.packet]??''} onChange={event=>update(field.packet,event.target.value)} />:field.type==='select'?<select aria-label={`${schema.name} ${field.packet}`} value={values[field.packet]??''} onChange={event=>update(field.packet,event.target.value)}><option value="">선택</option>{field.options.map(option=><option key={option.value}>{option.label}</option>)}</select>:<strong className="kb-radio-value">{values[field.packet]||'선택 필요'}</strong>;
 const sentence=<div className="kb-template-sentence">{splitConditionTemplate(schema.template).map((part,index)=>index%2?<React.Fragment key={index}>{renderField(schema.fields.find(field=>field.packet===part))}</React.Fragment>:<span key={index}>{part}</span>)}</div>;
 const apply=<button type="button" className="settings-apply" disabled={!!preview.error} title={preview.error || '표시된 문구를 적용합니다'} onClick={()=>onApply(preview.detail.trim())}>설정 적용</button>;
 if(compact)return <div className="kb-inline-editor">{!recognized&&<p className="settings-notice">현재 문장을 읽지 못해 원본 기본값을 표시했습니다. 확인 후 설정 적용을 눌러 주세요.</p>}{sentence}<div className="settings-heading-actions">{apply}</div><EditableConditionPreview value={preview.detail} onChange={preview.setText} isManual={preview.isManual} onReset={preview.reset} />{preview.error&&<span className="settings-validation" role="alert">{preview.error}</span>}</div>;
 return <section className="condition-settings-panel" aria-label={`${condition.broker} ${schema.name} 상세 설정`}><header className="settings-heading"><div><span className="settings-eyebrow">상세 설정</span><h3>{schema.name}</h3></div><div className="settings-heading-actions"><span className="settings-broker">{condition.broker}</span>{apply}</div></header>
 {preview.error&&<p className="settings-validation" role="alert">설정 적용 대기: {preview.error}</p>}
 {!recognized&&<p className="settings-notice">현재 문장을 입력칸으로 옮길 수 없어 위 설정은 원본 기본값을 표시합니다. 직접 작성한 문구가 있으면 아래 미리보기에서 유지되므로 확인 후 적용해 주세요.</p>}
 {schema.fields.filter(field=>field.type==='radio').map(field=><fieldset className="kb-radio-options" key={field.packet}><legend>조건 선택</legend>{field.options.map(option=><label key={option.value}><input type="radio" name={id+field.packet} value={option.value} checked={values[field.packet]===option.value} onChange={()=>update(field.packet,option.value)} />{option.label}</label>)}</fieldset>)}
 {sentence}<EditableConditionPreview value={preview.detail} onChange={preview.setText} isManual={preview.isManual} onReset={preview.reset} />
 <footer className="settings-footer"><button type="button" className="settings-reset" onClick={()=>{preview.reset();setValues(Object.fromEntries(schema.fields.map(field=>[field.packet,field.defaultValue])));}}>원본 기본값</button><button type="button" onClick={onCancel}>취소</button></footer></section>;
}