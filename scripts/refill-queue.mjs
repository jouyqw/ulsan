/**
 * 울산변호사 강성수 — 칼럼 큐 자동 보충
 *
 *   node scripts/refill-queue.mjs --check        예약 잔량만 본다
 *   node scripts/refill-queue.mjs                부족하면 채운다(로컬만)
 *   node scripts/refill-queue.mjs --git          채운 뒤 커밋·푸시까지 한다
 *   node scripts/refill-queue.mjs --force 3      잔량과 무관하게 3편 쓴다
 *
 * 구조
 *   content/columns/<slug>.md 의 frontmatter date 가 곧 예약일이다.
 *   .github/workflows/publish-columns.yml 이 매일 09:00 KST 에 빌드하면
 *   date 가 도래한 글만 HTML·목록·사이트맵·RSS 에 들어간다.
 *   즉 "글을 쓰는 것" 과 "내보내는 것" 이 이미 분리돼 있고, 여기서 채우는 건 앞쪽뿐이다.
 *
 *   2026-08-23 이후 발행이 멈춘 원인은 워크플로 고장이 아니라 예약분 소진이었다.
 *   72편을 전부 발행하고 나니 매일 돌아도 낼 것이 없었고, 아무 알림도 뜨지 않았다.
 *
 * 안전장치
 *   - 규격검사를 통과한 초안만 남긴다. 하나라도 어긋나면 그 파일을 지운다.
 *   - PUBLISH_ALL=1 로 실제 빌드·SEO 검사까지 돌려 본 뒤 산출물을 되돌린다.
 *     초안 하나가 빌드를 깨뜨리면 하루치가 아니라 사이트 전체 발행이 멈추기 때문이다.
 *   - 실패는 바탕화면 파일로 알린다.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const COLUMNS = path.join(ROOT, 'content', 'columns');
const BANK = path.join(ROOT, 'content', 'topic-bank.json');
const LOG = path.join(ROOT, 'refill.log');
const LOCK = path.join(ROOT, '.refill.lock');
const DESK = path.join(process.env.USERPROFILE || '', 'Desktop', '울산_칼럼보충_실패.txt');

/**
 * 상담 권역. keywords 검사가 이 표를 본다 — 표를 늘리면 검사도 따라온다.
 *
 * 2026-11-02 주변지역을 넣었다. 사무소는 울산 남구인데 사건은 시 경계를 안 따른다.
 * 네이버 검색광고 실측으로 주변 수요가 울산에 못지않다는 걸 확인했다.
 *   울산변호사 4,940 · 경주변호사 4,510 · 양산변호사 970 · 밀양변호사 880
 *   경주이혼변호사 465 · 양산이혼변호사 420 · 양산변호사사무실 410
 *
 * 경주가 울산과 거의 맞먹는데 글이 한 편도 없었다. 차로 사십 분 거리다.
 * '지역+분야변호사' 는 백 회 미만으로 작다 — 사람들은 분야를 좁히기 전에
 * 지역으로 먼저 찾는다. 그래서 분야 없는 형태를 먼저 노린다.
 */
/* 2026-11-26 포항·김해를 권역에 넣는다.
 * 포항변호사 1,730 · 김해변호사 1,580 이다. 양산 170 · 밀양 140 보다 열 배 크다.
 * 다만 관할이 갈린다 — 포항은 대구지법 포항지원, 김해는 창원지법이다.
 * 울산 글을 지역명만 바꿔 쓰면 틀린 글이 되므로 관할을 축으로 둔다. */
const REGIONS = ['울산', '경주', '양산', '밀양', '울주', '언양', '포항', '김해'];
const REGION_OK = new RegExp('(' + REGIONS.join('|') + ')');

const PER_DAY = 2;            // 하루에 몇 편 발행하나. 같은 date 를 이 수만큼 배정한다
// 2026-11-26 2주치를 미리 들고 있게 올린다. 전에 큐가 마르면서 발행이 끊긴 적이 있다.
const THRESHOLD = 20;         // 예약 잔량이 이 미만이면 채운다(= 10일치)
const TARGET = 28;            // 채울 때는 여기까지(= 14일치)
const MAX_ADD = 6;            // 한 번에 쓰는 최대 편수(세션 한도·대량생성 신호 회피)
const RETRY = 2;              // 규격 불통과 시 재작성 횟수
const BATCH_TIMEOUT = 30 * 60 * 1000;

// 변호사 광고 규정상 결과를 약속하거나 최상급을 쓰면 안 된다.
// 기존 성공사례 글은 "받은 사례" 로 과거 사실을 적을 뿐 보장하지 않는다.
// '대한변협'·'대한변호사협회' 는 쓰지 않는다 (2026-10-11 의뢰인 확인).
// 강성수 변호사는 형사법 전문이라 '울산형사전문변호사' 표기 자체는 쓰고,
// 협회 이름만 빼기로 했다. 지금까지 본문에 쓰인 적은 없고 앞으로도 안 들어가게 막는다.
const BANNED = ['100%', '무조건 승소', '반드시 승소', '승소 보장', '무죄 보장', '선처 보장',
  '집행유예 보장', '최고의 변호사', '업계 1위', '국내 최고', '전국 1위', '반드시 무혐의',
  '대한변협', '대한변호사협회'];

const BLOCKS = ['summary', 'highlight', 'table', 'cta', 'consult', 'crisis', 'quote', 'strategy', 'verdict'];

const CLAUDE = [
  'C:\\Users\\c\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Anthropic.ClaudeCode_Microsoft.Winget.Source_8wekyb3d8bbwe\\claude.exe',
  'claude',
].find((p) => p === 'claude' || fs.existsSync(p));

const stamp = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19);
const TODAY = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

function log(msg) {
  const line = `[${stamp()}] ${msg}`;
  console.log(line);
  try { fs.appendFileSync(LOG, line + '\n'); } catch { }
}
const unlock = () => { try { fs.rmSync(LOCK); } catch { } };
function fail(msg, detail = '') {
  log('!! ' + msg);
  if (detail) log(String(detail).slice(0, 600));
  try {
    fs.writeFileSync(DESK, `${stamp()}\n울산변호사 칼럼 보충에 실패했습니다.\n\n${msg}\n\n${String(detail).slice(0, 1200)}\n`);
  } catch { }
  unlock();
  process.exit(1);
}
const sleep = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { } };
const len = (s) => [...String(s || '')].length;
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

const git = (a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/* ---------- 기존 글 읽기 ---------- */
function mdFiles() {
  return fs.readdirSync(COLUMNS).filter((f) => f.endsWith('.md') && !f.startsWith('_'));
}
function frontMatter(file) {
  const raw = fs.readFileSync(path.join(COLUMNS, file), 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return null;
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (v.startsWith('[')) { try { v = JSON.parse(v); } catch { } }
    else v = v.replace(/^"(.*)"$/, '$1');
    data[kv[1]] = v;
  }
  return { data, body: m[2] };
}
function existing() {
  return mdFiles().map((f) => {
    const fm = frontMatter(f);
    return fm ? { file: f, ...fm.data, body: fm.body } : null;
  }).filter(Boolean);
}

/**
 * build-content.js 의 extractFaqPairs 와 같은 규칙으로 FAQ 항목 수를 센다.
 * 헤더가 정확히 "질문 | 답변" 인 :::table 만 FAQPage 구조화 데이터가 된다.
 */
function faqItemCount(body) {
  let max = 0;
  for (const m of String(body).matchAll(/:::table\r?\n([\s\S]*?)\r?\n:::/g)) {
    const rows = m[1].split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const head = (rows[0] || '').split('|').map((c) => c.trim());
    if (head.length !== 2 || !/질문/.test(head[0]) || !/답/.test(head[1])) continue;
    max = Math.max(max, rows.slice(1).filter((r) => r.split('|').length >= 2).length);
  }
  return max;
}

/* ---------- 규격 검사 ---------- */
function validate(topic, date, seenTitles, seenSlugs) {
  const file = `${topic.slug}.md`;
  const full = path.join(COLUMNS, file);
  if (!fs.existsSync(full)) return [`${file} 이 없습니다`];

  const fm = frontMatter(file);
  if (!fm) return [`${file}: frontmatter 를 읽을 수 없습니다`];
  const d = fm.data;
  const b = fm.body;
  const e = [];

  for (const k of ['title', 'description', 'category', 'date', 'slug', 'keywords', 'summary']) {
    if (d[k] === undefined || d[k] === '') e.push(`${k} 없음`);
  }
  if (e.length) return e.map((x) => `${file}: ${x}`);

  if (d.slug !== topic.slug) e.push(`slug 이 "${d.slug}" (배정 ${topic.slug})`);
  if (d.category !== topic.category) e.push(`category 가 "${d.category}" (배정 ${topic.category})`);
  if (String(d.date).slice(0, 10) !== date) e.push(`date 가 "${d.date}" (배정 ${date})`);
  if (seenSlugs.has(d.slug)) e.push(`slug 중복: ${d.slug}`);
  if (seenTitles.has(d.title)) e.push(`제목 중복: ${d.title}`);

  // check-seo.js 가 title 62자 초과를 경고한다. 사이트 접미사가 붙으므로 여유를 둔다.
  if (len(d.title) < 18 || len(d.title) > 42) e.push(`title 길이 ${len(d.title)}자 (18~42)`);
  if (!String(d.title).startsWith(topic.prefix)) e.push(`title 이 "${topic.prefix}" 로 시작하지 않습니다`);
  if (len(d.description) < 80 || len(d.description) > 160) e.push(`description 길이 ${len(d.description)}자 (80~160)`);
  if (len(d.summary) < 30 || len(d.summary) > 120) e.push(`summary 길이 ${len(d.summary)}자 (30~120)`);
  if (!Array.isArray(d.keywords) || d.keywords.length < 4) e.push('keywords 4개 미만');
  // 2026-11-02 주변지역을 넣으면서 '울산' 고정 검사를 풀었다.
  // 그대로 두면 경주·양산 글이 전부 "울산 지역 키워드가 없습니다" 로 반려된다.
  // 사건은 시 경계를 안 따르고, 실측해 보니 경주변호사 4,510 이 울산변호사 4,940 과 맞먹는다.
  // 다만 아무 지역이나 되면 안 되므로 상담 권역만 허용한다.
  else if (!d.keywords.some((k) => REGION_OK.test(String(k)))) {
    e.push(`keywords 에 상담 권역 지역명이 없습니다 (${REGIONS.join('·')} 중 하나)`);
  }

  if (len(b) < 3000) e.push(`본문이 짧습니다 (${len(b)}자, 최소 3000)`);
  if (len(b) > 9000) e.push(`본문이 너무 깁니다 (${len(b)}자)`);
  const h2 = (b.match(/^## /gm) || []).length;
  if (h2 < 6) e.push(`## 소제목이 ${h2}개 (최소 6개)`);
  if (/^# /m.test(b)) e.push('본문에 H1(#) 이 있습니다 — 제목은 frontmatter 가 맡습니다');
  if (/<[a-z]+[ >]/i.test(b)) e.push('본문에 HTML 태그가 있습니다 (마크다운·::: 블록만 씁니다)');

  // ::: 블록 검사. 닫히지 않으면 check-seo.js 가 "변환되지 않은 블록" 으로 빌드를 깬다.
  const opens = [...b.matchAll(/^:::([a-z]+)\s*$/gm)].map((m) => m[1]);
  const closes = (b.match(/^:::\s*$/gm) || []).length;
  if (opens.length !== closes) e.push(`::: 블록이 ${opens.length}개 열리고 ${closes}개 닫혔습니다`);
  for (const name of opens) if (!BLOCKS.includes(name)) e.push(`지원하지 않는 블록: :::${name}`);
  if (!opens.includes('summary')) e.push(':::summary 블록이 없습니다');
  if (!opens.includes('cta')) e.push(':::cta 블록이 없습니다');

  // FAQPage 구조화 데이터는 헤더가 정확히 "질문 | 답변" 인 표에서만 나온다.
  // 표를 아무 형식으로나 쓰면 검사는 통과하면서 리치 결과만 조용히 빠진다.
  const faq = faqItemCount(b);
  if (faq < 4) e.push(`"질문 | 답변" 헤더의 :::table 이 없거나 항목이 ${faq}개입니다 (최소 4개 — FAQ 구조화 데이터의 근거)`);

  // 변호사 사진이 빠지면 글 아래 상담 안내가 통째로 안 그려진다.
  // 2026-10-08 보충분 6편 중 1편에 consultImage 가 없었는데 검사를 그냥 통과했다.
  if (!d.consultImage) e.push('consultImage 가 없습니다 (변호사 사진이 빠지면 상담 안내가 안 나옵니다)');
  else if (!fs.existsSync(path.join(ROOT, d.consultImage))) e.push(`consultImage 파일이 없습니다: ${d.consultImage}`);
  if (!d.consultImageAlt) e.push('consultImageAlt 가 없습니다');

  for (const w of BANNED) if (b.includes(w) || String(d.title).includes(w) || String(d.description).includes(w)) e.push(`금지 표현: ${w}`);

  return e.map((x) => `${file}: ${x}`);
}

/* ---------- 프롬프트 ---------- */
function buildPrompt(topic, date, samples, titles, note) {
  return `너는 울산에서 직접 상담하는 강성수 변호사의 법률 칼럼을 쓴다. 이번에 쓸 글은 1편이다.

## 먼저 읽을 것 (문체·구성·분량의 기준이다)
${samples.map((s) => `- content/columns/${s}`).join('\n')}

위 글들을 반드시 먼저 읽고, 같은 톤과 구조로 쓴다. 특히 :::summary 로 시작해
:::cta 로 끝나는 구성, 소제목 붙이는 방식, 문단 길이를 그대로 따른다.

## 이번 글
- 파일: content/columns/${topic.slug}.md
- category: "${topic.category}"
- slug: "${topic.slug}"
- date: "${date}"
- 제목 앞머리: "${topic.prefix}" 로 시작한다
- 주요 키워드: ${topic.keyword}
- 다룰 내용: ${topic.angle}

## frontmatter (--- 사이에 이 형식 그대로)
title: "${topic.prefix} ..."        # 전체 18~42자
description: "..."                   # 80~160자. 이 글에서 실제로 다루는 것. 제목 반복 금지
category: "${topic.category}"
date: "${date}"
slug: "${topic.slug}"
consultImage: "assets/images/lawyer-portrait-gray.webp"      # 이 두 줄을 반드시 넣는다.
consultImageAlt: "강성수 변호사 프로필 사진"                      # 빠지면 글 아래 상담 안내가 안 그려진다
keywords: ["울산○○변호사", "...", "...", "..."]   # 4~6개. 상담 권역 지역명이 든 말을 반드시 1개 이상
# (울산·경주·양산·밀양·울주·언양 중 하나). 제목 접두사가 '산재신청' 처럼 지역 없는 절차어여도
# keywords 에 지역어가 있으면 통과한다 — 절차로 찾는 사람과 지역으로 찾는 사람을 같이 받는다.
summary: "..."                       # 30~120자. 목록 카드에 보일 한 줄

## 본문 규칙
- 마크다운과 ::: 블록만 쓴다. HTML 태그 금지. H1(#) 금지 — \`## 소제목\` 부터 쓴다.
- 3,200~4,500자. \`## 소제목\` 6~8개.
- **강조 표기 — 눈이 쉴 곳을 만든다. 다만 많이 쓰면 아무것도 강조되지 않는다.**
  \`**굵게**\`      결론·판단 기준. 문단마다 한 번 정도
  \`==밑줄==\`      글 전체에서 **한두 번만**. 가장 중요한 한 줄에
  \`::형광펜::\`    놓치면 안 되는 기한·숫자(예: ::3개월::, ::14일 이내::). 3~5곳
  \`;;강조색;;\`    불리하게 작용하는 사정이나 주의할 말. 2~3곳
  네 가지를 한 문장에 겹쳐 쓰지 마라. 소제목에는 쓰지 않는다.
- 쓸 수 있는 블록은 이것뿐이다: ${BLOCKS.map((b) => ':::' + b).join(', ')}
  여는 줄은 \`:::이름\`, 닫는 줄은 \`:::\` 이다. 반드시 짝을 맞춘다.
- **:::summary 로 시작하고 :::cta 로 끝낸다.**
- **아래 형태의 :::table 을 반드시 하나 넣는다.** 첫 줄 헤더가 정확히 \`질문 | 답변\` 이어야 한다.
  이 표만 FAQ 구조화 데이터(FAQPage)로 변환되며, 헤더가 다르면 검색 리치 결과가 통째로 빠진다.
\`\`\`
:::table
질문 | 답변
실제로 많이 묻는 질문? | 두세 문장으로 답한다.
… (질문 4~5개)
:::
\`\`\`
  비교표·절차표가 더 필요하면 :::table 을 추가로 써도 된다.
- 첫 문단에서 결론부터 말한다. 정의 → 실제 절차 → 갈리는 지점 → 준비할 것 순으로 이어 간다.
- 문체는 기존 칼럼과 같게. 독자에게 설명하는 존댓말이다.

## 절대 하지 말 것
- 결과를 약속하거나 단정하는 표현. "무죄를 받습니다", "승소 보장", "100%", "최고의", "1위" 금지.
  → "다투어 볼 수 있습니다", "이런 사정이 유리하게 고려됩니다" 처럼 쓴다.
- 법령 조문 번호와 판례 사건번호를 지어내지 않는다. 확실하지 않으면 번호 없이 내용만 설명한다.
- 없는 성공사례를 지어내지 않는다. 이 글은 사례가 아니라 정보성 칼럼이다.
- 상담 전화번호·주소를 본문에 새로 적지 않는다. :::cta 는 기존 글과 같은 형태로만 쓴다.
- **"대한변협", "대한변호사협회" 라는 말을 쓰지 않는다.** 협회 이름을 근거로 끌어오지 마라.
  "울산형사전문변호사" 같은 키워드 자체는 제목·본문에 그대로 쓴다. 협회 이름만 빼는 것이다.

## 관할 일반론은 짧게 쓰고 그 지역 이야기에 분량을 쓴다

2026-11-29 포항 글과 김해 글을 대조해 보니 79문장 중 21문장이 똑같았다.
"민사는 피고 주소지", "형사는 범죄지" 같은 ;;일반 규칙;;을 두 글이 똑같이
길게 풀어 쓴 탓이다. 사실이 같으니 문장도 같아진 것인데,
**두 글이 비슷한 검색어를 노리면 서로를 잡아먹는다.**

- 일반 규칙은 **두세 문장 안에서** 끝낸다. 길게 풀지 마라.
- 분량은 ;;그 지역에만 해당하는 것;;에 쓴다 —
  어느 법원·어느 경찰서로 가는지, 거기까지 가는 길, 그 지역에 많은 사건,
  그 지역 사람이 실제로 묻는 것.
- 같은 설명을 또 쓰게 되면 **문장을 바꾸는 게 아니라 그 대목을 덜어낸다.**

## 기존 칼럼 제목 (주제·표현이 겹치면 안 된다)
${titles.map((t) => `- ${t}`).join('\n')}
${note ? `\n## 직전 시도에서 걸린 문제 — 반드시 고쳐라\n${note}\n` : ''}
${topic.slug}.md 파일 하나만 쓰고, 파일명만 출력하고 끝내라. git 등 다른 명령은 실행하지 마라.`;
}

function runClaude(text) {
  for (let t = 1; t <= 3; t += 1) {
    const res = spawnSync(CLAUDE, [
      '-p', text, '--permission-mode', 'acceptEdits', '--allowedTools', 'Read,Write,Glob,Grep',
    ], { cwd: ROOT, encoding: 'utf8', timeout: BATCH_TIMEOUT, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
    if (!res.error && res.status === 0) return res;
    const why = String(res.stderr || res.stdout || res.error?.message || '').trim().slice(-400);
    log(`  !! claude 호출 실패 (${res.status ?? 'error'}) ${t}/3 — ${why || '출력 없음'}`);
    if (t < 3) { log('  60초 쉬었다가 다시 부릅니다'); sleep(60000); }
  }
  return null;
}

/* ---------- 빌드 검증 ---------- */
/**
 * 예약분까지 전부 빌드해 SEO 검사를 통과하는지 보고, 생성된 산출물만 되돌린다.
 *
 * 되돌리는 방법이 중요하다. 예전에는 `git checkout -- .` 와 `git clean -fd` 를 그냥 불렀는데,
 * clean 은 "빌드가 만든 파일" 과 "사람이 방금 만든 파일" 을 구분하지 못한다.
 * 그래서 아직 커밋하지 않은 스크립트·배정표·워크플로 수정이 통째로 날아갔다(2026-09-12).
 *
 * 지금은 빌드 직전에 작업 트리 전체를 인덱스에 담아 둔다. 그러면
 *   checkout -- .  → 인덱스(=빌드 직전) 상태로 복원
 *   clean -fdq     → 빌드가 새로 만든 것만 제거(그 시점에 untracked 인 것은 빌드 산출물뿐)
 * 가 되어 사람이 만든 변경은 손대지 않는다. 마지막에 reset 으로 스테이징만 푼다.
 */
function buildVerify() {
  try { git(['add', '-A']); }
  catch (e) { return `git add 실패: ${String(e.stdout || e.message).slice(0, 200)}`; }

  let err = '';
  try {
    execFileSync(process.execPath, [path.join(HERE, 'build-content.js')], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PUBLISH_ALL: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
    execFileSync(process.execPath, [path.join(HERE, 'normalize-html.js')], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    execFileSync(process.execPath, [path.join(HERE, 'check-seo.js')], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    err = String(e.stdout || '') + String(e.stderr || e.message || '');
  }

  try { git(['checkout', '--', '.']); } catch { }
  try { git(['clean', '-fdq']); } catch { }
  try { git(['reset', '--quiet']); } catch { }

  return err ? err.slice(-1200) : '';
}

/* ---------- 본체 ---------- */
const argv = process.argv.slice(2);
const CHECK = argv.includes('--check');
const GIT = argv.includes('--git');
const fi = argv.indexOf('--force');
const FORCE = fi >= 0 ? Math.max(1, Math.min(MAX_ADD, Number(argv[fi + 1]) || 1)) : 0;

// 개수를 세기 전에 원격을 먼저 반영한다.
// 발행 워크플로가 원격에서 커밋을 쌓으므로, 당겨오지 않으면 잔량도 마지막 예약일도 틀린다.
if (GIT) {
  try { git(['fetch', 'origin', 'main']); git(['merge', '--ff-only', 'origin/main']); log('원격 반영'); }
  catch (e) { fail('원격과 갈라짐 — 로컬 변경을 정리해야 합니다', String(e.stdout || e.message)); }
}

const all = existing();
const pending = all.filter((c) => String(c.date || '').slice(0, 10) > TODAY)
  .sort((a, b) => String(a.date).localeCompare(String(b.date)));
const lastAt = all.map((c) => String(c.date || '').slice(0, 10)).sort().at(-1) || TODAY;

log(`─── 큐 점검 (KST ${TODAY}) ─── 전체 ${all.length}편 · 예약 ${pending.length}편 · 마지막 예약일 ${lastAt}`);
if (CHECK) {
  pending.forEach((c) => console.log(`  ${String(c.date).slice(0, 10)}  ${c.slug}  ${c.title}`));
  process.exit(0);
}

const bank = JSON.parse(fs.readFileSync(BANK, 'utf8')).topics;
const usedSlugs = new Set(all.map((c) => c.slug));
const free = bank.filter((t) => !usedSlugs.has(t.slug));

const BANK_LEFT = free.length;
// 2026-12-25 배정표 잔여를 남긴다 — 중앙 감시(publish-watch)가 이 숫자를 읽어
// 20개 밑이면 알린다. 바닥난 뒤에 알면 이미 발행이 끊긴 뒤다.
try {
  fs.writeFileSync(path.join(ROOT, '.bank-left'),
    JSON.stringify({ left: BANK_LEFT, at: new Date().toISOString() }) + '\n');
} catch { }

const need = FORCE || (pending.length < THRESHOLD ? Math.min(MAX_ADD, TARGET - pending.length) : 0);
if (need <= 0) { log(`예약 ${pending.length}편 — 보충 불필요(기준 ${THRESHOLD})`); process.exit(0); }

if (!free.length) {
  fail('주제 배정표가 비었습니다', `content/topic-bank.json 에 새 주제를 추가해야 ${lastAt} 이후로 발행이 이어집니다.`);
}
if (free.length < need) log(`!! 배정표에 남은 주제가 ${free.length}개뿐입니다 — 곧 채워 넣어야 합니다`);

if (fs.existsSync(LOCK)) {
  if (Date.now() - fs.statSync(LOCK).mtimeMs < BATCH_TIMEOUT * 2) { log('이미 실행 중 — 종료'); process.exit(0); }
  unlock();
}
fs.writeFileSync(LOCK, stamp());

const targets = free.slice(0, Math.min(need, free.length));

// 하루 PER_DAY 편씩 배정한다. 워크플로는 date 가 도래한 글을 전부 내보내므로
// 같은 date 를 가진 글이 그날 함께 발행된다.
// 마지막 예약일부터 이어 붙이면 안 된다 — 그 날이 아직 PER_DAY 를 못 채웠을 수 있다.
// 그래서 날짜별 예약 편수를 세어, 덜 찬 날부터 메우고 다음 날로 넘어간다.
const perDate = new Map();
all.forEach((c) => {
  const d = String(c.date || '').slice(0, 10);
  if (d > TODAY) perDate.set(d, (perDate.get(d) || 0) + 1);
});

// 주말은 건너뛴다. 평일에만 하루 PER_DAY 편.
const isWeekend = (iso) => [0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());

const plan = [];
let day = addDays(TODAY, 1);
for (const topic of targets) {
  while (isWeekend(day) || (perDate.get(day) || 0) >= PER_DAY) day = addDays(day, 1);
  perDate.set(day, (perDate.get(day) || 0) + 1);
  plan.push({ topic, date: day });
}
log(`${plan.length}건 보충 시작 → ${plan[0].date} ~ ${plan[plan.length - 1].date}`);

const seenTitles = new Set(all.map((c) => c.title));
const seenSlugs = new Set(usedSlugs);
const written = [];

for (const { topic, date } of plan) {
  // 문체 기준으로 보여 줄 기존 글 — 같은 분야 2편 + 다른 분야 1편
  const sameCat = all.filter((c) => c.category === topic.category && len(c.body) > 3000).slice(0, 2).map((c) => c.file);
  const other = all.filter((c) => c.category !== topic.category && len(c.body) > 3500)[0];
  const samples = [...sameCat, other?.file].filter(Boolean).slice(0, 3);

  let note = '';
  let ok = false;
  for (let attempt = 0; attempt <= RETRY; attempt += 1) {
    if (attempt) log(`  재작성 ${attempt}회차 — ${topic.slug}`);
    try { fs.rmSync(path.join(COLUMNS, `${topic.slug}.md`)); } catch { }

    if (!runClaude(buildPrompt(topic, date, samples, [...seenTitles], note))) {
      fail('claude 를 세 번 불렀지만 모두 실패했습니다 (사용량 한도로 보입니다)',
        `여기까지 ${written.length}건은 남아 있습니다. 다시 실행하면 이어서 씁니다.`);
    }
    const errs = validate(topic, date, seenTitles, seenSlugs);
    if (!errs.length) { ok = true; break; }
    note = errs.map((x) => `- ${x}`).join('\n');
    log(`  !! 규격 불통과 ${topic.slug}: ${errs.slice(0, 3).join(' / ')}`);
  }
  if (!ok) {
    try { fs.rmSync(path.join(COLUMNS, `${topic.slug}.md`)); } catch { }
    log(`  건너뜀 — ${topic.slug} 를 ${RETRY + 1}회 시도했지만 규격을 통과하지 못했습니다`);
    continue;
  }

  const fm = frontMatter(`${topic.slug}.md`);
  seenTitles.add(fm.data.title);
  seenSlugs.add(fm.data.slug);
  written.push(`${topic.slug}.md`);
  try { fs.writeFileSync(LOCK, stamp()); } catch { }
  log(`  통과 ${date}  ${topic.slug} — ${fm.data.title} (FAQ ${faqItemCount(fm.body)}항목)`);
}

if (!written.length) fail('한 편도 규격을 통과하지 못했습니다');

log('빌드 검증 중 (예약분까지 전부 렌더 + SEO 검사)…');
const buildErr = buildVerify();
if (buildErr) {
  written.forEach((f) => { try { fs.rmSync(path.join(COLUMNS, f)); } catch { } });
  fail('새 초안이 빌드를 깨뜨려 전부 되돌렸습니다', buildErr);
}
log('빌드 검증 통과');

if (GIT) {
  try {
    git(['add', '--', 'content/columns']);
    git(['-c', 'core.autocrlf=false', 'commit', '-q', '-m', `칼럼 예약 보충: ${written.length}편 (${plan[0].date} ~)`]);
    git(['push', '-q', 'origin', 'main']);
    log('GitHub 푸시 완료 — publish-columns 가 매일 09:00 KST 에 한 편씩 발행');
  } catch (e) {
    fail('커밋·푸시 실패', String(e.stdout || e.stderr || e.message));
  }
}

log(`─── 보충 완료 · ${written.length}편 (배정표 잔여 ${free.length - written.length}개) ───`);
try { if (fs.existsSync(DESK)) fs.rmSync(DESK); } catch { }
unlock();
