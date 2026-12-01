import {api, content, dateTime, h, headActions, init, labels, metric, panel, table} from './ui.js';

const grid = (...children) => h('div', {className: 'stats d-stats'}, children);
const status = (data, key, text) => data.unavailable.includes(key) ? '연동 필요' : text;
const html = (markup) => {
    const span = h('span');
    span.innerHTML = markup;
    return span;
};
const DOW = ['일', '월', '화', '수', '목', '금', '토'];

/** 오늘 출퇴근 카드: 홈에서 바로 출근·퇴근을 누른다 (근태 화면과 같은 API) */
function todayCard() {
    const now = new Date();
    const text = h('strong', {className: 'today-text'}, '불러오는 중…');
    const weekly = h('span', {className: 'muted today-weekly'});
    const checkIn = h('button', {type: 'button', className: 'btn btn-primary', disabled: true}, '출근하기');
    const checkOut = h('button', {type: 'button', className: 'btn', disabled: true}, '퇴근하기');
    const card = h('section', {className: 'card today-card'},
        h('div', {className: 'today-main'},
            h('div', {className: 'today-date'}, `${now.getMonth() + 1}월 ${now.getDate()}일 ${DOW[now.getDay()]}요일`),
            text, weekly),
        h('div', {className: 'today-actions'}, checkIn, checkOut));

    const HR = window.HR;
    const render = (t) => {
        const a = t.attendance;
        const onLeave = a?.status === 'LEAVE';
        const label = onLeave ? '오늘은 휴가입니다'
            : !a?.checkIn ? '아직 출근 전입니다'
                : `출근 ${HR.hhmm(a.checkIn)} · 퇴근 ${a.checkOut ? HR.hhmm(a.checkOut) : '—'}`;
        text.replaceChildren(label, ' ', html(a && (a.checkIn || onLeave) ? HR.attendanceBadge(a.status, a.checkIn, a.checkOut, true) : ''));
        weekly.replaceChildren(`이번 주 ${HR.hours(t.weeklyMinutes)} / ${t.policy.weeklyLimitHours}h `,
            html(HR.weeklyBadge(t.weeklyLevel, t.policy.weeklyLimitHours)));
        const earlyMorning = Number(t.now.slice(11, 13)) < 6;
        checkIn.disabled = Boolean(onLeave || a?.checkIn);
        checkOut.disabled = !((a?.checkIn && !a.checkOut) || (!a && earlyMorning));
    };
    const load = () => window.api.get('attendance/today').then(render).catch((err) => {
        text.textContent = '오늘 근태를 불러오지 못했습니다';
        window.toast(err.message, 'error');
    });
    const punch = async (path, done) => {
        checkIn.disabled = checkOut.disabled = true;
        try {
            render(await window.api.post(path));
            window.toast(done);
        } catch (err) {
            window.toast(err.message, 'error');
            load();
        }
    };
    checkIn.addEventListener('click', () => punch('attendance/check-in', '출근을 기록했습니다'));
    checkOut.addEventListener('click', () => punch('attendance/check-out', '퇴근을 기록했습니다'));
    load();
    return card;
}

function noticeList(notices) {
    if (!notices.length) return h('p', {className: 'empty-state'}, '등록된 공지가 없습니다');
    return h('ul', {className: 'list'}, notices.map(row => h('li', {},
        h('a', {href: `notices.html?id=${row.noticeId}`},
            row.isPinned === 'Y' ? h('span', {className: 'badge badge-red'}, '필독') : null,
            h('span', {className: 'list-title'}, row.title)),
        h('span', {className: 'list-meta'}, dateTime(row.createdAt).slice(0, 10)))));
}

const SHORTCUTS = [
    ['휴가 신청', '연차·반차·병가', 'leave.html'],
    ['경비 정산', '영수증 첨부 후 청구', 'expenses.html'],
    ['결재함', '올린 문서와 처리할 문서', 'approvals.html'],
    ['성과 평가', '자기평가 작성', 'evaluation.html'],
];

async function userDashboard(data) {
    const inProgress = data.approvals?.find(row => row.status === 'IN_PROGRESS')?.count ?? 0;
    const todo = await window.api.get('approvals/counts').then(c => c.todo).catch(() => null);
    if (!data.unavailable.includes('attendance') && window.HR) content.append(todayCard());
    content.append(grid(
        metric('잔여 연차', status(data, 'leave', data.leave ? `${data.leave.remainingDays}일` : '기록 없음'), 'leave.html'),
        metric('내 결재 진행 중', status(data, 'approvals', `${inProgress}건`), 'approvals.html'),
        metric('내가 처리할 결재', todo === null ? '—' : `${todo}건`, 'approvals.html?box=todo'),
        metric('읽지 않은 알림', status(data, 'notifications', `${data.unreadNotifications ?? 0}건`))
    ));
    content.append(h('div', {className: 'home-grid'},
        panel('최근 공지', headActions(h('a', {className: 'btn btn-sm', href: 'notices.html'}, '전체 보기')), noticeList(data.notices)),
        panel('바로 가기', h('div', {className: 'shortcuts'}, SHORTCUTS.map(([title, desc, href]) =>
            h('a', {href}, h('strong', {}, title), h('span', {}, desc)))))));
}

function adminDashboard(data) {
    const attendance = status(data, 'attendance', `${data.attendanceRate}% · ${data.checkedIn}명`);
    content.append(grid(metric('재직 인원', `${data.activeEmployees}명`, 'employees.html'),
        metric('오늘 출근율', attendance, 'attendance.html'),
        metric('결재 대기', status(data, 'approvals', `${data.pendingApprovals}건`), 'approvals.html')),
    panel('부서별 현황', table(['부서', '재직', '출근'],
        data.departments.map(row => [row.name, row.activeEmployees, status(data, 'attendance', row.checkedIn)]))));
    const recruiting = data.recruitment;
    const evaluation = data.evaluation;
    const link = (href, text) => headActions(h('a', {className: 'btn btn-sm', href}, text));
    content.append(h('div', {className: 'home-grid even'},
        panel('채용 진행', link('recruit.html', '채용 관리'), grid(metric('모집 공고', recruiting.openPostings),
            metric('면접 단계', recruiting.interviewApplicants), metric('합격 단계', recruiting.offerApplicants))),
        panel('성과 평가', link('evaluations.html', '평가 관리'), evaluation
            ? h('div', {}, h('p', {className: 'muted'}, `${evaluation.name} · ${labels[evaluation.status]}`),
                grid(metric('자기평가 제출', evaluation.selfSubmitted), metric('상사평가 제출', evaluation.managerSubmitted)))
            : h('p', {className: 'empty-state'}, '진행 중인 평가 기간이 없습니다'))));
}

init(async admin => {
    const data = await api(admin ? 'admin/dashboard' : 'dashboard');
    if (admin) adminDashboard(data);
    else await userDashboard(data);
});
