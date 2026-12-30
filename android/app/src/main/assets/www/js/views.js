/* ============================================================
 *  views.js — 6 个页面渲染（排版小动物负责版式）
 * ============================================================ */

const Views = {
  /* ================= 首页 ================= */
  home() {
    const s = Store.state, today = todayStr();
    const tasks = BeikeList.tasks({ enabledOnly: true }).filter(t => Engine.isScheduled(t, today));
    const doneList = [], pending = [], other = [];
    tasks.forEach(t => {
      const r = Engine.rec(today, t.id);
      if (!r) pending.push(t);
      else if (r.status === 'done' || r.status === 'makeup') doneList.push({ t, r });
      else other.push({ t, r });
    });
    const total = tasks.length, finished = doneList.length;
    const g = Engine.globalStats();
    const rate = total ? Math.round(finished / total * 100) : 0;
    const achCount = Object.keys(s.achievements).length;

    let html = '<div class="hero card">' +
      '<div class="hero-row"><div>' +
      '<div class="hero-title">CoCo 的小花园</div>' +
      '<div class="hero-sub">' + today + ' ' + weekdayName(today) + ' · 今日完成 ' + finished + '/' + total + '</div>' +
      '</div><button class="icon-btn" data-act="open-settings">⚙️</button></div>' +
      '<div class="hero-progress"><div class="bar"><i style="width:' + rate + '%"></i></div><span>' + rate + '%</span></div>' +
      '<div class="hero-chips">' +
      '<span class="hchip">🔥 连续 ' + g.currentBest + ' 天</span>' +
      '<span class="hchip">🏆 成就 ' + achCount + '/' + ACHIEVEMENTS.length + '</span>' +
      '<span class="hchip">✅ 累计 ' + g.totalCheckins + ' 次</span>' +
      '</div></div>';

    html += '<section class="garden-pet"><div class="garden-cat">🐈</div><div class="garden-copy"><b>CoCo 的小花园</b><span>每天完成一点点，花园就会慢慢长大 🌱</span></div></section>';

    /* 迷你日历 */
    html += '<div class="card mini-cal">' + this.calendarHead(Views._mc.y, Views._mc.m, 'mc') +
      this.calendarGrid(Views._mc.y, Views._mc.m, today, 'mini') + '</div>';

    /* 待打卡 */
    html += '<div class="section-title">待打卡<span class="count">' + pending.length + '</span></div>';
    if (!pending.length) {
      html += '<div class="card">' + TypoPet.empty('🎉', total ? '今天的打卡全部完成啦！' : '今天没有安排打卡任务，去清单页添加一个吧') + '</div>';
    } else {
      pending.forEach(t => { html += this.taskCard(t, today); });
    }

    /* 已处理 */
    if (doneList.length || other.length) {
      html += '<div class="section-title">已处理<span class="count">' + (doneList.length + other.length) + '</span></div>';
      doneList.forEach(x => { html += this.taskCard(x.t, today, x.r); });
      other.forEach(x => { html += this.taskCard(x.t, today, x.r); });
    }

    /* 今日动态 */
    const logs = FastLog.timeline(5);
    html += '<div class="section-title">今日动态<a class="link" data-act="open-logs">全部 ›</a></div>';
    if (!logs.length) html += '<div class="card">' + TypoPet.empty('📭', '还没有任何打卡记录') + '</div>';
    else html += '<div class="card"><div class="timeline">' + logs.map(l => this.logItem(l, true)).join('') + '</div></div>';

    return html;
  },

  _mc: null,

  calendarHead(y, m, kind) {
    const title = y + ' 年 ' + m + ' 月';
    if (kind === 'mc') {
      return '<div class="mc-head"><div class="mc-title">' + title + '</div>' +
        '<div class="row gap8"><button class="icon-btn" data-act="mc-prev">‹</button><button class="icon-btn" data-act="mc-next">›</button></div></div>';
    }
    return '<div class="row between" style="margin-bottom:12px">' +
      '<button class="icon-btn" data-act="cal-prev">‹</button>' +
      '<div class="row gap8"><b style="font-size:16px">' + title + '</b>' +
      '<button class="btn sm" data-act="cal-today">今天</button></div>' +
      '<button class="icon-btn" data-act="cal-next">›</button></div>';
  },

  calendarGrid(y, m, today, kind) {
    const first = new Date(y, m - 1, 1);
    const startW = (first.getDay() + 6) % 7; // 周一为第一列
    const days = monthDays(y, m);
    const prevDays = monthDays(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1);
    let cells = [];
    for (let i = 0; i < startW; i++) cells.push({ d: prevDays - startW + i + 1, other: true });
    for (let i = 1; i <= days; i++) cells.push({ d: i, other: false });
    while (cells.length % 7 !== 0) cells.push({ d: cells.length % 7, other: true });

    let html = '<div class="cal-week"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div><div class="cal-grid">';
    cells.forEach(c => {
      if (c.other) { html += '<div class="cal-cell other">' + c.d + '</div>'; return; }
      const date = y + '-' + pad2(m) + '-' + pad2(c.d);
      const st = Engine.dayStatus(date);
      let cls = 'cal-cell';
      if (st === 'done') cls += ' s-done'; else if (st === 'part') cls += ' s-part'; else if (st === 'miss') cls += ' s-miss';
      if (date === today) cls += ' today';
      if (kind !== 'mini' && date === App.ui.calSel) cls += ' sel';
      const sm = Engine.daySummary(date);
      let dots = '';
      if (kind !== 'mini') {
        let d = '';
        for (let i = 0; i < Math.min(sm.done, 3); i++) d += '<i class="d"></i>';
        if (sm.miss) d += '<i class="m"></i>';
        if (!d && sm.scheduled) d = '<i></i>';
        dots = '<div class="dots">' + d + '</div>';
      }
      html += '<div class="' + cls + '" data-act="' + (kind === 'mini' ? 'mini-day' : 'cal-day') + '" data-date="' + date + '">' +
        '<span>' + c.d + '</span>' + (dots || '<div class="dots"></div>') + '</div>';
    });
    html += '</div>';
    return html;
  },

  taskCard(t, date, rec) {
    const s = Store.state;
    const grp = BeikeList.group(t.groupId);
    const st = Engine.taskStats(t);
    const r = rec || Engine.rec(date, t.id);
    const status = r ? r.status : null;
    let right = '';
    if (status === 'done' || status === 'makeup') {
      right = '<div class="done-tag">' + (status === 'makeup' ? '🩹 已补卡' : '✅ 已打卡') + '</div>' +
        '<div class="muted">' + (r.time || '') + '</div>';
    } else if (status === 'leave' || status === 'skip') {
      right = '<div class="status-tag ' + status + '">' + (status === 'leave' ? '已请假' : '已跳过') + '</div>';
    } else {
      right = '<button class="btn primary sm" data-act="open-checkin" data-id="' + t.id + '">打卡</button>';
    }
    const meta = grp.name + ' · ' + Engine.ruleLabel(t.rule) + ' · 连续 ' + st.current + ' 天 · 完成率 ' + st.rate + '%';
    return '<div class="card task-card ' + (status === 'done' || status === 'makeup' ? 'done' : '') + '" style="--tc:' + grp.color + '">' +
      '<div class="tc-icon" style="background:' + hexToRgba(grp.color, .16) + '">' + t.icon + '</div>' +
      '<div class="grow" data-act="open-checkin" data-id="' + t.id + '">' +
      '<div class="tc-name">' + esc(t.name) + '<span class="pri ' + t.priority + '">' + TypoPet.priLabel(t.priority) + '</span></div>' +
      '<div class="tc-meta">' + meta + '</div>' +
      '<div class="tc-stars">' + TypoPet.stars(t.weight) + '</div>' +
      '</div>' +
      '<div class="tc-actions"><div class="row gap8">' + right +
      '<button class="icon-btn" data-act="task-menu" data-id="' + t.id + '" data-date="' + date + '">⋯</button></div></div>' +
      '</div>';
  },

  logItem(l, compact) {
    const t = LOG_TYPES[l.type] || { label: l.type, icon: '•' };
    const imgs = (l.images || []).slice(0, 3).map(id => {
      const src = ImageStore.get(id);
      return src ? '<img class="tl-thumb" src="' + src + '" data-act="preview-img" data-id="' + id + '">' : '';
    }).join('');
    return '<div class="tl-item t-' + l.type + '">' +
      '<div class="tl-head"><span class="tl-time">' + (compact ? l.time : l.date + ' ' + l.time) + '</span>' +
      '<span class="type-tag ' + l.type + '">' + t.label + '</span>' +
      '<span class="tl-text">' + esc(l.taskName || '') + '</span></div>' +
      (l.note ? '<div class="tl-note">💬 ' + esc(l.note) + '</div>' : '') +
      (l.mood ? '<div class="tl-note">' + '⭐'.repeat(l.mood) + '</div>' : '') +
      (imgs ? '<div>' + imgs + '</div>' : '') +
      '</div>';
  },

  /* ================= 日历页 ================= */
  calendar() {
    const ui = App.ui, y = ui.calY, m = ui.calM;
    const today = todayStr();
    const sel = ui.calSel;
    let html = '<div class="card">' + this.calendarHead(y, m, 'full') +
      this.calendarGrid(y, m, today, 'full') + '</div>';

    /* 图例 */
    html += '<div class="row gap12" style="margin:10px 4px;flex-wrap:wrap;font-size:11.5px;color:var(--sub)">' +
      '<span>🟩 全部完成</span><span>🟨 部分完成</span><span>🟥 有漏卡</span><span>⬜ 无安排</span></div>';

    /* 分类筛选 */
    html += '<div class="chip-row">' +
      '<button class="chip ' + (ui.calGroup === 'all' ? 'on' : '') + '" data-act="cal-group" data-id="all">全部</button>' +
      s_groups().map(g => '<button class="chip ' + (ui.calGroup === g.id ? 'on' : '') + '" data-act="cal-group" data-id="' + g.id + '">' + g.icon + ' ' + esc(g.name) + '</button>').join('') +
      '</div>';

    /* 选中日期明细 */
    html += '<div class="section-title">' + sel + ' ' + weekdayName(sel) + '<a class="link" data-act="goto-today">回今天</a></div>';
    const tasks = BeikeList.tasks({ enabledOnly: true, groupId: ui.calGroup }).filter(t => Engine.isScheduled(t, sel));
    if (!tasks.length) {
      html += '<div class="card">' + TypoPet.empty('🗓️', '这一天没有安排打卡任务') + '</div>';
      return html;
    }
    html += tasks.map(t => {
      const r = Engine.rec(sel, t.id);
      const grp = BeikeList.group(t.groupId);
      const isPast = sel <= today;
      let btn = '';
      if (r) {
        const lbl = { done: '已打卡', makeup: '已补卡', leave: '请假', skip: '跳过' }[r.status] || r.status;
        btn = '<span class="status-tag ' + (r.status === 'done' ? '' : r.status) + '">' + lbl + '</span>' +
          '<button class="icon-btn" data-act="task-menu" data-id="' + t.id + '" data-date="' + sel + '">⋯</button>';
      } else if (sel > today) {
        btn = '<span class="muted">未到日期</span>';
      } else {
        btn = '<button class="btn primary sm" data-act="' + (sel === today ? 'open-checkin' : 'open-checkin') + '" data-id="' + t.id + '" data-date="' + sel + '">' + (sel === today ? '打卡' : '补卡') + '</button>';
      }
      return '<div class="card list-item" style="margin-bottom:8px">' +
        '<div class="li-icon" style="background:' + hexToRgba(grp.color, .16) + '">' + t.icon + '</div>' +
        '<div class="grow"><div class="tc-name" style="font-size:14px">' + esc(t.name) + '</div>' +
        '<div class="tc-meta">' + grp.name + ' · ' + Engine.ruleLabel(t.rule) + (r && r.note ? ' · 💬 ' + esc(r.note) : '') + '</div></div>' +
        '<div class="row gap8">' + btn + '</div></div>';
    }).join('');
    return html;
  },

  /* ================= 清单页（倍刻List） ================= */
  list() {
    const ui = App.ui, s = Store.state;
    const selCount = Object.keys(ui.selected).filter(k => ui.selected[k]).length;
    let html = '<div class="row between" style="margin:2px 4px 12px">' +
      '<div><div style="font-size:20px;font-weight:800">任务清单</div><div class="muted">共 ' + s.tasks.length + ' 个任务 · 已启用 ' + s.tasks.filter(t => t.enabled).length + '</div></div>' +
      '<div class="row gap8"><button class="btn sm ghost" data-act="open-templates">📦 模板</button>' +
      '<button class="btn sm primary" data-act="open-task-edit">＋ 新增</button></div></div>';

    html += '<div class="chip-row">' +
      '<button class="chip ' + (ui.listGroup === 'all' ? 'on' : '') + '" data-act="list-group" data-id="all">全部</button>' +
      s.groups.map(g => '<button class="chip ' + (ui.listGroup === g.id ? 'on' : '') + '" data-act="list-group" data-id="' + g.id + '">' + g.icon + ' ' + esc(g.name) + '</button>').join('') +
      '<button class="chip" data-act="open-group-add">＋ 分组</button>' +
      '</div>';

    html += '<div class="row between" style="margin:10px 2px">' +
      '<button class="btn sm ' + (ui.batch ? 'primary' : 'ghost') + '" data-act="toggle-batch">' + (ui.batch ? '✓ 批量管理中' : '批量管理') + '</button>' +
      (ui.batch ? '<span class="muted">已选 ' + selCount + ' 项</span>' : '<span class="muted">点击任务可编辑</span>') + '</div>';

    const groups = s.groups.filter(g => ui.listGroup === 'all' || g.id === ui.listGroup);
    let any = false;
    groups.forEach(g => {
      const tasks = BeikeList.tasks({ groupId: g.id });
      if (!tasks.length) return;
      any = true;
      html += '<div class="group-head"><span class="gdot" style="background:' + g.color + '"></span>' + g.icon + ' ' + esc(g.name) +
        '<span class="gcount">' + tasks.length + '</span></div>';
      tasks.forEach(t => {
        const st = Engine.taskStats(t);
        const on = !!ui.selected[t.id];
        html += '<div class="card list-item ' + (t.enabled ? '' : 'off') + '" data-act="' + (ui.batch ? 'pick-task' : 'open-task-edit') + '" data-id="' + t.id + '">' +
          (ui.batch ? '<div class="ck ' + (on ? 'on' : '') + '">✓</div>' : '') +
          '<div class="li-icon">' + t.icon + '</div>' +
          '<div class="grow"><div class="tc-name" style="font-size:14px">' + esc(t.name) +
          '<span class="pri ' + t.priority + '">' + TypoPet.priLabel(t.priority) + '</span>' +
          (t.enabled ? '' : '<span class="status-tag skip">已关闭</span>') + '</div>' +
          '<div class="tc-meta">' + Engine.ruleLabel(t.rule) + ' · ' + TypoPet.stars(t.weight) + ' · 完成率 ' + st.rate + '% · 连续 ' + st.current + ' 天</div></div>' +
          '<div class="tc-actions"><span class="muted">' + (t.reminder ? '⏰ ' + t.reminder : '') + '</span></div></div>';
      });
    });
    if (!any) html += '<div class="card">' + TypoPet.empty('📋', '还没有任务，点右上角「＋ 新增」或「📦 模板」开始') + '</div>';

    if (ui.batch && selCount) {
      html += '<div class="batch-bar">' +
        '<button class="btn ok" data-act="batch-enable">开启</button>' +
        '<button class="btn" data-act="batch-disable">关闭</button>' +
        '<button class="btn" data-act="batch-weight">权重</button>' +
        '<button class="btn" data-act="batch-group">分组</button>' +
        '<button class="btn danger" data-act="batch-delete">删除</button>' +
        '</div>';
    }
    return html;
  },

  /* ================= 统计页 ================= */
  stats() {
    const g = Engine.globalStats();
    const cats = Engine.categoryStats();
    const last7 = Engine.last7();
    const max7 = Math.max(1, ...last7.map(x => x.count));
    const tasks = Store.state.tasks.map(t => ({ t, st: Engine.taskStats(t) })).sort((a, b) => b.st.rate - a.st.rate).slice(0, 6);

    let html = '<div class="row between" style="margin:2px 4px 12px">' +
      '<div><div style="font-size:20px;font-weight:800">数据统计</div><div class="muted">' + todayStr() + ' 更新</div></div>' +
      '<button class="btn sm primary" data-act="open-export">📤 导出</button></div>';

    html += '<div class="stat-grid">' +
      '<div class="card stat-box"><div class="num">' + g.rate + '%</div><div class="lbl">总完成率</div></div>' +
      '<div class="card stat-box"><div class="num">' + g.bestStreak + '</div><div class="lbl">最长连续(天)</div></div>' +
      '<div class="card stat-box"><div class="num">' + g.totalCheckins + '</div><div class="lbl">总打卡次数</div></div>' +
      '</div>';

    html += '<div class="stat-grid" style="margin-top:10px">' +
      '<div class="card stat-box"><div class="num">' + g.currentBest + '</div><div class="lbl">当前连续</div></div>' +
      '<div class="card stat-box"><div class="num">' + g.score + '</div><div class="lbl">加权积分</div></div>' +
      '<div class="card stat-box"><div class="num">' + g.taskCount + '</div><div class="lbl">进行中任务</div></div>' +
      '</div>';

    html += '<div class="section-title">近 7 天打卡次数</div><div class="card"><div class="bars">' +
      last7.map(x => '<div class="bcol"><div class="bval">' + x.count + '</div>' +
        '<div class="bar" style="height:' + Math.max(4, Math.round(x.count / max7 * 78)) + '%"></div>' +
        '<div class="blbl">' + x.label + '</div></div>').join('') +
      '</div></div>';

    html += '<div class="section-title">各分类打卡占比</div><div class="card">';
    if (!cats.list.length) html += TypoPet.empty('📊', '还没有打卡数据');
    else cats.list.forEach(c => {
      html += '<div class="cat-row"><span class="cat-dot" style="background:' + c.color + '"></span>' +
        '<span class="cat-name">' + esc(c.name) + '</span>' +
        '<span class="cat-bar"><i style="width:' + c.pct + '%;background:' + c.color + '"></i></span>' +
        '<span class="cat-val">' + c.pct + '% · ' + c.count + ' 次</span></div>';
    });
    html += '</div>';

    html += '<div class="section-title">任务排行（按完成率）</div><div class="card">';
    if (!tasks.length) html += TypoPet.empty('🏃', '还没有任务');
    else tasks.forEach(x => {
      html += '<div class="rank-row" data-act="open-task-logs" data-id="' + x.t.id + '">' +
        '<span class="rk-name">' + x.t.icon + ' ' + esc(x.t.name) + '</span>' +
        '<span class="rk-bar"><i style="width:' + x.st.rate + '%"></i></span>' +
        '<span class="rk-val">' + x.st.rate + '%</span></div>';
    });
    html += '</div>';

    html += '<div class="section-title">本月热力图</div><div class="card">' + this.heatmap() + '</div>';
    return html;
  },

  heatmap() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1;
    const days = monthDays(y, m);
    const today = todayStr();
    let max = 1;
    const vals = [];
    for (let i = 1; i <= days; i++) {
      const date = y + '-' + pad2(m) + '-' + pad2(i);
      const day = Store.state.records[date] || {};
      let c = 0;
      Object.keys(day).forEach(k => { const r = day[k]; if (r.status === 'done' || r.status === 'makeup') c++; });
      if (date > today) c = -1;
      vals.push(c); if (c > max) max = c;
    }
    return '<div class="heat">' + vals.map(c => {
      if (c < 0) return '<i></i>';
      const lv = c === 0 ? '' : 'l' + clamp(Math.ceil(c / max * 4), 1, 4);
      return '<i class="' + lv + '"></i>';
    }).join('') + '</div>' +
      '<div class="muted" style="margin-top:8px;text-align:center">' + y + ' 年 ' + m + ' 月 · 颜色越深当天完成越多</div>';
  },

  /* ================= 成就页 ================= */
  achievements() {
    const s = Store.state, g = Engine.globalStats();
    const unlocked = Object.keys(s.achievements).length;
    const nextLv = 300;
    let html = '<div class="row between" style="margin:2px 4px 12px">' +
      '<div><div style="font-size:20px;font-weight:800">成就墙</div><div class="muted">已解锁 ' + unlocked + '/' + ACHIEVEMENTS.length + '</div></div>' +
      '<button class="btn sm primary" data-act="make-poster" data-kind="achieve">🎨 生成海报</button></div>';

    html += '<div class="card lv-card"><div class="lv-avatar">' + (g.level >= 5 ? '👑' : g.level >= 3 ? '🔥' : '🌱') + '</div>' +
      '<div class="grow"><div class="lv-title">Lv.' + g.level + ' ' + (g.level >= 5 ? '打卡宗师' : g.level >= 3 ? '打卡达人' : '打卡新人') + '</div>' +
      '<div class="lv-sub">经验 ' + g.exp + ' / ' + nextLv + ' · 累计积分 ' + g.score + '</div>' +
      '<div class="lv-bar"><i style="width:' + Math.min(100, Math.round(g.exp / nextLv * 100)) + '%"></i></div></div></div>';

    html += '<div class="section-title">徽章 <span class="muted" style="font-weight:400">MJStudio 生成</span></div><div class="badge-grid">';
    ACHIEVEMENTS.forEach(a => {
      const has = !!s.achievements[a.id];
      const pg = Engine.achievementProgress(a.id);
      html += '<div class="badge-item ' + (has ? '' : 'locked') + '" data-act="badge-tap" data-id="' + a.id + '">' +
        '<img src="' + MJStudio.badge(a.id) + '" alt="' + esc(a.name) + '">' +
        '<div class="bn">' + esc(a.name) + '</div>' +
        '<div class="bd">' + esc(a.desc) + '</div>' +
        (has ? '<div class="bp">已解锁</div>' : '<div class="bp" style="color:var(--sub)">' + pg.cur + '/' + pg.need + '</div>') +
        '</div>';
    });
    html += '</div>';

    html += '<div class="section-title">打卡纪念海报</div>' +
      '<div class="row gap8" style="margin-bottom:10px">' +
      '<button class="btn primary" style="flex:1" data-act="make-poster" data-kind="today">📸 今日打卡海报</button>' +
      '<button class="btn" style="flex:1" data-act="make-poster" data-kind="achieve">🏆 成就纪念图</button></div>';

    const posters = s.posters || [];
    if (!posters.length) html += '<div class="card">' + TypoPet.empty('🖼️', '还没有生成过海报，点上面的按钮试试') + '</div>';
    else html += '<div class="poster-grid">' + posters.slice(0, 9).map(p => {
      const src = ImageStore.get(p.imgId);
      return src ? '<img src="' + src + '" data-act="preview-poster" data-id="' + p.imgId + '">' : '';
    }).join('') + '</div>';

    html += '<div class="section-title">最近解锁</div><div class="card">';
    const logs = FastLog.query({ type: 'achievement' }).slice(0, 5);
    if (!logs.length) html += TypoPet.empty('🏅', '还没有解锁成就，连续打卡 7 天试试');
    else html += '<div class="timeline">' + logs.map(l => this.logItem(l)).join('') + '</div>';
    html += '</div>';
    return html;
  },

  /* ================= 日志详情页 ================= */
  logs() {
    const f = App.ui.logFilter;
    const today = todayStr();
    let from = '', to = '';
    if (f.range === 'today') from = today;
    else if (f.range === '7d') from = addDays(today, -6);
    else if (f.range === '30d') from = addDays(today, -29);
    else if (f.range === 'month') from = today.slice(0, 8) + '01';
    const filter = { type: f.type, groupId: f.groupId, from, to, taskId: f.taskId || '' };
    const list = FastLog.query(filter);

    let html = '<div class="sub-head"><button class="icon-btn" data-act="back">‹</button><h2>打卡日志</h2>' +
      '<span class="muted" style="margin-left:auto">' + list.length + ' 条</span></div>';

    html += '<div class="chip-row">' +
      ['all', 'checkin', 'makeup', 'leave', 'skip', 'break', 'achievement'].map(t =>
        '<button class="chip ' + (f.type === t ? 'on' : '') + '" data-act="log-type" data-id="' + t + '">' + (t === 'all' ? '全部' : LOG_TYPES[t].label) + '</button>').join('') +
      '</div>';

    html += '<div class="row gap8" style="margin:8px 0 12px">' +
      '<select class="btn" style="flex:1;text-align:left" data-act="log-group">' +
      '<option value="all">全部分类</option>' +
      Store.state.groups.map(g => '<option value="' + g.id + '" ' + (f.groupId === g.id ? 'selected' : '') + '>' + esc(g.name) + '</option>').join('') +
      '</select>' +
      '<select class="btn" style="flex:1;text-align:left" data-act="log-range">' +
      [['all', '全部时间'], ['today', '今天'], ['7d', '近 7 天'], ['30d', '近 30 天'], ['month', '本月']].map(r =>
        '<option value="' + r[0] + '" ' + (f.range === r[0] ? 'selected' : '') + '>' + r[1] + '</option>').join('') +
      '</select></div>';

    if (f.taskId) {
      const t = BeikeList.get(f.taskId);
      html += '<div class="row between" style="margin-bottom:10px"><span class="chip on">' + (t ? t.icon + ' ' + esc(t.name) : '任务') + '</span>' +
        '<button class="btn sm ghost" data-act="log-clear-task">清除任务筛选</button></div>';
    }

    if (!list.length) html += '<div class="card">' + TypoPet.empty('📭', '没有符合条件的日志') + '</div>';
    else {
      html += '<div class="card"><div class="timeline">' + list.slice(0, 300).map(l => this.logItem(l)).join('') + '</div></div>';
    }

    html += '<div class="row gap8" style="margin-top:12px">' +
      '<button class="btn ghost" style="flex:1" data-act="export-text">导出文本</button>' +
      '<button class="btn ghost" style="flex:1" data-act="export-csv">导出 CSV</button>' +
      '<button class="btn primary" style="flex:1" data-act="open-export">更多导出</button></div>';
    return html;
  },

  /* ================= 设置页 ================= */
  settings() {
    const st = Store.state.settings;
    let html = '<div class="sub-head"><button class="icon-btn" data-act="back">‹</button><h2>设置</h2></div>';

    html += '<div class="card"><div class="settings-row"><span class="k">主题</span></div>' +
      '<div class="seg" style="margin-bottom:12px">' +
      [['light', '☀️ 浅色'], ['dark', '🌙 深色'], ['auto', '🌗 跟随系统']].map(t =>
        '<button class="' + (st.theme === t[0] ? 'on' : '') + '" data-act="set-theme" data-id="' + t[0] + '">' + t[1] + '</button>').join('') +
      '</div>' +
      '<div class="settings-row"><span class="k">主题色</span></div>' +
      '<div class="row gap8" style="flex-wrap:wrap;padding:6px 0 14px">' +
      ACCENTS.map(c => '<button class="swatch ' + (st.accent === c ? 'on' : '') + '" style="background:' + c + '" data-act="set-accent" data-id="' + c + '"></button>').join('') +
      '</div>' +
      '<div class="settings-row"><span class="k">卡片样式</span></div>' +
      '<div class="seg">' +
      [['rounded', '圆润'], ['flat', '扁平'], ['outline', '描边'], ['glass', '玻璃']].map(c =>
        '<button class="' + (st.cardStyle === c[0] ? 'on' : '') + '" data-act="set-card" data-id="' + c[0] + '">' + c[1] + '</button>').join('') +
      '</div></div>';

    html += '<div class="card" style="margin-top:12px">' +
      '<div class="field"><label>昵称（用于海报落款）</label><input type="text" id="set-nickname" value="' + esc(st.nickname) + '" maxlength="12" data-act="set-nickname"></div>' +
      '<div class="settings-row"><span class="k">每日提醒</span><button class="switch ' + (st.reminderEnabled ? 'on' : '') + '" data-act="toggle-reminder"><i></i></button></div>' +
      '<div class="field" style="margin-top:10px"><label>默认提醒时间</label><input type="time" value="' + st.reminderTime + '" data-act="set-remind-time"></div>' +
      '<div class="muted">任务可单独设置提醒时间；Android 端通过本地通知提醒，网页版在打开页面时提示。</div>' +
      '</div>';

    html += '<div class="card" style="margin-top:12px">' +
      '<div class="settings-row" data-act="open-export"><span class="k">📤 导出 / 备份</span><span class="v">文本 · CSV · JSON ›</span></div>' +
      '<div class="settings-row" data-act="open-import"><span class="k">📥 恢复备份</span><span class="v">从 JSON 恢复 ›</span></div>' +
      '<div class="settings-row" data-act="open-logs"><span class="k">📜 打卡日志</span><span class="v">' + Store.state.logs.length + ' 条 ›</span></div>' +
      '<div class="settings-row" data-act="clear-data"><span class="k" style="color:var(--bad)">🗑 清空所有数据</span><span class="v">›</span></div>' +
      '</div>';

    html += '<div class="card" style="margin-top:12px"><div class="settings-row"><span class="k">版本</span><span class="v">v1.0.0</span></div>' +
      '<div class="settings-row"><span class="k">FastLog</span><span class="v">日志 / 时间线 / 台账</span></div>' +
      '<div class="settings-row"><span class="k">倍刻List</span><span class="v">清单 / 分组 / 模板</span></div>' +
      '<div class="settings-row"><span class="k">排版小动物</span><span class="v">排版 / 主题 / 卡片</span></div>' +
      '<div class="settings-row"><span class="k">MJStudio</span><span class="v">徽章 / 插画 / 海报</span></div>' +
      '</div>';
    return html;
  }
};

function s_groups() { return Store.state.groups; }
