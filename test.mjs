// 실행: node test.mjs — 가짜 루미버스로 백엔드 흐름을 확인한다.
import assert from 'node:assert/strict';
const on = {}, files = {}, sent = [], calls = [];
const BOX = (when) => `<StatusBox when="${when}" loc="식당" sky="☀️" username="나" char="가온: 남색 상의" user="흰 셔츠" />`;
let front, granted, hook, during = () => {}, reply = `설명\n${BOX('B')}`;
let messages = [
  { id: 'm0', swipe_id: 0, role: 'assistant', name: 'A', content: `처음\n\n${BOX('A')}` },
  { id: 'm1', swipe_id: 0, role: 'user', name: 'U', content: '응' },
  { id: 'm2', swipe_id: 0, role: 'assistant', name: 'A', content: '안녕' },
];
globalThis.spindle = {
  on: (e, h) => { on[e] = h; return () => { delete on[e]; }; }, registerInterceptor: (h) => { hook = h; return () => {}; }, permissions: { onChanged: (h) => { granted = h; } }, onFrontendMessage: (h) => { front = h; }, sendToFrontend: (m) => sent.push(m), log: { info: () => {}, warn: (m) => { throw new Error(m); } },
  userStorage: { getJson: async (p, o) => structuredClone(files[p] ?? o.fallback), setJson: async (p, v) => { files[p] = structuredClone(v); } },
  chat: { getMessages: async (_, o) => structuredClone(messages.slice(-o.tail)), updateMessage: async (_, id, patch) => { Object.assign(messages.find((m) => m.id === id), patch); } },
  chats: { get: async (id, u) => (u === 'u' ? { id } : null) },
  connections: { get: async (id) => (id === 'c' ? { id, provider: 'openrouter', model: 'deepseek/x' } : null), list: async () => [{ id: 'c', name: 'n', model: 'm', secret: 'x' }] }, macros: { resolve: async (t) => ({ text: t }) },
  generate: { quiet: async (r) => { calls.push(r); await new Promise((d) => setTimeout(d, 5)); during(); return { content: reply }; } },
};
const settle = () => new Promise((r) => setTimeout(r, 40));
const ended = async () => { on.GENERATION_ENDED({ chatId: 'x', messageId: 'm2' }, 'u'); await settle(); };
await import('./dist/backend.js');
granted(); assert.equal(Object.keys(on).length, 6, '권한이 바뀌면 다시 구독한다');

await ended();
assert.equal(calls.length, 0, '모델을 고르기 전에는 호출하지 않는다');
assert.equal(sent.at(-1).status, 'idle'); assert.equal(sent.at(-1).messageId, 'm2');
front({ type: 'config' }, 'u'); await settle();
assert.deepEqual(sent.at(-1).connections, [{ id: 'c', name: 'n', model: 'm' }]);
front({ type: 'save', config: { ...sent.at(-1).config, connectionId: 'c' } }, 'u'); await settle();
await ended();
assert.equal(messages[2].content, `안녕\n\n${BOX('B')}`, '답변 끝에 한 줄만 붙인다'); assert.equal(sent.at(-1).status, 'ready');
assert.match(calls[0].messages[1].content, /when="A"/, '직전 상태창을 이어받는다');

reply = BOX('C'); during = () => { messages[2].content = `고친 글\n\n${BOX('B')}`; };
front({ type: 'generate', chatId: 'x' }, 'u'); await settle();
assert.equal(messages[2].content, `고친 글\n\n${BOX('C')}`, '그사이 고친 본문을 지키고 상태창만 바꾼다');
assert.doesNotMatch(calls[1].messages[1].content, /when="B"/, '다시 만들 때 이번 상태창은 보여 주지 않는다');
during = () => { messages[2].swipe_id = 1; messages[2].content = '다른 답변'; }; await ended();
assert.equal(messages[2].content, '다른 답변', '다른 스와이프에는 쓰지 않는다');
during = () => on.GENERATION_STARTED({ chatId: 'x' }, 'u'); await ended();
assert.equal(messages[2].content, '다른 답변', '새 답변이 시작되면 그만둔다'); assert.equal(sent.at(-1).status, 'hidden');
during = () => {};
reply = '<StatusBox when="1" loc="2" />'; await ended();
assert.equal(sent.at(-1).status, 'error'); assert.equal(messages[2].content, '다른 답변', '형식이 틀리면 본문을 건드리지 않는다');
reply = '<StatusBox when="1" loc="a\n b" char="가: 나" user="다" evil="x" />'; await ended();
assert.ok(messages[2].content.endsWith('<StatusBox when="1" loc="a b" char="가: 나" user="다" />'), '정해진 칸만 한 줄로 쓴다');

const count = calls.length; messages[2].content = ''; await ended();
assert.equal(calls.length, count, '빈 답변에는 만들지 않는다'); assert.equal(messages[2].content, ''); assert.equal(sent.at(-1).status, 'error');

const history = (role, content) => ({ role, content, __isChatHistory: true });
const prompt = [{ role: 'system', content: `형식 예시 ${BOX('예시')}` }, history('assistant', `하나\n\n${BOX('A')}`), history('user', '응'), history('assistant', [{ type: 'text', text: `둘\n\n${BOX('B')}` }]), history('user', '그래')];
const { messages: out, breakdown } = await hook(prompt, { generationType: 'normal' });
assert.deepEqual(out.map((m) => m.role), ['system', 'assistant', 'user', 'assistant', 'system', 'user']);
assert.equal(out[0], prompt[0], '채팅이 아닌 지침은 건드리지 않는다'); assert.equal(out[1].content, '하나'); assert.equal(out[3].content[0].text, '둘');
assert.match(out[4].content, /when="B"/); assert.doesNotMatch(out[4].content, /when="A"/); assert.equal(breakdown[0].messageIndex, 4);
assert.equal(await hook(prompt, { generationType: 'quiet' }), prompt); assert.equal(calls[0].reasoning.effort, 'none', '딥시크는 추론을 끈다');
const old = await hook([history('assistant', '<status>\n장소: 식당\n</status>\n\n셋')], { generationType: 'normal' });
assert.equal(old[0].content.trim(), '셋', '예전 형식 상태창도 채팅 모델에 보내지 않는다');
const before = sent.length; front({ type: 'state', chatId: 'x' }, 'other'); await settle();
assert.equal(sent.length, before, '다른 사용자의 채팅은 읽지 않는다');
console.log('ok');
