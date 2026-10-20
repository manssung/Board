// Search aliases only: never rewrite the broker's original condition or numeric slots.
const DEFINITIONS = [
  { key: '선행1', pattern: /선행(?:스팬|스펜|span)?1(?!\d)/g, names: '선행1 = 선행스팬1 = 선행스펜1 = 선행 span 1' },
  { key: '선행2', pattern: /선행(?:스팬|스펜|span)?2(?!\d)/g, names: '선행2 = 선행스팬2 = 선행스펜2 = 선행 span 2' },
  { key: 'mfi', pattern: /moneyflowindex|자금흐름지수|현금흐름지수/g, names: 'MFI = Money Flow Index = 자금흐름지수 = 현금흐름지수' },
  { key: 'rsi', pattern: /relativestrengthindex|상대강도지수/g, names: 'RSI = Relative Strength Index = 상대강도지수' },
  { key: 'macd', pattern: /movingaverageconvergencedivergence|이동평균수렴확산지수/g, names: 'MACD = Moving Average Convergence Divergence = 이동평균수렴확산지수' },
  { key: 'obv', pattern: /onbalancevolume|누적거래량지표/g, names: 'OBV = On Balance Volume = 누적거래량지표' },
];
function normalizeIndicatorText(value) {
  let text = String(value || '').toLowerCase().replace(/\s+/g, '');
  for (const definition of DEFINITIONS) text = text.replace(definition.pattern, definition.key);
  return text;
}
function getIndicatorKeys(value) {
  const text = normalizeIndicatorText(value);
  return DEFINITIONS.filter(({ key }) => key.startsWith('선행') ? new RegExp(key + '(?!\\d)').test(text) : new RegExp('(^|[^a-z])' + key + '($|[^a-z])').test(text)).map(({ key }) => key);
}
const indicatorAliasGuide = DEFINITIONS.map(({ names }) => names).join('\n');
module.exports = { normalizeIndicatorText, getIndicatorKeys, indicatorAliasGuide };
