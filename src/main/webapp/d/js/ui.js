const apiRoot = new URL('../../api/', import.meta.url);
export const content = document.querySelector('#content');
const message = document.querySelector('#message');
export let session;

export function h(tag, props = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
        else if (key in element) element[key] = value;
        else element.setAttribute(key, value);
    }
    element.append(...children.flat().filter(value => value != null));
    return element;
}

export async function api(path, method = 'GET', body) {
    window.apiLoading?.(1);
    try {
        return await call(path, method, body);
    } finally {
        window.apiLoading?.(-1);
    }
}

async function call(path, method, body) {
    const headers = {Accept: 'application/json'};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') headers['X-CSRF-Token'] = session?.csrf ?? '';
    const response = await fetch(new URL(path, apiRoot), {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (response.status === 401) location.assign(new URL('../login.html', apiRoot));
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.message ?? `요청 실패 (HTTP ${response.status})`);
    return result;
}

export async function fetchAll(path) {
    const items = [];
    const delimiter = path.includes('?') ? '&' : '?';
    let data;
    do {
        data = await api(path + delimiter + 'size=100&page=' + ((data?.page ?? 0) + 1));
        items.push(...data.items);
    } while (data.page * data.size < data.total);
    return items;
}

export function notify(text, error = false) {
    message.textContent = error && window.friendlyError ? window.friendlyError(text) : text;
    message.classList.toggle('error', error);
}

export async function run(task) {
    notify('');
    try { await task(); } catch (err) { notify(err.message, true); }
}

/** data-view → 공통 메뉴(layout.js) 키 */
const MENU_KEYS = {home: 'home', notices: 'notice', evaluation: 'evaluation', interviews: 'interviews',
    dashboard: 'dashboard', evaluations: 'evaluations', recruit: 'recruit'};

/** 불러오는 동안 보일 자리 표시 (통계 카드 줄 + 큰 카드) */
function skeleton() {
    return h('div', {className: 'd-skeleton', 'aria-hidden': 'true'},
        h('div', {className: 'stats d-stats'}, [1, 2, 3].map(() => h('div', {className: 'skeleton', style: 'height:84px'}))),
        h('div', {className: 'skeleton', style: 'height:280px'}));
}

export async function init(render) {
    content.setAttribute('aria-busy', 'true');
    const placeholder = skeleton();
    content.append(placeholder);
    const admin = location.pathname.split('/').at(-2) === 'admin';
    const view = document.body.dataset.view;
    const key = admin && view === 'notices' ? 'notices' : MENU_KEYS[view];
    if (admin) window.Layout?.admin(key);
    else window.Layout?.user(key);
    try {
        session = await api('dashboard/session');
        await render(admin);
    } catch (err) {
        notify(err.message, true);
    } finally {
        placeholder.remove();
        content.setAttribute('aria-busy', 'false');
    }
}

const BUTTON_KINDS = {primary: 'btn btn-primary', danger: 'btn btn-danger', link: 'link-btn'};

/** 버튼. className에 primary·danger·link를 주면 공통 스타일로 바꾼다 */
export const button = (label, action, props = {}) => {
    const {className = '', ...rest} = props;
    return h('button', {type: 'button', className: BUTTON_KINDS[className] ?? 'btn btn-sm',
        onclick: event => run(() => action(event)), ...rest}, label);
};
/** 표 안의 제목처럼 글자로 보이는 버튼 */
export const linkButton = (label, action) => button(label, action, {className: 'link'});

/** 카드. headActions(...)로 만든 버튼은 제목 오른쪽에 둔다 */
export function panel(title, ...children) {
    const flat = children.flat();
    const actions = flat.filter(child => child?.classList?.contains('head-actions'));
    return h('section', {className: 'card d-panel'},
        h('div', {className: 'card-head'}, h('h2', {}, title), ...actions),
        flat.filter(child => !actions.includes(child)));
}
export const headActions = (...buttons) => h('div', {className: 'head-actions'}, ...buttons);
/** 숫자 카드. href를 주면 눌러서 해당 화면으로 간다 */
export const metric = (title, value, href) => h(href ? 'a' : 'section', {className: 'card stat' + (href ? ' stat-link' : ''), ...(href ? {href} : {})},
    h('div', {className: 'label'}, title), h('div', {className: 'value'}, value));
export const bar = (...children) => h('div', {className: 'bar'}, ...children);
export const field = (label, control) => control?.type === 'checkbox'
    ? h('label', {className: 'check'}, control, label)
    : h('label', {className: 'field'}, h('span', {className: 'label-text'}, label), control);
export const input = (name, type = 'text', props = {}) =>
    h('input', {name, type, className: type === 'checkbox' ? '' : 'input', ...props});
export const textarea = (name, props = {}) => h('textarea', {name, className: 'textarea', ...props});
export const formValues = form => Object.fromEntries(new FormData(form));

export function select(name, options, placeholder = '선택') {
    return h('select', {name, required: true, className: 'select'},
        h('option', {value: ''}, placeholder),
        options.map(([value, label]) => h('option', {value}, label)));
}

const TAG_COLORS = {
    READY: 'gray', SELF: 'blue', MANAGER: 'purple', CLOSED: 'gray', SUBMITTED: 'green', DRAFT: 'gray',
    OPEN: 'green', APPLIED: 'gray', INTERVIEW: 'blue', OFFER: 'purple', HIRED: 'green', REJECTED: 'red',
    NORMAL: 'green', LATE: 'orange', EARLY_LEAVE: 'orange', ABSENT: 'red', LEAVE: 'blue',
    IN_PROGRESS: 'yellow', APPROVED: 'green', CANCELED: 'gray'
};
/** 상태 배지 (공통 badge 색) */
export const tag = (status, text = labels[status] ?? status) =>
    h('span', {className: `badge badge-${TAG_COLORS[status] ?? 'gray'}`}, text);

export function table(headers, rows, empty = '표시할 항목이 없습니다.') {
    if (!rows.length) return h('div', {className: 'table-box'}, h('p', {className: 'empty'}, empty));
    return h('div', {className: 'table-box'}, h('table', {className: 'table'},
        h('thead', {}, h('tr', {}, headers.map(name => h('th', {scope: 'col'}, name)))),
        h('tbody', {}, rows.map(row => h('tr', {}, row.map(cell => h('td', {}, cell ?? h('span', {className: 'muted'}, '—'))))))));
}

export function pages(data, load) {
    const last = Math.max(1, Math.ceil(data.total / data.size));
    if (last <= 1) return h('div', {className: 'pager-info muted'}, `총 ${data.total}건`);
    return h('div', {className: 'pager'},
        button('‹', () => load(data.page - 1), {disabled: data.page <= 1, 'aria-label': '이전 페이지'}),
        h('span', {className: 'pager-info'}, `${data.page} / ${last} · ${data.total}건`),
        button('›', () => load(data.page + 1), {disabled: data.page >= last, 'aria-label': '다음 페이지'}));
}

export function dialog(title, children, submit, action = '저장', afterSave) {
    const box = h('dialog', {className: 'modal d-dialog', 'aria-label': title});
    const close = h('button', {type: 'button', className: 'btn', onclick: () => box.close()}, submit ? '취소' : '닫기');
    const error = h('p', {className: 'form-error', role: 'alert'});
    box.append(h('div', {className: 'modal-head'}, title));
    if (submit) {
        const save = h('button', {type: 'submit', className: action === '삭제' || action === '마감'
            ? 'btn btn-danger' : 'btn btn-primary'}, action);
        const form = h('form', {onsubmit: async event => {
            event.preventDefault();
            error.textContent = '';
            save.disabled = true;
            try {
                const result = await submit(form);
                box.close();
                if (afterSave) await run(() => afterSave(result));
            } catch (err) {
                error.textContent = err.message;
            } finally {
                save.disabled = false;
            }
        }}, h('div', {className: 'modal-body'}, children, error), h('div', {className: 'modal-foot'}, close, save));
        box.append(form);
    } else {
        box.append(h('div', {className: 'modal-body'}, ...children), h('div', {className: 'modal-foot'}, close));
    }
    document.body.append(box);
    box.addEventListener('close', () => box.remove(), {once: true});
    box.showModal();
}

export const labels = {
    READY: '준비', SELF: '자기평가', MANAGER: '상사평가', CLOSED: '마감', SUBMITTED: '제출 완료', DRAFT: '미제출',
    OPEN: '모집 중', APPLIED: '지원', INTERVIEW: '면접', OFFER: '합격', HIRED: '입사', REJECTED: '불합격',
    NORMAL: '정상', LATE: '지각', EARLY_LEAVE: '조퇴', ABSENT: '결근', LEAVE: '휴가',
    IN_PROGRESS: '진행 중', APPROVED: '승인', CANCELED: '취소'
};
export const dateTime = value => value?.replace('T', ' ') ?? '—';
