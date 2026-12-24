const STYLE = `
.rs-bar{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:6px;font-size:12px;color:var(--lumiverse-text-dim)}
.rs-bar[hidden]{display:none}
.rs-bar p,.rs-form p{margin:0;overflow-wrap:anywhere}
.rs-bar [role=alert]{color:var(--lumiverse-danger)}
.rs-bar button,.rs-form button,.rs-form select,.rs-form textarea{font:inherit;color:var(--lumiverse-text);background:var(--lumiverse-bg-elevated);border:1px solid var(--lumiverse-border);border-radius:8px}
.rs-bar button,.rs-form button{flex:none;height:30px;padding:0 10px;cursor:pointer}
.rs-bar button:hover,.rs-form button:hover{border-color:var(--lumiverse-primary)}
.rs-form{display:flex;flex-direction:column;gap:14px;padding:14px;font-size:13px}
.rs-form label{display:flex;flex-direction:column;gap:5px}
.rs-form .rs-check{flex-direction:row;align-items:center;gap:8px}
.rs-form select{width:100%;height:36px;padding:0 10px}
.rs-form textarea{width:100%;min-height:260px;padding:10px;line-height:1.55;resize:vertical}
.rs-form p{color:var(--lumiverse-text-dim)}`;
const ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 14.5h6"/></svg>';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function setup(ctx) {
  let config = null;
  let connections = [];
  let defaultPrompt = '';
  const bars = new Map(); // 장식 root -> messageId
  const states = new Map(); // chatId -> 백엔드가 알려 준 상태
  const offStyle = ctx.dom.addStyle(STYLE);
  const tab = ctx.ui.registerDrawerTab({ id: 'status', title: '상태창', shortName: '상태창', keywords: ['status', '상태'], iconSvg: ICON });

  // 입력이 멈추면 저장하고, 생성 직전에는 바로 저장한다
  let timer = 0;
  function flush() {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    ctx.sendToBackend({ type: 'save', config });
  }
  function save() {
    clearTimeout(timer);
    timer = setTimeout(flush, 500);
  }

  // ── 마지막 답변의 본문 바로 아래 ──
  function renderBar(root, messageId) {
    const state = [...states.values()].find((s) => s.messageId === messageId) ?? { status: 'hidden' };
    root.className = 'rs-bar';
    root.hidden = state.status === 'hidden';
    if (root.hidden) return root.replaceChildren();
    const nodes = [];
    if (state.status === 'loading') nodes.push(el('p', { role: 'status', textContent: '상태창을 만드는 중…' }));
    if (state.status === 'error') nodes.push(el('p', { role: 'alert', textContent: state.error }));
    nodes.push(el('button', {
      type: 'button',
      textContent: state.status === 'idle' ? '상태창 만들기' : '상태창 다시 만들기',
      onclick: () => { flush(); ctx.sendToBackend({ type: 'generate', chatId: state.chatId }); },
    }));
    root.replaceChildren(...nodes);
  }

  // ── 서랍 탭 ──
  function renderForm() {
    if (!config) return tab.root.replaceChildren(el('div', { className: 'rs-form' }, el('p', { textContent: '불러오는 중…' })));
    const model = el('select', {}, new Option('모델을 골라 주세요', ''), ...connections.map((c) => new Option(`${c.name} (${c.model})`, c.id)));
    model.value = connections.some((c) => c.id === config.connectionId) ? config.connectionId : '';
    model.onchange = () => { config.connectionId = model.value; save(); };
    const auto = el('input', { type: 'checkbox', checked: config.auto });
    auto.onchange = () => { config.auto = auto.checked; save(); };
    const prompt = el('textarea', { value: config.prompt, maxLength: 20000 });
    prompt.oninput = () => { config.prompt = prompt.value; save(); };
    const reset = el('button', { type: 'button', textContent: '기본 지침으로 되돌리기' });
    reset.onclick = async () => {
      const { confirmed } = await ctx.ui.showConfirm({ title: '기본 지침으로 되돌리기', message: '고친 지침이 사라집니다. 되돌릴까요?', variant: 'danger', confirmLabel: '되돌리기', cancelLabel: '취소' });
      if (!confirmed) return;
      config.prompt = defaultPrompt;
      save();
      renderForm();
    };
    tab.root.replaceChildren(el('div', { className: 'rs-form' },
      el('label', {}, '상태창용 모델 (연결)', model),
      el('label', { className: 'rs-check' }, auto, '답변이 끝나면 자동으로 만들기'),
      el('label', {}, '칸마다 쓰는 법', prompt),
      reset,
      el('p', { textContent: '바꾸면 바로 저장됩니다. {{user}}, {{char}} 같은 매크로를 쓸 수 있습니다. 칸의 종류는 고정이고, 칸에 들어갈 내용만 바꿀 수 있습니다.' }),
    ));
  }

  const offMessage = ctx.onBackendMessage((msg) => {
    if (msg?.type === 'state') {
      states.set(msg.chatId, msg);
      bars.forEach((messageId, root) => renderBar(root, messageId));
    }
    if (msg?.type === 'config' && !timer) { // 아직 저장하지 않은 입력을 덮어쓰지 않는다
      const same = JSON.stringify([config, connections]) === JSON.stringify([msg.config, msg.connections]);
      ({ config, connections, defaultPrompt } = msg);
      if (!same) renderForm();
    }
  });
  const offActivate = tab.onActivate(() => ctx.sendToBackend({ type: 'config' }));

  let asking = 0; // 메시지가 한꺼번에 그려져도 상태는 한 번만 묻는다
  const offDecorator = ctx.ui.registerDomDecorator({
    mount: 'message_body_after',
    render(root, { scope }) {
      const messageId = /^message:([^:]+):/.exec(scope)?.[1];
      if (!messageId) return;
      bars.set(root, messageId);
      renderBar(root, messageId);
      clearTimeout(asking);
      asking = setTimeout(() => {
        const { chatId } = ctx.getActiveChat();
        if (chatId) ctx.sendToBackend({ type: 'state', chatId });
      }, 100);
      return () => { bars.delete(root); root.replaceChildren(); };
    },
  });

  renderForm();
  ctx.sendToBackend({ type: 'config' });
  return () => { flush(); clearTimeout(asking); offDecorator(); offMessage(); offActivate?.(); offStyle(); tab.destroy(); };
}
