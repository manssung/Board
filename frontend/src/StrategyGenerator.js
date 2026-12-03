import React, { useState, useEffect, useRef, useCallback } from 'react';
import './css/StrategyGenerator.css';
import BrokerSelector from '../src/components/BrokerSelector';
import ConditionSearch from '../src/components/Condition Search';
import ConditionList from '../src/components/Condition List';
import SelectedConditions from '../src/components/Selected Conditions';
import GeneratedMent from '../src/components/Generated Ment';
import fixedMentMap from './data/fixedMentMap.js';
import brokerMap from './data/brokerMap.js';
import { useBrokerData } from './hooks/useBrokerData';
import { useAiStrategyGenerator } from './hooks/useAiStrategyGenerator';
import { useAiWorkflow } from './hooks/useAiWorkflow';
import { useConditionEditor } from './hooks/useConditionEditor';
import {
  groupOrConditions,
} from './util/conditionEditor';
import { getRecommendationCandidates } from './util/conditionCandidateFilter';
import AppToast, { showToast } from './components/AppToast';
import AiDraftList from './components/AiDraftList';
import AiNoResult from './components/AiNoResult';
import AiCoverageReview from './components/AiCoverageReview';
import WorkspaceEmptyState from './components/WorkspaceEmptyState';
import { useUnansweredInquiries } from './hooks/useUnansweredInquiries';
import { useInboxPreanalysis } from './hooks/useInboxPreanalysis';
import { searchConditions } from './util/searchConditions';
import InboxInquiryBrowser from './components/InboxInquiryBrowser';
import WorkspaceIcon from './components/WorkspaceIcon';
import './css/WorkspacePolish.css';
import './css/WorkspaceRefinement.css';
import { usageGuides } from './data/usageGuides';


const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const ALLOWED_ATTACHMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// 이미지 첨부 기능은 검토 후 다시 공개할 수 있도록 코드만 보관합니다.
const ENABLE_IMAGE_ATTACHMENT = false;

const prepareAiDrafts = (conditions = []) => groupOrConditions(conditions.map((condition, index) => ({
  ...condition,
  id: Date.now() + index,
  operator: condition.nextOperator === 'or' ? 'or' : 'and',
  comment: condition.detail,
})));

const readImageAsBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
  reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.'));
  reader.readAsDataURL(file);
});

export default function StrategyGenerator() {
  const brokers = Object.keys(brokerMap);

  const [selectedBroker, setSelectedBroker] = useState("");
  const [search, setSearch] = useState("");

  const [customerQuery, setCustomerQuery] = useState(""); 
  const { isAiLoading, generateStrategy } = useAiStrategyGenerator();
  const [activeTab, setActiveTab] = useState('ai'); 
  const {
    aiWorkflowPhase,
    aiDraftConditions,
    lastAiResult,
    resetAiWorkflow,
    startAiWorkflow,
    failAiWorkflow,
    setNoAiResults,
    setAiRecommendations,
    enterConditionEditing,
    markEditingEmpty,
    applyDraft,
    applyAllDrafts,
    discardDraft,
  } = useAiWorkflow();
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const isImportingInboxInquiryRef = useRef(false);
  const [imageAttachment, setImageAttachment] = useState(null);
  const [attachmentInputKey, setAttachmentInputKey] = useState(0);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [hasCopiedAnswer, setHasCopiedAnswer] = useState(false);
  const [isInboxPickerOpen, setIsInboxPickerOpen] = useState(true);
  const { inquiries: inboxInquiries, loading: inboxLoading, error: inboxError, refresh: refreshInbox, lastUpdatedAt: inboxLastUpdatedAt } = useUnansweredInquiries(isInboxPickerOpen && activeTab === 'ai');
  const [inboxAttachmentNotice, setInboxAttachmentNotice] = useState(false);
  const [inboxSourceInquiry, setInboxSourceInquiry] = useState(null);
  const [isInboxResultLoading, setIsInboxResultLoading] = useState(false);
  const [inboxResultNotice, setInboxResultNotice] = useState('');
  const [inboxResultReadRevision, setInboxResultReadRevision] = useState(0);

  const [helpTab, setHelpTab] = useState('ai');
  const usageGuide = usageGuides[helpTab];
  const usageFlow = usageGuide.flow;

  const handleConditionEditorEdit = useCallback((kind) => {
    if (kind === 'add' || kind === 'duplicate') {
      if (aiDraftConditions.length === 0) enterConditionEditing();
      return;
    }
  }, [aiDraftConditions.length, enterConditionEditing]);

  const {
    selectedConditions,
    setSelectedConditions,
    strategies,
    activeStrategyId,
    activeStrategyKind,
    activeTemplateType: fixedType,
    setActiveTemplateType: setFixedType,
    addStrategy,
    selectStrategy,
    removeStrategy,
    resetStrategies,
    checkedLetters,
    isGrouping,
    resetSelection,
    canUndo,
    undoLastEdit,
    handleConditionClick,
    handleCommentChange,
    handleToggleOperator,
    handleMoveCondition,
    handleRemoveCondition,
    handleDuplicateCondition,
    handleLetterCheck,
    handleGroupConditions,
    handleToggleGroupMode,
    handleClearAllGroups,
  } = useConditionEditor({
    onEdit: handleConditionEditorEdit,
    onConditionsEmpty: () => {
      if (aiDraftConditions.length === 0) markEditingEmpty();
    },
    onRequestConfirmation: setConfirmDialog,
  });

// ✨ 1. 괄호로 묶을 항목(A, B, C...)을 저장할 상태
  const { allConditions, isLoading, error } = useBrokerData(selectedBroker);
  const { getStatus: getInboxAnalysisStatus, getCachedAnalysis, loadCachedAnalysis, getAnalysisDetail, progress: inboxAnalysisProgress, togglePaused: toggleInboxAnalysisPaused, retryFailed: retryInboxAnalysis } = useInboxPreanalysis({
    enabled: isInboxPickerOpen && activeTab === 'ai',
    hasLoaded: Boolean(inboxLastUpdatedAt),
    inquiries: inboxInquiries,
    generateStrategy,
  });

  // A selected inquiry may finish in the background after it was first opened.
  // Read the saved result again without generating a second AI response.
  useEffect(() => {
    if (!inboxSourceInquiry?.id || inboxSourceInquiry.hasImageAttachment || isInboxPickerOpen || activeTab !== 'ai' || aiWorkflowPhase !== 'idle' || customerQuery !== inboxSourceInquiry.query) return;
    let active = true;
    setIsInboxResultLoading(true);
    setInboxResultNotice('');
    const restore = async () => {
      try {
        const cached = getCachedAnalysis(inboxSourceInquiry) || await loadCachedAnalysis(inboxSourceInquiry);
        if (!active) return;
        setIsInboxResultLoading(false);
        if (!cached?.result) {
          setInboxResultNotice('아직 저장된 분석 결과를 확인하지 못했습니다. 목록에서 완료 상태를 확인한 뒤 다시 불러와 주세요.');
          return;
        }
        const drafts = prepareAiDrafts(cached.result.conditions || []);
        const summary = {request: inboxSourceInquiry.query, count: drafts.length, coverage: cached.result.coverage || []};
        if (drafts.length) setAiRecommendations(drafts, summary);
        else setNoAiResults(summary);
      } catch {
        if (active) {
          setIsInboxResultLoading(false);
          setInboxResultNotice('저장된 분석 결과를 불러오지 못했습니다. 다시 불러오기를 눌러 주세요.');
        }
      }
    };
    restore();
    return () => { active = false; };
  }, [inboxSourceInquiry, isInboxPickerOpen, activeTab, aiWorkflowPhase, customerQuery, getCachedAnalysis, loadCachedAnalysis, setAiRecommendations, setNoAiResults, inboxResultReadRevision]);

  useEffect(() => { //증권사 데이터 불러오기
  const shouldKeepImportedInquiry = isImportingInboxInquiryRef.current;
  isImportingInboxInquiryRef.current = false;
  resetStrategies();
  setHasCopiedAnswer(false);
  setSearch("");
  if (!shouldKeepImportedInquiry) {
    resetAiWorkflow();
    setCustomerQuery('');
    setInboxSourceInquiry(null);
  }
  setImageAttachment(null);
  setAttachmentInputKey(key => key + 1);
}, [selectedBroker]);

  const insertMent = (type) => { //멘트 삽입 함수
    if (!selectedBroker) {
      showToast("먼저 증권사를 선택해주세요.", 'error');
      return;
    }
    setFixedType(type);
  };
  
  const handleReset = () => { //초기화 버튼
  setHasCopiedAnswer(false);
  resetStrategies();
  resetAiWorkflow();
  setCustomerQuery('');
  setInboxSourceInquiry(null);
  setInboxAttachmentNotice(false);
  setImageAttachment(null);
  setAttachmentInputKey(key => key + 1);
  resetSelection();
  };

  useEffect(() => { //멘트 바로 수정
    if (fixedType && selectedConditions.length === 0) {
      //  필요한 모든 재료를 객체 형태로 전달해줍니다.
    }
  }, [selectedConditions, fixedType, selectedBroker]); 


  const filteredConditions = searchConditions(allConditions || [], search);

const runAiGeneration = async () => {
    setHasCopiedAnswer(false);
    // ✨ 중요: 함수 호출 시 3번째 인자로 'selectedBroker'를 전달합니다!
  setInboxSourceInquiry((current) => current || {
    broker: selectedBroker,
    title: '고객 문의',
    author: '직접 입력',
    receivedAt: '',
    query: customerQuery,
    isFollowUp: false,
  });
  resetStrategies();
    startAiWorkflow();
    resetSelection();
    const recommendationCandidates = getRecommendationCandidates(customerQuery, allConditions);
    const aiResult = await generateStrategy(customerQuery, recommendationCandidates, selectedBroker, ENABLE_IMAGE_ATTACHMENT ? imageAttachment : null);

    if (aiResult === null) {
      failAiWorkflow();
      return;
    }

    const matchedConditions = aiResult.conditions;

    // 2. 결과 처리 (여러 개의 매칭 결과를 모두 반영)
    if (matchedConditions && matchedConditions.length > 0) {
      const newConditionItems = prepareAiDrafts(matchedConditions);

      setAiRecommendations(newConditionItems, { request: customerQuery, count: newConditionItems.length, coverage: aiResult.coverage });
      showToast(`조건 ${newConditionItems.length}개를 추천했습니다. 오른쪽에서 검토 후 적용해 주세요.`, 'success');

    } else {
      setNoAiResults({ request: customerQuery, count: 0, coverage: aiResult.coverage || [] });
      showToast('추천 조건이 없습니다. 오른쪽 분석 결과에서 검토 이유를 확인해 주세요.', 'info');
    }
  };

  const handleAiGenerate = () => {
    if (!selectedBroker) {
      showToast('먼저 증권사를 선택해주세요.', 'error');
      return;
    }
    if (!customerQuery.trim()) {
      showToast('고객 문의 내용을 입력해주세요.', 'error');
      return;
    }
    if (!allConditions || allConditions.length === 0) {
      showToast('선택하신 증권사의 조건 데이터가 없습니다.', 'error');
      return;
    }
    if (strategies.some((strategy) => strategy.conditions.length > 0) || aiDraftConditions.length > 0) {
      setConfirmDialog({
        title: '새 추천을 시작할까요?',
        description: '현재 선택한 조건과 추천 초안은 초기화됩니다.',
        confirmLabel: '새 추천 시작',
        onConfirm: runAiGeneration,
      });
      return;
    }
    runAiGeneration();
  };

  const handleUseInboxInquiry = (inquiry) => {
    const { id, broker, query, title, author, receivedAt, isFollowUp, hasImageAttachment } = inquiry;
    if (!brokerMap[broker]) {
      showToast(`${broker}은 지원하지 않는 증권사입니다.`, 'error');
      return;
    }
    if (inboxSourceInquiry?.id === id && inboxSourceInquiry?.broker === broker && inboxSourceInquiry?.query === query) {
      setIsInboxPickerOpen(false);
      return;
    }
    const applyInquiry = () => {
    setHasCopiedAnswer(false);
    const cached = getCachedAnalysis(inquiry);
    resetStrategies();
    setSearch('');
    setImageAttachment(null);
    setAttachmentInputKey((key) => key + 1);
    // 증권사가 바뀌어도 가져온 원글은 유지합니다.
    isImportingInboxInquiryRef.current = broker !== selectedBroker;
    setSelectedBroker(broker);
    setCustomerQuery(query);
    setInboxSourceInquiry({ id, broker, title, author, receivedAt, query, isFollowUp, hasImageAttachment });
    setInboxAttachmentNotice(Boolean(hasImageAttachment));
    if (cached?.result) {
      const cachedDrafts = prepareAiDrafts(cached.result.conditions || []);
      if (cachedDrafts.length) {
        setAiRecommendations(cachedDrafts, { request: query, count: cachedDrafts.length, coverage: cached.result.coverage || [] });
      } else {
        setNoAiResults({ request: query, count: 0, coverage: cached.result.coverage || [] });
      }
    } else {
      resetAiWorkflow();
    }
    setIsInboxPickerOpen(false);
    showToast(cached?.result ? `${title}의 사전 분석 결과를 불러왔습니다.` : `${title} 내용을 자동 추천에 불러왔습니다.`, 'success');
    };
    const hasWork = strategies.some((strategy) => strategy.conditions?.length > 0 || strategy.kind === 'template') || aiDraftConditions.length > 0 || Boolean(customerQuery.trim());
    if (hasWork) {
      setConfirmDialog({
        title: '다른 문의로 전환할까요?',
        description: '현재 입력한 문의와 모든 전략·추천 초안이 초기화됩니다.',
        confirmLabel: '초기화 후 문의 가져오기',
        onConfirm: applyInquiry,
      });
    } else applyInquiry();
  };

  
  const handleImageAttachment = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
      showToast('JPG, PNG, WEBP 형식의 이미지만 첨부할 수 있습니다.', 'error');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      showToast('이미지는 2MB 이하로 첨부해 주세요.', 'error');
      event.target.value = '';
      return;
    }

    try {
      const data = await readImageAsBase64(file);
      if (!data) throw new Error('이미지 데이터가 비어 있습니다.');
      setImageAttachment({ name: file.name, mimeType: file.type, data });
    } catch (error) {
      showToast(error.message || '이미지를 첨부하지 못했습니다.', 'error');
    }
  };

  const handleRemoveImageAttachment = () => {
    setImageAttachment(null);
    setAttachmentInputKey(key => key + 1);
  };

  //새로운 멘트
  const handleApplyAiDraft = (index) => {
    const draft = aiDraftConditions[index];
    if (!draft) return;
    const isLastDraft = aiDraftConditions.length === 1;
    setSelectedConditions(prev => [...prev, { ...draft, groupIds: [] }]);
    applyDraft(index);
    if (isLastDraft) {
      setActiveTab('manual');
    }
  };

  const handleApplyAllAiDrafts = () => {
    if (aiDraftConditions.length === 0) return;
    setSelectedConditions(prev => [...prev, ...aiDraftConditions]);
    applyAllDrafts();
    setActiveTab('manual');
  };

  const handleDiscardAiDraft = (index) => {
    const isLastDraft = aiDraftConditions.length === 1;
    discardDraft(index, selectedConditions.length > 0);
    if (isLastDraft) {
      setActiveTab('manual');
    }
  };

  const handleCustomerQueryChange = (query) => {
    setCustomerQuery(query);
    setInboxSourceInquiry((current) => {
      // 게시판에서 가져온 원글의 출처 정보는 사용자가 내용을 보완해도 유지합니다.
      if (current && current.author !== '직접 입력') return current;
      if (!query.trim()) return null;
      return {
        broker: selectedBroker,
        title: '고객 문의',
        author: '직접 입력',
        receivedAt: '',
        query,
        isFollowUp: false,
      };
    });
  };

  const handleOpenAiTab = () => {
    if (activeTab === 'manual' && hasCopiedAnswer) {
      setConfirmDialog({
        title: '현재 문의의 답변 작업을 완료하셨나요?',
        description: '예를 선택하면 미답변 문의 목록으로 이동합니다. 아니요를 선택하면 현재 문의와 편집 내용을 유지합니다. 실제 게시판의 답변 완료 상태는 변경하지 않습니다.',
        confirmLabel: '예, 미답변 목록으로',
        cancelLabel: '아니요, 작업 유지',
        onConfirm: () => {
          setHasCopiedAnswer(false);
          setIsInboxPickerOpen(true);
          setActiveTab('ai');
          refreshInbox();
        },
        onCancel: () => {
          setHasCopiedAnswer(false);
          setActiveTab('ai');
        },
      });
      return;
    }
    setActiveTab('ai');
  };

  const handleAiExample = (query) => {
    handleCustomerQueryChange(query);
  };



  const mentButtons = Object.keys(fixedMentMap[selectedBroker] || {});


  return (
<div className="container">
      <div className="card">
        <header className="app-intro">
          <div className="app-brand">
            <span className="app-brand-mark"><WorkspaceIcon name="workspace" /></span>
            <div className="app-brand-copy">
            <p className="app-eyebrow">AI 전략 Q&amp;A · 담당자용 업무 도구</p>
            <h1>고객 문의 조건식 작성</h1>
            <p className="app-description">문의 내용을 입력하면 조건 후보를 제안합니다. 검토 후 적용해 주세요.</p>
            </div>
          </div>
          <div className="app-header-actions">
            <button
              type="button"
              className="usage-help-button"
              onClick={() => { setHelpTab(activeTab); setIsHelpOpen(open => !open); }}
              aria-expanded={isHelpOpen}
              aria-controls="usage-help-popover"
            >
              사용 방법
            </button>
            <div className={`app-status ${(selectedBroker && !isLoading && !error) || (activeTab === 'ai' && isInboxPickerOpen) ? 'ready' : 'pending'}`}>{activeTab === 'ai' && isInboxPickerOpen ? '전체 증권사 미답변 현황' : selectedBroker ? isLoading ? `${selectedBroker} 조건 불러오는 중` : error ? `${selectedBroker} 조건 불러오기 실패` : `${selectedBroker} 조건 데이터 준비됨` : '증권사를 선택해 주세요'}</div>
            {isHelpOpen && (
              <div className="usage-help-modal-backdrop" onMouseDown={() => setIsHelpOpen(false)}>
                <section id="usage-help-popover" className="usage-help-modal" role="dialog" aria-modal="true" aria-label="사용 방법" onMouseDown={(event) => event.stopPropagation()}>
                  <div className="usage-help-title">
                    <div><strong>{usageGuide.title}</strong><p>{usageGuide.description}</p></div>
                    <button type="button" onClick={() => setIsHelpOpen(false)} aria-label="사용 방법 닫기">×</button>
                  </div>
                  <div className="usage-help-tabs" aria-label="도움말 종류" role="group">
                    <button type="button" aria-pressed={helpTab === 'ai'} onClick={() => setHelpTab('ai')}>AI 추천 도움말</button>
                    <button type="button" aria-pressed={helpTab === 'manual'} onClick={() => setHelpTab('manual')}>조건식 편집 도움말</button>
                  </div>
                  <div className="usage-help-flow" aria-label="작업 순서">
                    {usageFlow.map((label, index) => (
                      <React.Fragment key={label}>
                        <span className={index === 0 ? 'current' : ''}><b>{index + 1}</b>{label}</span>
                        {index < usageFlow.length - 1 && <i>→</i>}
                      </React.Fragment>
                    ))}
                  </div>
                  <div className="usage-help-steps">
                    {usageGuide.steps.map((step, index) => (
                      <article className="usage-help-step" key={step.title}>
                        <div className="help-screen help-result-screen">
                          <span className="help-mini-title">{step.screenTitle}</span>
                          {step.visual.map((line) => <i key={line}>{line}</i>)}
                          <b>{step.cta}</b>
                        </div>
                        <span className="help-step-number">{String(index + 1).padStart(2, '0')}</span>
                        <h4>{step.title}</h4>
                        <p>{step.description}</p>
                        <ol className="usage-help-instructions">{step.actions.map(action => <li key={action}>{action}</li>)}</ol>
                      </article>
                    ))}
                  </div>
                  <section className="usage-help-example" aria-label="따라 해보기">
                    <h4>{usageGuide.example.title}</h4>
                    <p>{usageGuide.example.description}</p>
                    <code>{usageGuide.example.formula}</code>
                    <p>{usageGuide.example.result}</p>
                  </section>
                  <section className="usage-help-faq" aria-label="자주 헷갈리는 부분">
                    <h4>자주 헷갈리는 부분</h4>
                    {usageGuide.faq.map(item => <details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>)}
                  </section>
                  {usageGuide.statuses && (
                    <section className="usage-help-status-guide" aria-label="자동 분석 현황 읽는 방법">
                      <h4>현황판 읽는 방법</h4>
                      <dl>
                        {usageGuide.statuses.map(({ label, description }) => (
                          <div key={label}><dt>{label}</dt><dd>{description}</dd></div>
                        ))}
                      </dl>
                      <p>대기 중인 문의는 자동으로 다시 시도합니다. 저장 대기인 문의는 기존 분석 결과로 저장만 재시도합니다.</p>
                    </section>
                  )}
                </section>
              </div>
            )}
          </div>
        </header>
        <div className="main-content">
          <div className={`top-panel ${activeTab === 'ai' ? 'ai-workflow-layout' : 'manual-editor-layout'}`}>
            <div id="left-panel" className={`panel ${activeTab === 'ai' ? 'ai-request-panel' : ''}`}>
              <div className="tabs-container">
                <button className={`tab-button ${activeTab === 'manual' ? 'active' : ''}`} onClick={() => setActiveTab('manual')}><WorkspaceIcon name="edit" />조건식 편집</button>
                <button className={`tab-button ${activeTab === 'ai' ? 'active' : ''}`} onClick={handleOpenAiTab}><WorkspaceIcon name="spark" />AI 추천</button>
              </div>
              
              {!(activeTab === 'ai' && isInboxPickerOpen) && (
              <div className="broker-actions-container">
               <BrokerSelector brokers={brokers} selectedBroker={selectedBroker} onChange={setSelectedBroker} />
               {/*} <div className="fixed-ment-buttons">
                  <button className="notice-button" onClick={() => insertMent('조건선물')}>조건선물</button>
                  <button className="notice-button" onClick={() => insertMent('작성불가')}>작성불가</button>
                  <button className="notice-button" onClick={() => insertMent('고객센터')}>고객센터</button>
                  {/* 필요에 따라 버튼 추가 
                </div> */}
               {activeTab === 'manual' && (
                 <div className="ment-template-control">
                   <select
                     value={fixedType}
                    onChange={(event) => insertMent(event.target.value)}
                     className="workspace-select"
                     aria-label="답변 템플릿 선택"
                   >
                     <option value="">답변 템플릿 선택</option>
                     {mentButtons.map((ment) => <option key={ment} value={ment}>{ment}</option>)}
                   </select>
                 </div>
               )}
                </div>
              )}

              {activeTab === 'manual' && (
                <div className="strategy-switcher" aria-label="조건식 전략 선택">
                  <div className="strategy-switcher-list">
                    {strategies.map((strategy, index) => (
                      <button
                        key={strategy.id}
                        type="button"
                        className={`strategy-switcher-button ${strategy.id === activeStrategyId ? 'active' : ''}`}
                        onClick={() => selectStrategy(strategy.id)}
                      >
                        전략 {index + 1}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="strategy-add-button" onClick={() => addStrategy('condition')}>+ 전략 추가</button>
                  {strategies.length > 1 && (
                    <button type="button" className="strategy-remove-button" onClick={() => removeStrategy(activeStrategyId)}>현재 전략 삭제</button>
                  )}
                </div>
              )}
              
              <div className="panel-content">
                {activeTab === 'manual' && (
                  <div className="manual-condition-workspace">
                    <div className="manual-condition-toolbar">
                      <div className="ai-workflow-heading">
                        <span className="ai-workflow-icon">☷</span>
                        <div><h3>조건 선택</h3></div>
                      </div>
                      <div className="list-header">
                        <ConditionSearch search={search} onSearch={setSearch} />
                      </div>
                    </div>
                    <ConditionList conditions={filteredConditions} onConditionClick={handleConditionClick} isSearching={Boolean(search.trim())} loading={isLoading} error={error} hasBroker={Boolean(selectedBroker)} />
                  </div>
                )}
                {activeTab === 'ai' && isInboxPickerOpen && (
                  <InboxInquiryBrowser
                    inquiries={inboxInquiries}
                    selectedInquiry={inboxSourceInquiry}
                    loading={inboxLoading}
                    error={inboxError}
                    lastUpdatedAt={inboxLastUpdatedAt}
                    refresh={refreshInbox}
                    getAnalysisStatus={getInboxAnalysisStatus}
                    getAnalysisDetail={getAnalysisDetail}
                    analysisProgress={inboxAnalysisProgress}
                    onToggleAnalysisPaused={toggleInboxAnalysisPaused}
                    onRetryAnalysis={retryInboxAnalysis}
                    onSelect={handleUseInboxInquiry}
                    onClose={() => setIsInboxPickerOpen(false)}
                  />
                )}
                {activeTab === 'ai' && !isInboxPickerOpen && (
                  <div className="ai-workflow">
                    <div className="ai-workflow-heading recommendation-input-heading">
                      <span className="recommendation-step-number">01</span>
                      <div>
                        <span className="recommendation-kicker">CUSTOMER INQUIRY</span>
                        <h3>고객 문의</h3>
                        <p>고객이 원하는 종목 조건을 자연스럽게 작성해 주세요.</p>
                      </div>
                      <span className="recommendation-catalog-status">{selectedBroker ? `${selectedBroker} · ${allConditions.length.toLocaleString()}개 조건` : '증권사 선택 필요'}</span>
                    </div>
                    <div className="ai-inquiry-toolbar">
                    <div className="board-inquiry-import">
                      <button type="button" onClick={() => setIsInboxPickerOpen(true)}>미응답 문의 선택 </button>
                    </div>
                    <button type="button" className="ai-clear-query-button" onClick={() => { setCustomerQuery(''); setInboxAttachmentNotice(false); setInboxSourceInquiry(null); }} disabled={!customerQuery}>문의 지우기</button>
                    </div>
                    {inboxSourceInquiry && <div className="active-inquiry-label" aria-label="현재 작업 중인 문의"><span>현재 문의</span><strong title={inboxSourceInquiry.title}>{inboxSourceInquiry.title}</strong><small>{inboxSourceInquiry.broker} · #{inboxSourceInquiry.id}</small></div>}
                    {inboxAttachmentNotice && <div className="inbox-attachment-notice"><b>첨부파일이 있는 문의입니다.</b> <br/>첨부파일 내용은 자동 추천에 포함되지 않으므로, 답변 전 게시판 원글의 첨부파일을 확인해 주세요.</div>}
                    {ENABLE_IMAGE_ATTACHMENT && (
                      <>
                        <div className="ai-attachment-row">
                          <label className="ai-attachment-button">
                            <input
                              key={attachmentInputKey}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleImageAttachment}
                            />
                            이미지 첨부
                          </label>
                          <span>문의 캡처는 참고용으로만 분석됩니다. JPG·PNG·WEBP, 최대 2MB</span>
                        </div>
                        {imageAttachment && (
                          <div className="ai-attachment-file">
                            <span>{imageAttachment.name}</span>
                            <button type="button" onClick={handleRemoveImageAttachment}>제거</button>
                          </div>
                        )}
                      </>
                    )}
                    {lastAiResult?.count > 0 && (
                      <div className="ai-inline-result">최근 추천: {lastAiResult.count}개 조건 초안을 만들었습니다. 검토 후 적용해 주세요.</div>
                    )}
                    <textarea
                      className="ment-box ai-query-input"
                      rows={7}
                      value={customerQuery}
                      onChange={(e) => handleCustomerQueryChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.ctrlKey && e.key === 'Enter') handleAiGenerate();
                      }}
                      placeholder="예: 거래량이 많고 시가총액이 1,000억 이상인 종목을 찾아줘"
                    />
                    <div className="ai-example-area">
                      <span>빠른 입력</span>
                      <div className="ai-example-chips">
                        <button type="button" onClick={() => handleAiExample('거래량이 최근 평균보다 크게 증가한 종목을 찾아줘')}>거래량 급증</button>
                        <button type="button" onClick={() => handleAiExample('저평가된 대형주를 찾아줘')}>저평가 대형주</button>
                        <button type="button" onClick={() => handleAiExample('최근 상승 추세가 이어지는 종목을 찾아줘')}>상승 추세</button>
                      </div>
                    </div>
                    <button className="generate-button ai-primary-button" onClick={handleAiGenerate} disabled={isAiLoading || isLoading}>
                      {isAiLoading || isLoading ? '조건을 분석하고 있습니다...' : '조건 추천 받기'}
                    </button>
                    <p className="ai-keyboard-hint">Ctrl + Enter로 바로 분석할 수 있습니다.</p>
                  </div>
                )}
              </div>
            </div>
            
            <div id="right-panel" className="panel">
              <div className={`panel-header ${activeTab === 'ai' ? 'ai-results-header' : 'manual-results-header'}`}>
                {activeTab === 'ai' && (
                  <div className="ai-results-title">
                    <span className="recommendation-step-number">02</span>
                    <div><span className="recommendation-kicker">STRATEGY DRAFT</span><h3>전략 초안</h3><p>추천 조건을 적용하면 조건식 편집 화면으로 이동합니다.</p></div>
                  </div>
                )}
                {activeTab === 'manual' && (
                  <div className="ai-results-title">
                    <span className="ai-workflow-icon">✓</span>
                    <div><h3>선택된 조건</h3><p>조건의 순서와 상세 설정값을 검토해 주세요.</p></div>
                  </div>
                )}
                <div className="workspace-header-actions">
                  {activeTab === 'manual' && <button type="button" className="undo-button" onClick={undoLastEdit} disabled={!canUndo}>되돌리기</button>}
                  <button className="reset-button" onClick={handleReset}>전체 초기화</button>
                </div>
              </div>
              <div className={`panel-content ${activeTab === 'manual' ? 'manual-panel-content' : ''}`}>
                {activeTab === 'ai' && aiWorkflowPhase === 'idle' && !isInboxPickerOpen && inboxSourceInquiry?.id && !inboxSourceInquiry.hasImageAttachment && customerQuery === inboxSourceInquiry.query ? (
                  <div className="inbox-result-state" aria-live="polite">
                    <WorkspaceEmptyState className="ai-empty-state" icon={isInboxResultLoading ? '⋯' : '!'} title={isInboxResultLoading ? '저장된 분석 결과를 불러오고 있습니다.' : '분석 결과 확인이 필요합니다.'} description={isInboxResultLoading ? '새로 분석하지 않고 저장된 추천과 검토 의견을 확인합니다.' : inboxResultNotice} />
                    {!isInboxResultLoading && <button type="button" className="review-manual-button" onClick={() => setInboxResultReadRevision(value => value + 1)}>저장 결과 다시 불러오기</button>}
                  </div>
                ) : activeTab === 'ai' && aiWorkflowPhase === 'idle' && (
                  <section className="workspace-start" aria-label="전략 초안 안내">
                    <div className="workspace-start-symbol"><WorkspaceIcon name="draft" /></div>
                    <h3>{isInboxPickerOpen ? '검토할 문의를 선택해 주세요' : '문의에 맞는 조건을 찾아드립니다'}</h3>
                    <p>{isInboxPickerOpen ? '왼쪽에서 문의를 선택하면 저장된 추천 조건과\nAI 검토 의견을 확인할 수 있습니다.' : '증권사를 선택하고 고객 문의를 입력한 뒤\n조건 추천 받기를 눌러 주세요.'}</p>
                    <ol className="workspace-start-flow"><li><span>01</span>문의 확인</li><li><span>02</span>추천 검토</li><li><span>03</span>조건 편집</li></ol>
                    <div className="workspace-start-note">조건의 적합성과 최종 답변은 담당자가 검토합니다.</div>
                  </section>
                )}
                {lastAiResult?.count > 0 && <AiCoverageReview key={activeTab} coverage={lastAiResult.coverage || []} collapsible={activeTab === 'manual'} />}
                {activeTab === 'ai' && aiWorkflowPhase === 'loading' && (
                  <WorkspaceEmptyState className="ai-empty-state ai-loading-state" icon="⋯" title="조건을 분석하고 있습니다." description="증권사 조건 목록과 고객 문의를 비교하고 있습니다." />
                )}
                {activeTab === 'ai' && aiWorkflowPhase === 'no_result' && (
                  <AiNoResult coverage={lastAiResult?.coverage || []} />
                )}
                {activeTab === 'ai' && aiWorkflowPhase === 'error' && (
                  <WorkspaceEmptyState className="ai-empty-state ai-error-state" icon="!" title="조건 추천을 완료하지 못했습니다." description="안내 팝업의 내용을 확인한 뒤 잠시 후 다시 시도해 주세요." />
                )}
                {activeTab === 'ai' && aiWorkflowPhase === 'editing' && (
                  <div className="ai-return-state">
                    <span>✓</span>
                    <strong>조건식 편집이 진행 중입니다.</strong>
                    <p>현재 {selectedConditions.length}개 조건이 적용되어 있습니다.<br />새 추천을 시작하면 기존 조건은 초기화됩니다.</p>
                  </div>
                )}
                {activeTab === 'ai' && ['review', 'partial_review'].includes(aiWorkflowPhase) && (
                  <AiDraftList
                    drafts={aiDraftConditions}
                    appliedConditions={selectedConditions.filter((condition) => condition.aiReason !== undefined || condition.aiConfidence !== undefined)}
                    brokerName={selectedBroker}
                    isPartial={aiWorkflowPhase === 'partial_review'}
                    onApplyAll={handleApplyAllAiDrafts}
                    onApply={handleApplyAiDraft}
                    onDiscard={handleDiscardAiDraft}
                  />
                )}
                {activeTab === 'manual' && (
                  activeStrategyKind === 'template' ? (
                    <WorkspaceEmptyState className="manual-empty-state" icon="✉" title={fixedType ? '답변 템플릿이 선택되었습니다.' : '답변 템플릿을 선택해 주세요.'} description={fixedType ? '답변 멘트의 현재 순서에 이 템플릿이 삽입됩니다.' : '왼쪽 상단의 답변 템플릿 선택에서 내용을 골라 주세요.'} />
                  ) : selectedConditions.length > 0 || inboxSourceInquiry ? (
                    <SelectedConditions
                      selectedConditions={selectedConditions}
                      sourceInquiry={inboxSourceInquiry}
                      aiRecommendationCount={lastAiResult?.count || 0}
                      remainingAiDraftCount={aiDraftConditions.length}
                      onRemove={handleRemoveCondition}
                      onCommentChange={handleCommentChange}
                      onMove={handleMoveCondition}
                      onDuplicate={handleDuplicateCondition}
                      onToggleOperator={handleToggleOperator}
                      isGrouping={isGrouping}
                      checkedLetters={checkedLetters}
                      onToggleGroupMode={handleToggleGroupMode}
                      onLetterCheck={handleLetterCheck}
                      onGroup={handleGroupConditions}
                      onClearAllGroups={handleClearAllGroups}
                    />
                  ) : (
                    <WorkspaceEmptyState className="manual-empty-state" icon="＋" title="적용된 조건이 없습니다." description="왼쪽 조건 목록에서 필요한 조건을 추가해 주세요." />
                  )
                )}
              </div>
            </div>
          </div>

          {activeTab === 'manual' && <div className="bottom-panel">
            <GeneratedMent 
              selectedConditions={selectedConditions} 
              strategies={strategies}
              activeStrategyId={activeStrategyId}
              onToggleOperator={handleToggleOperator} 
              fixedMentMap={fixedMentMap}
              selectedBroker={selectedBroker}
              isGrouping={isGrouping}
              // setIsGrouping={setIsGrouping}
              checkedLetters={checkedLetters}
              onToggleGroupMode={handleToggleGroupMode}
              onLetterCheck={handleLetterCheck}
              onGroup={handleGroupConditions}
              onClearAllGroups={handleClearAllGroups}
              showLogicControls={false}
              onCopySuccess={() => setHasCopiedAnswer(true)}
              // onMentUpdate={handleMentUpdate}
            />
          </div>}
        </div>
      </div>
      <AppToast />
      {confirmDialog && (
        <div className="app-confirm-backdrop" onMouseDown={() => setConfirmDialog(null)}>
          <section className="app-confirm-dialog" role="dialog" aria-modal="true" aria-label={confirmDialog.title} onMouseDown={(event) => event.stopPropagation()}>
            <h3>{confirmDialog.title}</h3>
            <p>{confirmDialog.description}</p>
            <div>
              <button type="button" onClick={() => { const action = confirmDialog.onCancel; setConfirmDialog(null); action?.(); }}>{confirmDialog.cancelLabel || '취소'}</button>
              <button type="button" onClick={() => { const action = confirmDialog.onConfirm; setConfirmDialog(null); action(); }}>{confirmDialog.confirmLabel}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
