const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://ulsanlawyer.kr';
const SITE_NAME = '울산형사전문변호사 강성수';
const SITE_UPDATED = '2026-07-23';
const DEFAULT_SOCIAL_IMAGE = `${SITE_URL}/assets/images/lawyer-direct-consultation.webp`;
const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
// 한국 시간(UTC+9) 기준 오늘. GitHub Actions(UTC)와 로컬 어디서 돌려도 같은 날짜가 나오게 한다.
const TODAY = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
// 예약 발행분까지 포함해 미리 빌드하고 싶을 때: PUBLISH_ALL=1 npm run build
const PUBLISH_ALL = process.env.PUBLISH_ALL === '1';
// :::table 을 3열 이상으로 쓴 행을 모아 빌드 끝에 경고로 출력한다.
const tableWarnings = [];

const STATIC_SUCCESS_IMAGES = [
  'assets/images/success/case-drunk-driving-probation.webp',
  'assets/images/success/indecent-act-appeal-fine-reduced.webp',
  'assets/images/success/case-fraud-probation.webp',
  'assets/images/success/case-special-assault-fine.webp',
  'assets/images/success/case-quasi-rape-non-prosecution.webp',
  'assets/images/success/case-fraud-forgery.webp',
  'assets/images/success/additional/drunk-driving-4th-fine.webp',
  'assets/images/success/additional/military-forgery-probation.webp',
  'assets/images/success/additional/civil-appeal-reversal.webp',
  'assets/images/success/additional/civil-settlement-10m.webp',
  'assets/images/success/additional/drug-probation.webp',
  'assets/images/success/additional/fraud-20-probation.webp',
  'assets/images/success/additional/game-law-probation.webp',
  'assets/images/success/additional/telecom-fraud-probation.webp',
  'assets/images/success/additional/license-free-accident-fine.webp',
  'assets/images/success/additional/supreme-court-merge.webp',
  'assets/images/success/additional/insult-non-prosecution.webp',
  'assets/images/success/additional/drunk-driving-3rd-probation.webp',
  'assets/images/success/additional/settlement-content-proof.webp',
];

// 홈페이지에서 소개하는 성공사례도 /cases/ 전체 목록에 함께 노출한다.
// 상세 성공사례 글이 없는 항목은 같은 사건을 설명하는 관련 칼럼으로 연결한다.
const CASE_LIST_EXTRAS = [
  ['음주운전', '음주측정거부와 반복 음주운전 전력에도 집행유예를 받은 사례', '집행유예', 'assets/images/success/case-drunk-driving-probation.webp', '/columns/drunk-refusal-probation', '사건 경위와 재범 방지 노력을 구체적으로 정리해 실형 위험에 대응했습니다.'],
  ['사기', '사기 혐의로 실형이 우려된 사건을 집행유예로 마무리한 사례', '집행유예', 'assets/images/success/case-fraud-probation.webp', '/columns/fraud-denial-probation', '사실관계와 피해 회복 자료를 다시 구성해 선처 가능성을 높였습니다.'],
  ['공무집행방해', '특수공무집행방해 실형 위기를 벌금형으로 방어한 사례', '벌금형', 'assets/images/success/case-special-assault-fine.webp', '/columns/special-obstruction-police-fine', '행위 경위와 피해 회복, 재발 방지 사정을 중심으로 변론했습니다.'],
  ['성범죄', '준강간 고소 사건에서 불송치 결정을 받은 사례', '불송치', 'assets/images/success/case-quasi-rape-non-prosecution.webp', '/columns/quasi-rape-non-prosecution', '객관적인 정황과 진술의 모순을 정리해 혐의가 없음을 소명했습니다.'],
  ['대출사기', '전세 계약서 위조 대출사기를 집행유예로 방어한 사례', '집행유예', 'assets/images/success/case-fraud-forgery.webp', '/columns/lease-contract-forgery-loan-fraud-probation', '가담 정도와 피해 회복, 재범 가능성을 사건 기록에 맞춰 정리했습니다.'],
  ['음주운전', '4회 음주전과와 실형 구형에도 벌금형을 받은 사례', '벌금형', 'assets/images/success/additional/drunk-driving-4th-fine.webp', '/columns/drunk-driving-fourth-fine', '재범 방지 환경과 생활 기반을 구체적으로 제시해 선처를 구했습니다.'],
  ['군형사', '군 외출증 위조와 가혹행위 사건에서 집행유예를 받은 사례', '집행유예', 'assets/images/success/additional/military-forgery-probation.webp', '/columns/military-forgery-harassment-probation', '각 혐의의 경위와 반성, 피해 회복 사정을 나누어 정리했습니다.'],
  ['민사소송', '1심 패소 후 항소심에서 결과를 뒤집은 사례', '승소', 'assets/images/success/additional/civil-appeal-reversal.webp', '/columns/civil-appeal-reversal-80-percent', '사실관계와 증거의 의미를 다시 구성해 항소심 판단을 이끌었습니다.'],
  ['상간자소송', '상간자 소송 위자료를 4천만 원에서 1천만 원으로 감액한 사례', '감액', 'assets/images/success/additional/civil-settlement-10m.webp', '/columns/affair-pregnancy-damages-reduction', '혼인관계와 부정행위의 경위를 구체적으로 다퉈 청구액을 낮췄습니다.'],
  ['마약', '재판 중 다시 마약을 한 사건에서 집행유예를 받은 사례', '집행유예', 'assets/images/success/additional/drug-probation.webp', '/columns/drug-repeat-during-trial-probation', '치료 의지와 재범 방지 계획을 객관적인 자료로 제출했습니다.'],
  ['사기', '20회가 넘는 사기 혐의를 집행유예로 방어한 사례', '집행유예', 'assets/images/success/additional/fraud-20-probation.webp', '/columns/fraud-denial-probation', '범행 구조와 피해 회복 과정을 정리해 실형 위험에 대응했습니다.'],
  ['게임산업법', '불법 환전과 등급미필게임물 제공 사건의 집행유예 사례', '집행유예', 'assets/images/success/additional/game-law-probation.webp', '/columns/ulsan-lawyer-illegal-game-probation', '운영 기간과 수익, 가담 정도를 구체적으로 나누어 소명했습니다.'],
  ['전기통신사업법', '대포폰 중개 사건을 집행유예로 마무리한 사례', '집행유예', 'assets/images/success/additional/telecom-fraud-probation.webp', '/columns/criminal-telecom-phone-aiding-probation', '실제 역할과 취득한 이익, 사건 이후의 조치를 중심으로 대응했습니다.'],
  ['교통사고', '집행유예 중 무면허 교통사고를 벌금형으로 마무리한 사례', '벌금형', 'assets/images/success/additional/license-free-accident-fine.webp', '/columns/criminal-unlicensed-accident-probation-fine', '사고 경위와 피해 회복, 생활 여건을 함께 정리해 변론했습니다.'],
  ['형사병합', '대법원 결정으로 여러 형사재판을 병합 심리한 사례', '병합심리', 'assets/images/success/additional/supreme-court-merge.webp', '/columns/criminal-trials-merge-supreme-court', '관련 사건을 하나의 재판에서 판단받을 수 있도록 절차를 정리했습니다.'],
  ['모욕죄', '병원 리뷰로 모욕죄 고소를 당했지만 불송치된 사례', '불송치', 'assets/images/success/additional/insult-non-prosecution.webp', '/columns/hospital-review-insult-non-prosecution', '게시글의 맥락과 표현의 의미를 분석해 범죄가 성립하지 않음을 소명했습니다.'],
  ['음주운전', '3번째 음주운전 실형 위기를 집행유예로 마무리한 사례', '집행유예', 'assets/images/success/additional/drunk-driving-3rd-probation.webp', '/columns/dui-repeat-third-probation', '재범 방지 조치와 생활환경, 양형자료를 사건 단계에 맞춰 준비했습니다.'],
].map(([category, title, result, image, href, summary]) => ({
  category, title, result, image, href, summary, imageAlt: `${title} 자료`,
}));


const COLUMN_CATEGORIES = [
  { key: 'criminal', label: '형사', test: /형사/ },
  { key: 'sex', label: '성범죄', test: /성범죄|추행|강간|성폭력/ },
  { key: 'drug', label: '마약', test: /마약/ },
  { key: 'traffic', label: '교통사고', test: /교통사고|위험운전|교통범죄|치사상/ },
  { key: 'dui', label: '음주운전', test: /음주/ },
  { key: 'fraud', label: '사기', test: /사기/ },
  { key: 'affair', label: '상간소송', test: /상간|부정행위/ },
  { key: 'divorce', label: '이혼', test: /이혼|재산분할|양육권|위자료|혼인/ },
  { key: 'inheritance', label: '상속', test: /상속|유류분|상속재산|유언|기여분/ },
  { key: 'realestate', label: '부동산', test: /부동산|전세|임대차|보증금|명도|매매계약/ },
  { key: 'rehab', label: '개인회생·파산', test: /개인회생|개인파산|면책|금지명령|변제기간/ },
  { key: 'industrial', label: '산재', test: /산재|산업재해|장해급여/ },
  { key: 'school', label: '학교폭력', test: /학교폭력|학폭/ },
  { key: 'labor', label: '노동', test: /노동|부당해고|임금체불/ },
  { key: 'civil', label: '민사', test: /민사|대여금|손해배상|가압류|압류|채권/ },
  { key: 'info', label: '상담·안내', test: /상담|안내/ },
];

function categoryGroup(raw) {
  const value = String(raw || '');
  for (const group of COLUMN_CATEGORIES) {
    if (group.test.test(value)) return group;
  }
  return { key: 'etc', label: '기타' };
}

// 분야 그룹 -> 실제 상담(분야) 페이지 + 키워드 앵커 텍스트
const PRACTICE_LINKS = {
  criminal: { url: '../criminal/', label: '울산 형사 변호사' },
  sex: { url: '../sex-crime/', label: '울산 성범죄 변호사' },
  drug: { url: '../criminal/', label: '울산 마약 변호사' },
  traffic: { url: '../traffic-accident/', label: '울산 교통사고 변호사' },
  dui: { url: '../dui/', label: '울산 음주운전 변호사' },
  fraud: { url: '../criminal/', label: '울산 사기 변호사' },
  affair: { url: '../affair-lawsuit/', label: '울산 상간소송 변호사' },
  divorce: { url: '../divorce/', label: '울산 이혼 변호사' },
  inheritance: { url: '../inheritance/', label: '울산 상속 변호사' },
  civil: { url: '../civil/', label: '울산 민사소송 변호사' },
  realestate: { url: '../real-estate/', label: '울산 부동산 변호사' },
  rehab: { url: '../civil/', label: '울산 개인회생 상담' },
  industrial: { url: '../civil/', label: '울산 산재 상담' },
  school: { url: '../criminal/', label: '울산 학교폭력 변호사' },
  labor: { url: '../civil/', label: '울산 노동 변호사' },
  info: { url: '../lawyer/', label: '울산 법률상담' },
};

// 분야 그룹 -> 실제 상담 페이지 디렉터리 (분야별 랜딩 페이지에서 사용)
const PRACTICE_DIR = {
  criminal: 'criminal',
  sex: 'sex-crime',
  drug: 'criminal',
  traffic: 'traffic-accident',
  dui: 'dui',
  fraud: 'criminal',
  affair: 'affair-lawsuit',
  divorce: 'divorce',
  inheritance: 'inheritance',
  civil: 'civil',
  realestate: 'real-estate',
  rehab: 'civil',
  industrial: 'civil',
  school: 'criminal',
  labor: 'civil',
  info: 'lawyer',
};

// 분야별 칼럼 랜딩 페이지 (독립 URL로 색인, "울산○○변호사 칼럼" 키워드 타깃)
const CATEGORY_PAGES = {
  criminal: { label: '형사', kw: '울산형사변호사', h1: '울산 형사 변호사 칼럼', desc: '울산 형사사건(사기·횡령·폭행·공무집행방해 등)의 수사 단계 대응부터 재판 전략까지, 강성수 변호사가 실제 사건 경험을 바탕으로 정리한 형사 칼럼 모음입니다.' },
  sex: { label: '성범죄', kw: '울산성범죄변호사', h1: '울산 성범죄 변호사 칼럼', desc: '울산 성범죄(강제추행·준강간·통신매체이용음란·무고 등) 사건의 초기 대응과 증거 확보 전략을 강성수 변호사가 정리한 성범죄 칼럼 모음입니다.' },
  drug: { label: '마약', kw: '울산마약변호사', h1: '울산 마약 변호사 칼럼', desc: '울산 마약 사건(투약·매매·재범 등)의 구속 대응과 양형 전략을 강성수 변호사가 실제 사례 중심으로 정리한 마약 칼럼 모음입니다.' },
  traffic: { label: '교통사고', kw: '울산교통사고변호사', h1: '울산 교통사고 변호사 칼럼', desc: '울산 교통사고 사건의 형사책임, 보험과 별도 합의, 피해 회복, 사고 원인 다툼을 강성수 변호사가 실제 사례 중심으로 정리한 교통사고 칼럼 모음입니다.' },
  dui: { label: '음주운전', kw: '울산음주운전변호사', h1: '울산 음주운전 변호사 칼럼', desc: '울산 음주운전·음주측정거부 사건의 감경 요소와 실형을 피하는 대응 전략을 강성수 변호사가 정리한 음주운전 칼럼 모음입니다.' },
  fraud: { label: '사기', kw: '울산사기변호사', h1: '울산 사기 변호사 칼럼', desc: '울산 사기·사문서위조 등 재산범죄 사건에서 혐의를 다투고 실형을 피한 대응 전략을 강성수 변호사가 정리한 사기 칼럼 모음입니다.' },
  affair: { label: '상간소송', kw: '울산상간소송변호사', h1: '울산 상간소송 변호사 칼럼', desc: '울산 상간자 소송·부정행위 손해배상 사건의 청구와 감액 전략을 강성수 변호사가 실제 사례 중심으로 정리한 상간소송 칼럼 모음입니다.' },
  divorce: { label: '이혼', kw: '울산이혼변호사', h1: '울산 이혼 변호사 칼럼', desc: '울산 이혼소송·재산분할·양육권·위자료 사건의 준비 절차와 쟁점별 대응 전략을 강성수 변호사가 실제 상담 경험을 바탕으로 정리한 이혼 칼럼 모음입니다.' },
  inheritance: { label: '상속', kw: '울산상속변호사', h1: '울산 상속 변호사 칼럼', desc: '울산 상속재산분할, 유류분, 특별수익, 기여분, 유언 분쟁에서 먼저 확인할 자료와 조정 전략을 강성수 변호사가 사례 중심으로 정리한 상속 칼럼 모음입니다.' },
  civil: { label: '민사', kw: '울산민사변호사', h1: '울산 민사 변호사 칼럼', desc: '울산 민사소송, 대여금, 손해배상, 가압류와 강제집행 사건의 증거 준비와 회수 전략을 강성수 변호사가 정리한 민사 칼럼 모음입니다.' },
  realestate: { label: '부동산', kw: '울산부동산변호사', h1: '울산 부동산 변호사 칼럼', desc: '울산 전세보증금, 임대차, 명도, 매매계약과 전세사기 분쟁에서 확인할 계약서와 대응 절차를 강성수 변호사가 정리한 부동산 칼럼 모음입니다.' },
  rehab: { label: '개인회생·파산', kw: '울산개인회생변호사', h1: '울산 개인회생·파산 변호사 칼럼', desc: '울산 개인회생 신청자격, 금지명령, 변제기간, 개인파산과 면책 절차에서 준비할 자료를 쉽게 정리한 칼럼 모음입니다.' },
  industrial: { label: '산재', kw: '울산산재변호사', h1: '울산 산재 변호사 칼럼', desc: '울산 산업재해 인정, 장해급여, 불승인 이의제기와 손해배상에서 확인할 증거와 절차를 정리한 산재 칼럼 모음입니다.' },
  school: { label: '학교폭력', kw: '울산학교폭력변호사', h1: '울산 학교폭력 변호사 칼럼', desc: '울산 학교폭력대책심의위원회, 증거 확보, 처분 불복과 형사사건 전환에 필요한 대응을 정리한 학교폭력 칼럼 모음입니다.' },
  labor: { label: '노동', kw: '울산노동변호사', h1: '울산 노동 변호사 칼럼', desc: '울산 부당해고 구제신청, 임금체불과 퇴직금 분쟁에서 필요한 증거와 진행 절차를 정리한 노동 칼럼 모음입니다.' },
  info: { label: '법률상담', kw: '울산변호사상담·울산법률상담', h1: '울산변호사상담·울산법률상담 준비 안내', desc: '울산 변호사사무실과 법률상담을 찾는 분을 위해 담당 변호사 확인, 상담 예약, 준비 자료, 비용과 사건 진행 범위를 실제 상담 순서에 맞춰 정리했습니다.' },
};

function relatedColumns(item, all) {
  const key = categoryGroup(item.category).key;
  const others = all.filter((entry) => entry.slug !== item.slug);
  const sameGroup = others.filter((entry) => categoryGroup(entry.category).key === key);
  const rest = others.filter((entry) => categoryGroup(entry.category).key !== key);
  return [...sameGroup, ...rest].slice(0, 3);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readMarkdownItems(type) {
  const dir = path.join(CONTENT_DIR, type);
  if (!fs.existsSync(dir)) return [];

  const scheduled = [];

  const items = fs.readdirSync(dir)
    .filter((file) => file.endsWith('.md') && !file.startsWith('_'))
    .map((file) => {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const { data, body } = parseFrontMatter(raw);
      const slug = data.slug || path.basename(file, '.md');
      return {
        ...data,
        slug,
        body,
        url: `/${type}/${slug}`,
      };
    })
    // 예약 발행: frontmatter date가 오늘 이후인 글은 발행일이 될 때까지 빌드에서 제외한다.
    // PUBLISH_ALL=1 로 실행하면 예약분까지 모두 미리 빌드해 검수할 수 있다.
    .filter((item) => {
      if (PUBLISH_ALL) return true;
      const date = String(item.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return true;
      if (date <= TODAY) return true;
      scheduled.push(`${date} ${item.slug}`);
      return false;
    })
    .sort((a, b) => {
      const dateCompare = String(b.date || '').localeCompare(String(a.date || ''));
      if (dateCompare !== 0) return dateCompare;
      return Number(b.order || 0) - Number(a.order || 0);
    });

  if (scheduled.length) {
    console.log(`Scheduled (${type}), not published yet: ${scheduled.sort().join(', ')}`);
  }

  return items;
}

function parseFrontMatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw.trim() };

  const data = {};
  match[1].split(/\r?\n/).forEach((line) => {
    const idx = line.indexOf(':');
    if (idx === -1) return;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (value.startsWith('[') && value.endsWith(']')) {
      value = value.slice(1, -1)
        .split(',')
        .map((item) => item.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    }
    data[key] = value;
  });

  return { data, body: match[2].trim() };
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(date) {
  return String(date || TODAY).replace(/-/g, '.');
}

function markdownToHtml(markdown) {
  const lines = markdown.split(/\r?\n/);
  const html = [];
  let paragraph = [];
  let list = [];
  let raw = [];
  let customBlock = null;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    html.push(`<p>${paragraph.join(' ')}</p>`);
    paragraph = [];
  };

  const flushList = () => {
    if (!list.length) return;
    html.push('<ul>');
    list.forEach((item) => html.push(`<li>${item}</li>`));
    html.push('</ul>');
    list = [];
  };

  const flushRaw = () => {
    if (!raw.length) return;
    html.push(raw.join('\n'));
    raw = [];
  };

  const renderCustomBlock = (block) => {
    const content = block.lines.join('\n').trim();
    if (!content) return;

    if (block.type === 'summary') {
      html.push(`<div class="article-summary-box">${markdownToHtml(content)}</div>`);
      return;
    }

    if (block.type === 'highlight') {
      html.push(`<div class="article-highlight-box">${markdownToHtml(content)}</div>`);
      return;
    }

    if (block.type === 'cta' || block.type === 'consult') {
      html.push(`<div class="article-cta-box">${markdownToHtml(content)}</div>`);
      return;
    }

    if (block.type === 'crisis') {
      html.push(`<div class="article-crisis-box">${markdownToHtml(content)}</div>`);
      return;
    }

    if (block.type === 'quote') {
      html.push(`<div class="article-quote-box">${markdownToHtml(content)}</div>`);
      return;
    }

    if (block.type === 'strategy') {
      html.push(`<div class="article-strategy-box">${markdownToHtml(content)}</div>`);
      return;
    }

    if (block.type === 'verdict') {
      html.push(`<div class="article-verdict-box">${markdownToHtml(content)}</div>`);
      return;
    }

    if (block.type === 'table') {
      const rows = block.lines
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => line.split('|').map((cell) => inlineMarkdown(cell.trim())));

      html.push('<div class="article-table-wrap"><table class="article-table"><tbody>');
      rows.forEach((cells) => {
        // 표는 2열로만 렌더링된다. 3열 이상으로 쓰면 예전에는 뒤쪽 열이 조용히 사라졌으므로
        // 남은 칸을 합쳐 내용 손실을 막고, 작성자가 고칠 수 있도록 경고를 남긴다.
        if (cells.length > 2) {
          tableWarnings.push(cells.join(' | '));
        }
        const head = cells[0] || '';
        const value = cells.slice(1).filter(Boolean).join(' / ');
        html.push(`<tr><th>${head}</th><td>${value}</td></tr>`);
      });
      html.push('</tbody></table></div>');
    }
  };

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (customBlock) {
      if (trimmed === ':::') {
        renderCustomBlock(customBlock);
        customBlock = null;
      } else {
        customBlock.lines.push(line);
      }
      return;
    }

    if (raw.length) {
      raw.push(line);
      if (/^<\/(div|table|section|blockquote)>/i.test(trimmed)) {
        flushRaw();
      }
      return;
    }

    if (!trimmed) {
      flushParagraph();
      flushList();
      return;
    }

    if (/^:::(summary|highlight|table|cta|consult|crisis|quote|strategy|verdict)$/.test(trimmed)) {
      flushParagraph();
      flushList();
      customBlock = { type: trimmed.slice(3), lines: [] };
      return;
    }

    if (/^<(div|table|section|blockquote)\b/i.test(trimmed)) {
      flushParagraph();
      flushList();
      raw.push(line);
      if (/^<\/(div|table|section|blockquote)>/i.test(trimmed)) {
        flushRaw();
      }
      return;
    }

    if (trimmed.startsWith('## ')) {
      flushParagraph();
      flushList();
      html.push(`<h2>${inlineMarkdown(trimmed.slice(3))}</h2>`);
      return;
    }

    if (trimmed.startsWith('- ')) {
      flushParagraph();
      list.push(inlineMarkdown(trimmed.slice(2)));
      return;
    }

    flushList();
    paragraph.push(inlineMarkdown(trimmed));
  });

  flushParagraph();
  flushList();
  flushRaw();
  if (customBlock) renderCustomBlock(customBlock);
  return html.join('\n');
}

/**
 * 본문 강조 표기.
 *
 * 법률 글은 문단이 길어 눈이 쉴 곳이 없다. 읽는 사람이 "여기가 중요하다" 를
 * 알아보게 하려면 굵게 하나로는 부족해서 표기를 늘렸다(2026-10-10).
 *   **굵게**        결론·판단 기준
 *   ==밑줄==        한 글에 한두 번, 가장 중요한 한 줄
 *   ::형광펜::      놓치면 안 되는 기한·숫자
 *   ;;강조색;;      주의가 필요한 말(불리하게 작용하는 사정 등)
 * 많이 쓰면 아무것도 강조되지 않는다. 프롬프트에서 개수를 제한한다.
 */
function inlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/==(.+?)==/g, '<span class="article-underline">$1</span>')
    .replace(/::(.+?)::/g, '<mark class="article-mark">$1</mark>')
    .replace(/;;(.+?);;/g, '<span class="article-accent">$1</span>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}

// 스키마용 순수 텍스트 (마크다운/HTML 마커 제거)
function plainText(value = '') {
  return String(value)
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/==(.+?)==/g, '$1')
    .replace(/::(.+?)::/g, '$1')
    .replace(/;;(.+?);;/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// 본문의 ":::table" 블록 중 "질문 | 답변" 형식을 FAQ 항목으로 추출
function extractFaqPairs(body = '') {
  const pairs = [];
  const seen = new Set();
  const tableRegex = /:::table\r?\n([\s\S]*?)\r?\n:::/g;
  let match;
  while ((match = tableRegex.exec(body)) !== null) {
    const rows = match[1].split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (rows.length < 2) continue;
    const header = rows[0].split('|').map((cell) => cell.trim());
    if (header.length !== 2 || !/질문/.test(header[0]) || !/답/.test(header[1])) continue;
    rows.slice(1).forEach((row) => {
      const cells = row.split('|').map((cell) => cell.trim());
      if (cells.length < 2) return;
      const question = plainText(cells[0]);
      const answer = plainText(cells.slice(1).join(' | '));
      if (!question || !answer || question.length < 3 || answer.length < 3) return;
      if (seen.has(question)) return;
      seen.add(question);
      pairs.push({ question, answer });
    });
  }
  return pairs;
}

function faqSchema(canonical, pairs) {
  if (!pairs.length) return null;
  return {
    '@type': 'FAQPage',
    '@id': `${canonical}#faq`,
    mainEntity: pairs.map((pair) => ({
      '@type': 'Question',
      name: pair.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: pair.answer,
      },
    })),
  };
}

function pageHead({
  title,
  description,
  canonical,
  rootPrefix = '../',
  schema,
  ogType = 'website',
  published,
  modified,
}) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <meta name="author" content="강성수 변호사">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <meta name="theme-color" content="#17243d">
    <link rel="canonical" href="${canonical}">
    <link rel="alternate" type="application/rss+xml" title="${SITE_NAME} 새 글" href="${SITE_URL}/rss.xml">
    <link rel="icon" type="image/png" sizes="512x512" href="${SITE_URL}/assets/images/favicon-v2.png">
    <link rel="apple-touch-icon" href="${SITE_URL}/assets/images/favicon-v2.png">
    <meta property="og:type" content="${ogType}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:image" content="${DEFAULT_SOCIAL_IMAGE}">
    <meta property="og:image:width" content="1000">
    <meta property="og:image:height" content="1000">
    <meta property="og:image:alt" content="울산변호사 강성수 변호사">
    <meta property="og:locale" content="ko_KR">
    <meta property="og:site_name" content="울산변호사 강성수">
    ${published ? `<meta property="article:published_time" content="${published}">` : ''}
    ${modified ? `<meta property="article:modified_time" content="${modified}">` : ''}
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    <meta name="twitter:image" content="${DEFAULT_SOCIAL_IMAGE}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;700;900&family=Noto+Sans+KR:wght@300;400;500;700;900&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
    <noscript><link href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;700;900&family=Noto+Sans+KR:wght@300;400;500;700;900&display=swap" rel="stylesheet"></noscript>
    <link rel="stylesheet" href="${rootPrefix}assets/css/style.css?v=20261019-responsive">
    ${schema ? `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n    </script>` : ''}
</head>`;
}

function siteHeader(active, rootPrefix = '../') {
  return `<header class="header">
        <div class="header-container">
            <div class="logo"><a href="${rootPrefix}" class="text-logo header-text-logo" aria-label="울산형사전문변호사 강성수 홈"><strong>울산형사전문변호사 강성수</strong></a></div>
            <button class="mobile-menu-btn" onclick="toggleMobileMenu()" aria-label="메뉴 열기"><span class="hamburger-line"></span><span class="hamburger-line"></span><span class="hamburger-line"></span></button>
            <nav class="nav" id="mobileNav">
                <a href="${rootPrefix}#home" class="nav-link">홈</a>
                <a href="${rootPrefix}#success" class="nav-link">성공사례</a>
                <a href="${rootPrefix}lawyer/" class="nav-link${active === 'lawyer' ? ' active' : ''}">변호사 소개</a>
                <a href="${rootPrefix}columns/" class="nav-link${active === 'columns' ? ' active' : ''}">칼럼</a>
                <a href="${rootPrefix}cases/" class="nav-link${active === 'cases' ? ' active' : ''}">사례</a>
                <a href="${rootPrefix}#location" class="nav-link">오시는길</a>
            </nav>
        </div>
    </header>`;
}

function bottomBar(rootPrefix = '../') {
  return `<div class="bottom-consult-bar" aria-label="빠른 상담 메뉴">
        <a href="tel:010-7219-9112"><span>전화상담</span></a>
        <a href="https://open.kakao.com/o/se2trwfh" target="_blank" rel="noopener noreferrer"><span>카카오톡</span></a>
    </div>`;
}

function articlePage(item, type, all = []) {
  const isCase = type === 'cases';
  const canonical = `${SITE_URL}/${type}/${item.slug}`;
  const title = isCase
    ? `${item.title} | 강성수 변호사`
    : `${item.title} | 강성수 변호사`;
  const schemaType = isCase ? 'Article' : 'BlogPosting';
  const published = item.date || TODAY;
  const modified = item.modified || item.date || TODAY;
  const articleImage = item.image ? `${SITE_URL}/${item.image}` : DEFAULT_SOCIAL_IMAGE;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': `${SITE_URL}/lawyer/#person`,
        name: '강성수',
        jobTitle: '변호사',
        url: `${SITE_URL}/lawyer/`,
        worksFor: { '@id': `${SITE_URL}/#legal-service` },
      },
      {
        '@type': 'LegalService',
        '@id': `${SITE_URL}/#legal-service`,
        name: '울산변호사 강성수',
        url: `${SITE_URL}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/assets/images/favicon-v2.png`,
          width: 512,
          height: 512,
        },
        telephone: '+82-52-227-2121',
        address: {
          '@type': 'PostalAddress',
          streetAddress: '법대로 86-6 재송빌딩 3층',
          addressLocality: '남구',
          addressRegion: '울산광역시',
          postalCode: '44645',
          addressCountry: 'KR',
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: '울산변호사 강성수',
        alternateName: '울산변호사 강성수',
        publisher: { '@id': `${SITE_URL}/#legal-service` },
        inLanguage: 'ko-KR',
      },
      {
        '@type': schemaType,
        '@id': `${canonical}#article`,
        headline: item.title,
        description: item.description || item.summary || item.title,
        image: articleImage,
        datePublished: published,
        dateModified: modified,
        inLanguage: 'ko-KR',
        author: { '@id': `${SITE_URL}/lawyer/#person` },
        publisher: { '@id': `${SITE_URL}/#legal-service` },
        mainEntityOfPage: { '@id': canonical },
        about: Array.isArray(item.keywords) ? item.keywords : undefined,
      },
      {
        '@type': 'WebPage',
        '@id': canonical,
        url: canonical,
        name: title,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        primaryImageOfPage: { '@type': 'ImageObject', url: articleImage },
        breadcrumb: { '@id': `${canonical}#breadcrumb` },
        inLanguage: 'ko-KR',
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonical}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: isCase ? '성공사례' : '법률 칼럼', item: `${SITE_URL}/${type}/` },
          { '@type': 'ListItem', position: 3, name: item.title, item: canonical },
        ],
      },
    ],
  };

  // 칼럼 본문에 Q&A 표가 있으면 FAQPage 구조화 데이터를 추가 (AI/검색 답변 노출용)
  if (!isCase) {
    const faq = faqSchema(canonical, extractFaqPairs(item.body));
    if (faq) schema['@graph'].push(faq);
  }

  const imageBlock = item.image
    ? `<figure class="article-proof-image"><img src="../${escapeHtml(item.image)}" alt="${escapeHtml(item.imageAlt || item.title)}" loading="lazy" decoding="async"><figcaption>${escapeHtml(item.result || item.category || '성공사례')}</figcaption></figure>`
    : '';
  const judgmentImageBlock = item.judgmentImage
    ? `<figure class="article-proof-image article-judgment-image"><img src="../${escapeHtml(item.judgmentImage)}" alt="${escapeHtml(item.judgmentImageAlt || `${item.title} 판결문`)}" loading="lazy" decoding="async"><figcaption>${escapeHtml(item.judgmentImageCaption || '개인정보를 가린 실제 판결문')}</figcaption></figure>`
    : '';
  const consultImageBlock = item.consultImage
    ? `<figure class="article-consult-image"><img src="../${escapeHtml(item.consultImage)}" alt="${escapeHtml(item.consultImageAlt || '변호사 직접 상담 안내')}" loading="lazy" decoding="async"></figure>`
    : '';
  const lawyerBlock = isCase
    ? `<section class="article-lawyer-card">
                    <div class="article-lawyer-photo"><a href="../lawyer/"><img src="../assets/images/lawyer-card.webp" alt="울산변호사 강성수 변호사" loading="lazy" decoding="async"></a></div>
                    <div class="article-lawyer-copy">
                        <span>ULSAN LAWYER</span>
                        <h2><a href="../lawyer/">강성수 변호사가 직접 상담합니다</a></h2>
                        <p>사무장·상담실장을 거치지 않습니다. 사건 초기 검토부터 재판 대응 방향까지 변호사가 직접 사실관계와 증거자료를 확인합니다.</p>
                    </div>
                </section>`
    : '';

  const group = categoryGroup(item.category);
  const practice = !isCase ? PRACTICE_LINKS[group.key] : null;
  const catPageKey = (!isCase && CATEGORY_PAGES[group.key]) ? group.key : null;
  const breadcrumbNav = `<nav class="article-breadcrumb" aria-label="현재 위치">
            <a href="../">홈</a><span aria-hidden="true">›</span><a href="../${type}/">${isCase ? '성공사례' : '법률 칼럼'}</a>${catPageKey ? `<span aria-hidden="true">›</span><a href="${catPageKey}/">${escapeHtml(group.label)}</a>` : ''}<span aria-hidden="true">›</span><span class="article-breadcrumb-current">${escapeHtml(item.title)}</span>
        </nav>`;
  const related = isCase ? [] : relatedColumns(item, all);
  const relatedSection = related.length ? `<section class="article-related">
            <div class="article-related-inner">
                <h2>같은 분야의 다른 칼럼</h2>
                <div class="column-grid">
                    ${related.map((rel) => `<article class="column-card">
                        <a href="${escapeHtml(rel.slug)}">
                            <span class="column-category">${escapeHtml(categoryGroup(rel.category).label)}</span>
                            <h3>${escapeHtml(rel.title)}</h3>
                            <p>${escapeHtml(rel.summary || rel.description || '')}</p>
                            <span class="column-more">칼럼 읽기</span>
                        </a>
                    </article>`).join('\n                    ')}
                </div>
            </div>
        </section>` : '';
  const practiceBlock = practice ? `<a class="article-practice-link" href="${practice.url}">${escapeHtml(practice.label)} 상담 &rarr;</a>` : '';

  return `${pageHead({ title, description: item.description || item.summary || item.title, canonical, schema, ogType: 'article', published, modified })}
<body class="article-page">
    ${siteHeader(isCase ? 'cases' : 'columns')}
    <main>
        ${breadcrumbNav}
        <section class="article-hero">
            <div class="article-hero-inner">
                <span class="article-eyebrow">${escapeHtml(item.category || (isCase ? '성공사례' : '법률 칼럼'))}</span>
                <h1>${escapeHtml(item.title)}</h1>
                <p>${escapeHtml(item.summary || item.description || '')}</p>
                <div class="article-meta">
                    <span>작성일 ${formatDate(item.date)}</span>
                    <span><a href="../lawyer/">강성수 변호사</a></span>
                    ${isCase && item.result ? `<span>결과 ${escapeHtml(item.result)}</span>` : ''}
                </div>
            </div>
        </section>
        <section class="article-wrap">
            <article class="article-body">
                ${consultImageBlock}
                ${imageBlock}
                ${judgmentImageBlock}
                ${lawyerBlock}
                ${markdownToHtml(item.body)}
                <p class="article-disclaimer">이 글은 일반적인 법률 정보 제공을 위한 자료이며, 개별 사건의 결과를 보장하지 않습니다. 구체적인 대응은 사실관계와 증거에 따라 달라질 수 있습니다.</p>
            </article>
            <aside class="article-side">
                <h3>${isCase ? '비슷한 사건 상담' : '상담 안내'}</h3>
                <p>사무장·상담실장 없이 변호사가 직접 상담합니다. 사건 자료를 정리해 오시면 더 빠르게 쟁점을 확인할 수 있습니다.</p>
                <a href="tel:010-7219-9112">전화 상담하기</a>
                ${practiceBlock}
            </aside>
        </section>
        ${relatedSection}
    </main>
    ${bottomBar()}
    <script src="../assets/js/main.js?v=20260623-auto"></script>
</body>
</html>
`;
}

const COLUMN_FILTER_SCRIPT = `(function(){
  var grid = document.getElementById('columnGrid');
  if(!grid){return;}
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.column-card'));
  var search = document.getElementById('columnSearch');
  var clearBtn = document.getElementById('columnSearchClear');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.column-chip'));
  var countEl = document.getElementById('columnCount');
  var emptyEl = document.getElementById('columnEmpty');
  var activeCat = 'all';
  function norm(value){return (value||'').toString().toLowerCase().replace(/\\s+/g,'');}
  function apply(){
    var q = norm(search ? search.value : '');
    var shown = 0;
    cards.forEach(function(card){
      var cat = card.getAttribute('data-cat') || '';
      var text = card.getAttribute('data-text') || '';
      var okCat = activeCat === 'all' || cat === activeCat;
      var okQuery = !q || text.indexOf(q) !== -1;
      var show = okCat && okQuery;
      card.style.display = show ? '' : 'none';
      if(show){shown++;}
    });
    if(countEl){countEl.textContent = q || activeCat !== 'all' ? (shown + '개 칼럼') : ('전체 ' + cards.length + '개 칼럼');}
    if(emptyEl){emptyEl.hidden = shown !== 0;}
    if(clearBtn){clearBtn.hidden = !(search && search.value);}
  }
  if(search){search.addEventListener('input', apply);}
  if(clearBtn){clearBtn.addEventListener('click', function(){search.value=''; search.focus(); apply();});}
  chips.forEach(function(chip){
    chip.addEventListener('click', function(){
      chips.forEach(function(other){other.classList.remove('is-active'); other.setAttribute('aria-selected','false');});
      chip.classList.add('is-active');
      chip.setAttribute('aria-selected','true');
      activeCat = chip.getAttribute('data-filter') || 'all';
      apply();
    });
  });
  apply();
})();`;

function listingPage(type, items, cases) {
  const isCase = type === 'cases';
  const title = isCase ? '성공사례 | 울산변호사 강성수' : '울산변호사 법률칼럼 | 형사·이혼·민사·교통사고 상담';
  const description = isCase
    ? '울산변호사 강성수 변호사가 직접 수행한 형사·민사·가사 사건의 쟁점, 대응 과정과 결과를 성공사례로 정리했습니다.'
    : '울산변호사 강성수가 형사·성범죄·이혼·민사·교통사고·음주운전·상속 사건의 대응 절차와 자주 묻는 질문을 정리한 법률상담 칼럼입니다.';
  const eyebrow = isCase ? 'Success Cases' : 'Legal Column';
  const h1 = isCase ? '강성수 변호사의 성공사례' : '울산변호사 강성수의 법률 칼럼';
  const lead = isCase
    ? '형사·민사·가사 사건의 실제 결과 19건을 한곳에 정리했습니다.'
    : '울산 형사·성범죄·이혼·민사·교통사고·음주운전·상속 상담에서 자주 묻는 질문을 사건별로 정리했습니다.';

  if (isCase) {
    const allCases = [
      ...items.map((item) => ({ ...item, href: `/cases/${item.slug}` })),
      ...CASE_LIST_EXTRAS,
    ];
    const cards = allCases.map((item) => `<article class="result-card">
                    <a href="${escapeHtml(item.href)}">
                        <div class="result-media"><img src="../${escapeHtml(item.image || 'assets/images/lawyer-direct-consultation.webp')}" alt="${escapeHtml(item.imageAlt || item.title)}" loading="lazy" decoding="async" width="966" height="966"><span class="result-stamp">${escapeHtml(item.result || '성공')}</span></div>
                        <div class="result-body"><span class="result-type">${escapeHtml(item.category || '성공사례')}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary || item.description || '')}</p></div>
                    </a>
                </article>`).join('\n');
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: h1,
      url: `${SITE_URL}/${type}/`,
      publisher: { '@type': 'LegalService', name: '울산변호사 강성수' },
    };
    const caseHead = pageHead({ title, description, canonical: `${SITE_URL}/${type}/`, schema })
      .replace('style.css?v=20261019-responsive', 'style.css?v=20261019-cases-full')
      .replace(/^[ \t]+$/gm, '');
    return `${caseHead}
<body class="columns-page">
    ${siteHeader('cases')}
    <main>
        <section class="columns-hero">
            <div class="columns-hero-inner">
                <span class="column-eyebrow">${eyebrow}</span>
                <h1>${h1}</h1>
                <p>${lead}</p>
            </div>
        </section>
        <section class="columns-content">
            <div class="result-grid">
                ${cards || '<p class="empty-state">등록된 글이 없습니다.</p>'}
            </div>
        </section>
    </main>
    ${bottomBar()}
    <script src="../assets/js/main.js?v=20260623-auto"></script>
</body>
</html>
`;
  }

  // ----- 칼럼 목록 페이지 -----
  const counts = {};
  items.forEach((item) => {
    const key = categoryGroup(item.category).key;
    counts[key] = (counts[key] || 0) + 1;
  });
  const chipDefs = [{ key: 'all', label: '전체' }];
  COLUMN_CATEGORIES.forEach((group) => {
    if (counts[group.key]) chipDefs.push({ key: group.key, label: group.label });
  });
  if (counts.etc) chipDefs.push({ key: 'etc', label: '기타' });

  const chips = chipDefs.map((chip, index) => `<button type="button" class="column-chip${index === 0 ? ' is-active' : ''}" data-filter="${chip.key}" role="tab" aria-selected="${index === 0 ? 'true' : 'false'}">${escapeHtml(chip.label)}${chip.key === 'all' ? '' : ` <span class="column-chip-count">${counts[chip.key]}</span>`}</button>`).join('\n                    ');

  const cards = items.map((item) => {
    const group = categoryGroup(item.category);
    const searchText = [item.title, item.summary, item.description, Array.isArray(item.keywords) ? item.keywords.join(' ') : item.keywords, group.label, item.category]
      .filter(Boolean).join(' ').toLowerCase().replace(/\s+/g, '');
    return `<article class="column-card" data-cat="${group.key}" data-text="${escapeHtml(searchText)}">
                    <a href="${item.slug}">
                        <span class="column-category">${escapeHtml(group.label)}</span>
                        <h3>${escapeHtml(item.title)}</h3>
                        <p>${escapeHtml(item.summary || item.description || '')}</p>
                        <span class="column-card-meta">
                            <time class="column-date" datetime="${escapeHtml(String(item.date || TODAY).slice(0, 10))}">${formatDate(item.date)}</time>
                            <span class="column-more">칼럼 읽기</span>
                        </span>
                    </a>
                </article>`;
  }).join('\n');

  const successItems = columnSuccessCards(items, cases);
  const successCards = successItems.map((item) => `<article class="result-card">
                    <a href="${escapeHtml(item.href)}">
                        <div class="result-media"><img src="../${escapeHtml(item.image)}" alt="${escapeHtml(item.imageAlt)}" loading="lazy" decoding="async"><span class="result-stamp">${escapeHtml(item.result)}</span></div>
                        <div class="result-body"><span class="result-type">${escapeHtml(item.category)}</span><h3>${escapeHtml(item.title)}</h3></div>
                    </a>
                </article>`).join('\n                ');
  const successSection = successItems.length ? `<section class="column-success">
            <div class="column-success-inner">
                <div class="column-success-head">
                    <span class="column-eyebrow">Success Cases</span>
                    <h2>대표 성공사례</h2>
                    <p>강성수 변호사가 직접 이끌어낸 실제 사건 결과입니다.</p>
                </div>
                <div class="result-grid">
                ${successCards}
                </div>
                <div class="column-success-action"><a href="../#success" class="column-list-button">전체 성공사례 보기</a></div>
            </div>
        </section>` : '';

  const catLinkItems = Object.keys(CATEGORY_PAGES)
    .filter((ckey) => counts[ckey])
    .map((ckey) => `<a href="${ckey}/">${escapeHtml(CATEGORY_PAGES[ckey].label)} 칼럼 <span>${counts[ckey]}</span></a>`)
    .join('\n                ');
  const catLinksNav = catLinkItems ? `<nav class="column-cat-links" aria-label="분야별 칼럼 모아보기">
                <span class="column-cat-links-label">분야별 모아보기</span>
                ${catLinkItems}
            </nav>` : '';

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Blog',
        '@id': `${SITE_URL}/columns/#blog`,
        name: h1,
        url: `${SITE_URL}/columns/`,
        description,
        inLanguage: 'ko-KR',
        publisher: { '@type': 'LegalService', name: '울산변호사 강성수', url: `${SITE_URL}/` },
        blogPost: items.slice(0, 20).map((item) => ({
          '@type': 'BlogPosting',
          headline: item.title,
          url: `${SITE_URL}/columns/${item.slug}`,
          datePublished: item.date || TODAY,
          author: { '@type': 'Person', name: '강성수' },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: '법률 칼럼', item: `${SITE_URL}/columns/` },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          ['울산변호사 상담 전 어떤 자료를 준비해야 하나요?', '사건 경위를 날짜순으로 정리하고 계약서, 고소장, 소장, 문자, 카카오톡, 녹취와 입금내역처럼 사실관계를 확인할 자료를 준비하면 좋습니다.'],
          ['형사사건은 언제 변호사와 상담하는 것이 좋나요?', '첫 경찰조사에서 남긴 진술이 이후 수사와 재판의 기준이 될 수 있으므로 출석 전에 사실관계와 증거를 점검하는 것이 좋습니다.'],
          ['전화상담과 방문상담 중 무엇이 좋나요?', '간단한 절차 확인은 전화로 가능하지만 기록이 많거나 쟁점이 복잡한 사건은 자료를 함께 보는 방문상담이 더 정확할 수 있습니다.'],
        ].map(([name, text]) => ({
          '@type': 'Question',
          name,
          acceptedAnswer: { '@type': 'Answer', text },
        })),
      },
    ],
  };

  const seoIntro = `<section class="columns-seo-intro" aria-labelledby="columnsGuideTitle">
            <div class="columns-seo-intro-inner">
                <span class="column-eyebrow">Ulsan Legal Guide</span>
                <h2 id="columnsGuideTitle">사건 분야별 울산 법률상담 안내</h2>
                <p>법률문제는 같은 사건명이라도 현재 단계와 증거에 따라 대응 순서가 달라집니다. 아래 분야별 칼럼에서 경찰조사, 소송 준비, 합의와 증거 확보 방법을 먼저 확인할 수 있습니다.</p>
                <div class="columns-guide-links">
                    <a href="../criminal/"><strong>울산형사변호사</strong><span>경찰조사·구속·사기 사건</span></a>
                    <a href="../sex-crime/"><strong>울산성범죄변호사</strong><span>강제추행·준강간·카촬죄</span></a>
                    <a href="../divorce/"><strong>울산이혼변호사</strong><span>재산분할·양육권·위자료</span></a>
                    <a href="../traffic-accident/"><strong>울산교통사고변호사</strong><span>형사합의·중상해·사망사고</span></a>
                    <a href="../dui/"><strong>울산음주운전변호사</strong><span>재범·측정거부·면허취소</span></a>
                    <a href="../civil/"><strong>울산민사변호사</strong><span>대여금·손해배상·강제집행</span></a>
                    <a href="../inheritance/"><strong>울산상속변호사</strong><span>상속재산분할·유류분</span></a>
                    <a href="../real-estate/"><strong>울산부동산변호사</strong><span>전세보증금·임대차·매매</span></a>
                </div>
            </div>
        </section>`;

  const faqSection = `<section class="columns-faq" aria-labelledby="columnsFaqTitle">
            <div class="columns-faq-inner">
                <span class="column-eyebrow">Frequently Asked Questions</span>
                <h2 id="columnsFaqTitle">울산 법률상담 자주 묻는 질문</h2>
                <details><summary>상담 전에 어떤 자료를 준비해야 하나요?</summary><p>사건 경위를 날짜순으로 정리하고 계약서, 고소장, 소장, 문자, 카카오톡, 녹취와 입금내역처럼 사실관계를 확인할 자료를 준비하면 좋습니다.</p></details>
                <details><summary>형사사건은 언제 상담하는 것이 좋나요?</summary><p>첫 경찰조사에서 남긴 진술이 이후 절차의 기준이 될 수 있으므로 출석 전에 사실관계와 증거를 점검하는 것이 좋습니다.</p></details>
                <details><summary>전화상담과 방문상담 중 무엇이 좋나요?</summary><p>간단한 절차 확인은 전화로 가능하지만 기록이 많거나 쟁점이 복잡한 사건은 자료를 함께 보는 방문상담이 더 정확할 수 있습니다.</p></details>
                <a class="column-list-button" href="../lawyer/">강성수 변호사 직접 상담 안내</a>
            </div>
        </section>`;

  return `${pageHead({ title, description, canonical: `${SITE_URL}/${type}/`, schema })}
<body class="columns-page">
    ${siteHeader('columns')}
    <main>
        <section class="columns-hero">
            <div class="columns-hero-inner">
                <span class="column-eyebrow">${eyebrow}</span>
                <h1>${h1}</h1>
                <p>${lead}</p>
            </div>
        </section>
        ${seoIntro}
        ${successSection}
        <section class="columns-content">
            ${catLinksNav}
            <div class="column-toolbar">
                <div class="column-search">
                    <svg class="column-search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="M20 20l-3.2-3.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                    <input type="search" id="columnSearch" class="column-search-input" placeholder="키워드로 검색 (예: 음주운전, 불송치, 상간)" aria-label="칼럼 검색" autocomplete="off">
                    <button type="button" id="columnSearchClear" class="column-search-clear" aria-label="검색어 지우기" hidden>&times;</button>
                </div>
                <div class="column-filters" role="tablist" aria-label="칼럼 분야">
                    ${chips}
                </div>
            </div>
            <p class="column-count" id="columnCount" aria-live="polite">전체 ${items.length}개 칼럼</p>
            <div class="column-grid" id="columnGrid">
                ${cards || '<p class="empty-state">등록된 글이 없습니다.</p>'}
            </div>
            <p class="empty-state" id="columnEmpty" hidden>검색 결과가 없습니다. 다른 키워드로 검색하거나 분야를 바꿔보세요.</p>
        </section>
        ${faqSection}
    </main>
    ${bottomBar()}
    <script src="../assets/js/main.js?v=20260623-auto"></script>
    <script>${COLUMN_FILTER_SCRIPT}</script>
</body>
</html>
`;
}

function categoryPage(key, meta, items) {
  const rootPrefix = '../../';
  const canonical = `${SITE_URL}/columns/${key}/`;
  const title = `${meta.kw} 칼럼 | 강성수 변호사`;
  const description = meta.desc;
  const dir = PRACTICE_DIR[key];
  const practiceHref = dir ? `${rootPrefix}${dir}/` : rootPrefix;

  const cards = items.map((item) => `<article class="column-card">
                    <a href="../${escapeHtml(item.slug)}">
                        <span class="column-category">${escapeHtml(categoryGroup(item.category).label)}</span>
                        <h3>${escapeHtml(item.title)}</h3>
                        <p>${escapeHtml(item.summary || item.description || '')}</p>
                        <span class="column-card-meta">
                            <time class="column-date" datetime="${escapeHtml(String(item.date || TODAY).slice(0, 10))}">${formatDate(item.date)}</time>
                            <span class="column-more">칼럼 읽기</span>
                        </span>
                    </a>
                </article>`).join('\n                ');

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#collection`,
        name: meta.h1,
        url: canonical,
        description,
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${SITE_URL}/columns/#blog` },
        publisher: { '@type': 'LegalService', name: '울산변호사 강성수', url: `${SITE_URL}/` },
      },
      {
        '@type': 'ItemList',
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `${SITE_URL}/columns/${item.slug}`,
          name: item.title,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: '법률 칼럼', item: `${SITE_URL}/columns/` },
          { '@type': 'ListItem', position: 3, name: meta.h1, item: canonical },
        ],
      },
    ],
  };

  return `${pageHead({ title, description, canonical, rootPrefix, schema })}
<body class="columns-page category-page">
    ${siteHeader('columns', rootPrefix)}
    <main>
        <nav class="article-breadcrumb" aria-label="현재 위치">
            <a href="${rootPrefix}">홈</a><span aria-hidden="true">›</span><a href="../">법률 칼럼</a><span aria-hidden="true">›</span><span class="article-breadcrumb-current">${escapeHtml(meta.label)}</span>
        </nav>
        <section class="columns-hero">
            <div class="columns-hero-inner">
                <span class="column-eyebrow">Legal Column</span>
                <h1>${escapeHtml(meta.h1)}</h1>
                <p>${escapeHtml(description)}</p>
                <div class="category-hero-actions">
                    <a class="article-practice-link" href="${practiceHref}">${escapeHtml(meta.kw)} 상담 &rarr;</a>
                    <a class="category-all-link" href="../">전체 칼럼 보기 &rarr;</a>
                </div>
            </div>
        </section>
        <section class="columns-content">
            <p class="column-count">${escapeHtml(meta.label)} 분야 칼럼 ${items.length}개</p>
            <div class="column-grid">
                ${cards}
            </div>
        </section>
    </main>
    ${bottomBar(rootPrefix)}
    <script src="${rootPrefix}assets/js/main.js?v=20260623-auto"></script>
</body>
</html>
`;
}

function homepageColumnCards(items) {
  return items.slice(0, 3).map((item) => `<article class="column-card">
                    <a href="columns/${item.slug}">
                        <span class="column-category">${escapeHtml(item.category || '법률 칼럼')}</span>
                        <h3>${escapeHtml(item.title)}</h3>
                        <p>${escapeHtml(item.summary || item.description || '')}</p>
                        <span class="column-more">칼럼 읽기</span>
                    </a>
                </article>`).join('\n');
}

function resultFromCaseTitle(title) {
  if (title.includes('기소유예')) return '기소유예';
  if (title.includes('무죄')) return '무죄';
  if (title.includes('불송치')) return '불송치';
  if (title.includes('불기소') || title.includes('무혐의') || title.includes('혐의없음')) return '무혐의';
  if (title.includes('집행유예')) return '집행유예';
  if (title.includes('벌금')) return '벌금형';
  if (title.includes('감액') || title.includes('감형')) return '감액';
  if (title.includes('승소') || title.includes('역전') || title.includes('인정')) return '승소';
  if (title.includes('가압류') || title.includes('묶어')) return '가압류';
  if (title.includes('병합')) return '병합심리';
  if (title.includes('조기 해결')) return '조기해결';
  return '성공';
}

function columnSuccessCards(columns, cases) {
  const seen = new Set();
  const fromCases = (cases || [])
    .filter((item) => item.image)
    .map((item) => ({
      title: item.title,
      image: item.image,
      imageAlt: item.imageAlt || item.title,
      result: item.result || resultFromCaseTitle(item.title),
      category: categoryGroup(item.category).label,
      href: `../cases/${item.slug}`,
      date: item.date || '',
    }));
  const fromColumns = (columns || [])
    .filter((item) => item.image && !/guide/i.test(item.slug))
    .map((item) => ({
      title: item.title,
      image: item.image,
      imageAlt: item.imageAlt || item.title,
      result: item.result || resultFromCaseTitle(item.title),
      category: categoryGroup(item.category).label,
      href: item.slug,
      date: item.date || '',
    }));
  return [...fromCases, ...fromColumns]
    .filter((item) => {
      if (seen.has(item.title)) return false;
      seen.add(item.title);
      return true;
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 8);
}

function additionalSuccessCases(items) {
  const rows = [];
  items.forEach((item) => {
    const match = item.body.match(/## 수많은 사건 중 일부 성공사례[\s\S]*?:::table\r?\n([\s\S]*?)\r?\n:::/);
    if (!match) return;
    match[1].split(/\r?\n/).map((line) => line.trim()).filter(Boolean).forEach((line) => {
      if (line.startsWith('분야 |')) return;
      const [category, title] = line.split('|').map((cell) => cell.trim());
      if (!category || !title) return;
      rows.push({
        category,
        title,
        result: resultFromCaseTitle(title),
        image: STATIC_SUCCESS_IMAGES[rows.length] || 'assets/images/lawyer-direct-consultation.webp',
        imageAlt: `${title} 자료`,
        href: 'cases/',
      });
    });
  });
  return rows;
}

function homepageCaseCards(items) {
  const seen = new Set();
  const combined = [
    ...items.map((item) => ({ ...item, href: `cases/${item.slug}` })),
    ...additionalSuccessCases(items),
  ].filter((item) => {
    if (seen.has(item.title)) return false;
    seen.add(item.title);
    return true;
  });

  return combined.slice(0, 20).map((item) => `<article class="result-card"><a href="${escapeHtml(item.href || 'cases/')}"><div class="result-media"><img src="${escapeHtml(item.image || 'assets/images/lawyer-direct-consultation.webp')}" alt="${escapeHtml(item.imageAlt || item.title)}" loading="lazy" decoding="async"><span class="result-stamp">${escapeHtml(item.result || '성공')}</span></div><div class="result-body"><span class="result-type">${escapeHtml(item.category || '성공사례')}</span><h3>${escapeHtml(item.title)}</h3></div></a></article>`).join('\n                ');
}
function replaceHomepageSections(columns, cases) {
  const indexPath = path.join(ROOT, 'index.html');
  if (!fs.existsSync(indexPath)) return;
  let html = fs.readFileSync(indexPath, 'utf8');

  if (columns.length) {
    html = html.replace(
      /(<section class="column-preview" id="columns">[\s\S]*?<div class="column-grid">)([\s\S]*?)(<\/div>\s*<div class="column-preview-action">)/,
      `$1\n                ${homepageColumnCards(columns)}\n            $3`
    );
  }

  html = html.replace(
    /(<section class="success-proof" id="proof">[\s\S]*?<p class="section-subtitle">)([\s\S]*?)(<\/p>)/,
    '$1사건별 핵심 결과를 한눈에 볼 수 있도록 정리했습니다.$3'
  );

  html = html.replace(
    /(<section class="success-proof" id="proof">[\s\S]*?<div class="result-grid">)([\s\S]*?)(<\/div>\s*<\/div>\s*<\/section>)/,
    `$1\n                ${homepageCaseCards(cases)}\n            $3`
  );

  html = html.replace(/href="\.\.\/#consult"/g, 'href="https://open.kakao.com/o/se2trwfh" target="_blank" rel="noopener noreferrer"');
  fs.writeFileSync(indexPath, html, 'utf8');
}

function buildSitemap(columns, cases) {
  const latestContentDate = [...columns, ...cases]
    .map((item) => item.modified || item.date || SITE_UPDATED)
    .sort()
    .pop() || SITE_UPDATED;
  const staticUrls = [
    ['/', SITE_UPDATED],
    ['/lawyer/', SITE_UPDATED],
    ['/criminal/', SITE_UPDATED],
    ['/divorce/', SITE_UPDATED],
    ['/sex-crime/', SITE_UPDATED],
    ['/real-estate/', SITE_UPDATED],
    ['/traffic-accident/', latestContentDate],
    ['/inheritance/', latestContentDate],
    ['/civil/', SITE_UPDATED],
    ['/affair-lawsuit/', SITE_UPDATED],
    ['/dui/', SITE_UPDATED],
    ['/columns/', latestContentDate],
    ['/cases/', latestContentDate],
    ['/press/', SITE_UPDATED],
    ['/law-office/', '2026-11-02'],
    ['/areas/', '2026-11-02'],
    ['/areas/yangsan/', '2026-11-02'],
    ['/areas/gyeongju/', '2026-11-02'],
    ['/areas/gijang/', '2026-11-02'],
    ['/areas/miryang/', '2026-11-02'],
    ['/guides/', '2026-11-02'],
    ['/guides/civil-litigation-lawyer/', '2026-11-02'],
    ['/guides/real-estate-specialist-lawyer/', '2026-11-02'],
    ['/guides/criminal-litigation-lawyer/', '2026-11-02'],
  ];

  const urls = staticUrls.map(([url, lastmod]) => ({ loc: `${SITE_URL}${url}`, lastmod }));
  Object.keys(CATEGORY_PAGES).forEach((key) => {
    const catItems = columns.filter((item) => categoryGroup(item.category).key === key);
    if (!catItems.length) return;
    const lastmod = catItems.map((item) => item.modified || item.date || SITE_UPDATED).sort().pop();
    urls.push({ loc: `${SITE_URL}/columns/${key}/`, lastmod });
  });
  columns.forEach((item) => urls.push({ loc: `${SITE_URL}/columns/${item.slug}`, lastmod: item.modified || item.date || SITE_UPDATED }));
  cases.forEach((item) => urls.push({ loc: `${SITE_URL}/cases/${item.slug}`, lastmod: item.modified || item.date || SITE_UPDATED }));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url>
    <loc>${url.loc}</loc>
    <lastmod>${url.lastmod}</lastmod>
  </url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml, 'utf8');
}

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// AI 검색 크롤러가 읽는 llms.txt 에 발행된 칼럼 목록을 분야별로 채워 넣는다.
// 정적으로 관리하던 앞부분(소개·분야별 안내·인용 시 유의사항)은 그대로 두고
// '## 분야별 칼럼' 구간만 매 빌드마다 다시 생성한다.
function buildLlmsTxt(columns, cases) {
  const filePath = path.join(ROOT, 'llms.txt');
  if (!fs.existsSync(filePath)) return;

  const raw = fs.readFileSync(filePath, 'utf8');
  const NOTE = '## 인용 시 유의사항';
  const noteIndex = raw.indexOf(NOTE);
  if (noteIndex === -1) return;

  // 이전 빌드가 넣어 둔 구간은 걷어내고 다시 만든다
  let head = raw.slice(0, noteIndex).replace(/## 분야별 칼럼[\s\S]*$/, '');
  const tail = raw.slice(noteIndex);

  const buckets = new Map();
  for (const item of columns) {
    const group = categoryGroup(item.category);
    if (!buckets.has(group.label)) buckets.set(group.label, []);
    buckets.get(group.label).push(item);
  }

  const lines = ['## 분야별 칼럼', ''];
  for (const [label, items] of buckets) {
    lines.push(`### ${label}`, '');
    for (const item of items.sort((a, b) => String(b.date).localeCompare(String(a.date)))) {
      const note = String(item.summary || item.description || '').replace(/\s+/g, ' ').slice(0, 110);
      lines.push(`- [${item.title}](${SITE_URL}/columns/${item.slug}) (${item.date}): ${note}`);
    }
    lines.push('');
  }

  if (cases.length) {
    lines.push('### 성공사례 페이지', '');
    for (const item of cases) {
      lines.push(`- [${item.title}](${SITE_URL}/cases/${item.slug}) (${item.date})`);
    }
    lines.push('');
  }

  fs.writeFileSync(filePath, `${head.trimEnd()}\n\n${lines.join('\n').trimEnd()}\n\n${tail}`, 'utf8');
}

function buildRss(columns, cases) {
  const items = [
    ...columns.map((item) => ({ ...item, type: 'columns' })),
    ...cases.map((item) => ({ ...item, type: 'cases' })),
  ]
    .sort((a, b) => String(b.modified || b.date || '').localeCompare(String(a.modified || a.date || '')))
    .slice(0, 30);
  const latestFeedDate = [SITE_UPDATED, ...items.map((item) => item.modified || item.date || SITE_UPDATED)].sort().pop();

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${SITE_URL}/</link>
    <description>울산 형사·민사·이혼·성범죄·부동산 사건의 법률 칼럼과 성공사례</description>
    <language>ko-KR</language>
    <lastBuildDate>${new Date(`${latestFeedDate}T00:00:00+09:00`).toUTCString()}</lastBuildDate>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
${items.map((item) => {
    const link = `${SITE_URL}/${item.type}/${item.slug}`;
    const date = new Date(`${item.modified || item.date || SITE_UPDATED}T00:00:00+09:00`).toUTCString();
    return `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${date}</pubDate>
      <category>${escapeXml(item.category || (item.type === 'cases' ? '성공사례' : '법률 칼럼'))}</category>
      <description>${escapeXml(item.description || item.summary || item.title)}</description>
    </item>`;
  }).join('\n')}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(ROOT, 'rss.xml'), rss, 'utf8');
}

function removeIfExists(filePath) {
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

// 발행된 글에 대응하지 않는 상세페이지 HTML을 제거한다 (index.html과 카테고리 디렉터리는 제외).
function pruneOrphanPages(type, items) {
  const dir = path.join(ROOT, type);
  if (!fs.existsSync(dir)) return [];

  const published = new Set(items.map((item) => item.slug));
  const removed = [];

  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    if (!entry.isFile() || !entry.name.endsWith('.html')) return;
    const slug = path.basename(entry.name, '.html');
    if (slug === 'index' || published.has(slug)) return;
    fs.unlinkSync(path.join(dir, entry.name));
    removed.push(slug);
  });

  if (removed.length) {
    console.log(`Removed ${removed.length} unpublished page(s) from /${type}: ${removed.sort().join(', ')}`);
  }
  return removed;
}

function build() {
  const columns = readMarkdownItems('columns');
  const cases = readMarkdownItems('cases');

  ensureDir(path.join(ROOT, 'columns'));
  ensureDir(path.join(ROOT, 'cases'));

  columns.forEach((item) => fs.writeFileSync(path.join(ROOT, 'columns', `${item.slug}.html`), articlePage(item, 'columns', columns), 'utf8'));
  cases.forEach((item) => fs.writeFileSync(path.join(ROOT, 'cases', `${item.slug}.html`), articlePage(item, 'cases'), 'utf8'));

  fs.writeFileSync(path.join(ROOT, 'columns', 'index.html'), listingPage('columns', columns, cases), 'utf8');
  fs.writeFileSync(path.join(ROOT, 'cases', 'index.html'), listingPage('cases', cases), 'utf8');

  let categoryPageCount = 0;
  Object.keys(CATEGORY_PAGES).forEach((key) => {
    const catItems = columns.filter((item) => categoryGroup(item.category).key === key);
    if (!catItems.length) {
      removeIfExists(path.join(ROOT, 'columns', key, 'index.html'));
      return;
    }
    ensureDir(path.join(ROOT, 'columns', key));
    fs.writeFileSync(path.join(ROOT, 'columns', key, 'index.html'), categoryPage(key, CATEGORY_PAGES[key], catItems), 'utf8');
    categoryPageCount += 1;
  });

  // 발행 대상에서 빠진 글의 HTML이 남아 있으면 sitemap과 어긋나 SEO 검사에 걸린다.
  // 예약 발행분을 미리 빌드했다가 되돌린 경우가 대표적이므로 매 빌드마다 정리한다.
  pruneOrphanPages('columns', columns);
  pruneOrphanPages('cases', cases);

  replaceHomepageSections(columns, cases);
  buildSitemap(columns, cases);
  buildRss(columns, cases);
  buildLlmsTxt(columns, cases);

  console.log(`Built ${columns.length} columns, ${cases.length} success cases, ${categoryPageCount} category pages.`);

  if (tableWarnings.length) {
    console.warn(`\n경고: :::table 은 2열까지만 표시됩니다. 3열 이상으로 작성된 행 ${tableWarnings.length}개를 합쳐서 출력했습니다.`);
    tableWarnings.forEach((row) => console.warn(`  - ${row}`));
    console.warn('표를 2열로 나누면 모바일에서도 읽기 편합니다.\n');
  }
}

build();
