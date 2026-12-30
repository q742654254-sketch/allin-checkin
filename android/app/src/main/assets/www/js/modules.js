/* ============================================================
 *  modules.js — 四个工具模块
 *   FastLog      : 日志记录 / 打卡流水 / 时间线 / 台账导出
 *   BeikeList    : 打卡清单管理 / 分组 / 批量 / 权重 / 模板
 *   TypoPet      : 排版美化 / 主题 / 卡片样式 / 文案
 *   MJStudio     : 徽章 / 插画 / 配图 / 海报生成
 * ============================================================ */

const LOG_TYPES = {
  checkin: { label: '打卡', icon: '✅' },
  makeup: { label: '补卡', icon: '🩹' },
  leave: { label: '请假', icon: '⏸' },
  skip: { label: '跳过', icon: '⏭' },
  break: { label: '断卡', icon: '✖️' },
  undo: { label: '撤销', icon: '↩️' },
  task_create: { label: '新建任务', icon: '➕' },
  task_update: { label: '编辑任务', icon: '✏️' },
  task_delete: { label: '删除任务', icon: '🗑' },
  template_apply: { label: '套用模板', icon: '📦' },
  achievement: { label: '解锁成就', icon: '🏆' },
  export: { label: '导出', icon: '📤' },
  import: { label: '恢复', icon: '📥' },
  system: { label: '系统', icon: '⚙️' }
};
const STATUS_TYPES = ['checkin', 'makeup', 'leave', 'skip', 'break'];

/* ===================== 1. FastLog ===================== */
const FastLog = {
  append(e) {
    const s = Store.state;
    const now = Date.now();
    const entry = Object.assign({
      id: 'log_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      ts: now,
      date: e.date || todayStr(),
      time: e.time || nowHM(),
      type: 'system',
      text: '',
      taskId: '',
      taskName: '',
      groupId: '',
      note: '',
      mood: 0,
      images: [],
      weight: 0,
      meta: {}
    }, e);
    s.logs.push(entry);
    if (s.logs.length > 20000) s.logs.splice(0, s.logs.length - 20000);
    return entry;
  },

  /** 按条件查询，返回时间倒序 */
  query(f) {
    f = f || {};
    const from = f.from || '';
    const to = f.to || '';
    return Store.state.logs.filter(l => {
      if (f.type && f.type !== 'all' && l.type !== f.type) return false;
      if (f.groupId && f.groupId !== 'all' && l.groupId !== f.groupId) return false;
      if (f.taskId && l.taskId !== f.taskId) return false;
      if (from && l.date < from) return false;
      if (to && l.date > to) return false;
      if (f.statusOnly && STATUS_TYPES.indexOf(l.type) < 0) return false;
      return true;
    }).sort((a, b) => b.ts - a.ts);
  },

  timeline(limit) {
    const arr = Store.state.logs.slice().sort((a, b) => b.ts - a.ts);
    return limit ? arr.slice(0, limit) : arr;
  },

  stats() {
    const s = Store.state;
    const byType = {}, byGroup = {};
    s.logs.forEach(l => {
      byType[l.type] = (byType[l.type] || 0) + 1;
      if (STATUS_TYPES.indexOf(l.type) >= 0 && l.groupId) byGroup[l.groupId] = (byGroup[l.groupId] || 0) + 1;
    });
    return { total: s.logs.length, byType, byGroup };
  },

  groupName(gid) {
    const g = Store.state.groups.find(x => x.id === gid);
    return g ? g.name : '未分组';
  },

  exportText(filter) {
    const list = this.query(filter).slice().reverse();
    const now = new Date();
    const head = [
      '全能打卡助手 · 打卡台账',
      '导出时间：' + fmtDate(now) + ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + '   共 ' + list.length + ' 条',
      '------------------------------------------------------------'
    ];
    const body = list.map(l => {
      const t = LOG_TYPES[l.type] || { label: l.type };
      const extra = [];
      if (l.note) extra.push('备注：' + l.note);
      if (l.mood) extra.push('心情：' + '★'.repeat(l.mood));
      if (l.meta && l.meta.streak) extra.push('连续：' + l.meta.streak + ' 天');
      return l.date + ' ' + l.time + '  [' + t.label + ']  ' + this.groupName(l.groupId) + '/' + (l.taskName || '-') + (extra.length ? '  ' + extra.join('  ') : '');
    });
    const cnt = {};
    list.forEach(l => { cnt[l.type] = (cnt[l.type] || 0) + 1; });
    const tail = ['------------------------------------------------------------',
      '合计 ' + list.length + ' 条：' + Object.keys(cnt).map(k => ((LOG_TYPES[k] || {}).label || k) + ' ' + cnt[k]).join(' · ')];
    return head.concat(body, tail).join('\n');
  },

  exportCSV(filter) {
    const list = this.query(filter).slice().reverse();
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = ['日期,时间,类型,分类,任务,备注,心情,权重,连续天数'];
    list.forEach(l => {
      const t = LOG_TYPES[l.type] || { label: l.type };
      rows.push([q(l.date), q(l.time), q(t.label), q(this.groupName(l.groupId)), q(l.taskName), q(l.note || ''), q(l.mood || ''), q(l.weight || ''), q((l.meta && l.meta.streak) || '')].join(','));
    });
    return '\ufeff' + rows.join('\r\n');
  }
};

/* ===================== 2. BeikeList ===================== */
const BeikeList = {
  groups() { return Store.state.groups; },
  group(id) { return Store.state.groups.find(g => g.id === id) || { id: 'g_other', name: '其他', icon: '✨', color: '#8E8E93' }; },
  tasks(opt) {
    opt = opt || {};
    let arr = Store.state.tasks.slice();
    if (opt.groupId && opt.groupId !== 'all') arr = arr.filter(t => t.groupId === opt.groupId);
    if (opt.enabledOnly) arr = arr.filter(t => t.enabled);
    const pri = { high: 0, mid: 1, low: 2 };
    arr.sort((a, b) => (pri[a.priority] - pri[b.priority]) || (b.weight - a.weight) || (a.createdAt - b.createdAt));
    return arr;
  },
  get(id) { return Store.state.tasks.find(t => t.id === id) || null; },

  addTask(data, silent) {
    const t = Object.assign({
      id: uid('t'),
      name: '新打卡任务', icon: '⭐', groupId: 'g_other', weight: 3, priority: 'mid',
      rule: { type: 'daily' }, startDate: todayStr(), reminder: '', targetDays: 0,
      enabled: true, note: '', createdAt: Date.now()
    }, data);
    if (!t.rule || !t.rule.type) t.rule = { type: 'daily' };
    Store.state.tasks.push(t);
    if (!silent) {
      FastLog.append({ type: 'task_create', taskId: t.id, taskName: t.name, groupId: t.groupId, text: '新建打卡任务「' + t.name + '」' });
      Store.save();
    }
    return t;
  },

  updateTask(id, patch, silent) {
    const t = this.get(id); if (!t) return null;
    Object.assign(t, patch);
    if (!silent) {
      FastLog.append({ type: 'task_update', taskId: t.id, taskName: t.name, groupId: t.groupId, text: '编辑任务「' + t.name + '」' });
      Store.save();
    }
    return t;
  },

  removeTask(id) {
    const s = Store.state;
    const t = this.get(id); if (!t) return;
    s.tasks = s.tasks.filter(x => x.id !== id);
    // 清理该任务的记录索引（日志保留作为历史）
    Object.keys(s.records).forEach(d => { if (s.records[d] && s.records[d][id]) delete s.records[d][id]; });
    FastLog.append({ type: 'task_delete', taskId: id, taskName: t.name, groupId: t.groupId, text: '删除任务「' + t.name + '」' });
    Store.save();
  },

  /* 批量管理 */
  setEnabled(ids, enabled) {
    Store.state.tasks.forEach(t => { if (ids.indexOf(t.id) >= 0) t.enabled = enabled; });
    FastLog.append({ type: 'task_update', text: (enabled ? '批量开启 ' : '批量关闭 ') + ids.length + ' 个任务', meta: { ids } });
    Store.save();
  },
  setGroup(ids, gid) {
    Store.state.tasks.forEach(t => { if (ids.indexOf(t.id) >= 0) t.groupId = gid; });
    FastLog.append({ type: 'task_update', text: '批量移动 ' + ids.length + ' 个任务到「' + this.group(gid).name + '」', groupId: gid });
    Store.save();
  },
  setWeight(ids, w) {
    Store.state.tasks.forEach(t => { if (ids.indexOf(t.id) >= 0) t.weight = w; });
    FastLog.append({ type: 'task_update', text: '批量设置 ' + ids.length + ' 个任务权重为 ' + w + ' 星' });
    Store.save();
  },
  removeMany(ids) {
    ids.forEach(id => {
      const t = this.get(id); if (!t) return;
      Store.state.tasks = Store.state.tasks.filter(x => x.id !== id);
      FastLog.append({ type: 'task_delete', taskId: id, taskName: t.name, groupId: t.groupId, text: '删除任务「' + t.name + '」' });
    });
    Store.save();
  },

  /* 自定义分组 */
  addGroup(name, icon, color) {
    const g = { id: uid('g'), name, icon: icon || '✨', color: color || '#8E8E93' };
    Store.state.groups.push(g); Store.save(); return g;
  },

  /* 模板能力 */
  templates() { return TEMPLATES; },
  applyTemplate(tplId) {
    const tpl = TEMPLATES.find(t => t.id === tplId); if (!tpl) return 0;
    tpl.tasks.forEach(t => this.addTask(Object.assign({}, t, { startDate: todayStr(), rule: Object.assign({}, t.rule) }), true));
    FastLog.append({ type: 'template_apply', text: '套用模板「' + tpl.name + '」，新增 ' + tpl.tasks.length + ' 个任务', meta: { tplId } });
    Store.save();
    return tpl.tasks.length;
  }
};

/* ===================== 3. TypoPet（排版小动物） ===================== */
const TypoPet = {
  applyTheme(settings) {
    const root = document.documentElement;
    const st = settings || Store.state.settings;
    let theme = st.theme;
    if (theme === 'auto') theme = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-card', st.cardStyle || 'rounded');
    const accent = st.accent || '#5B8DEF';
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-soft', hexToRgba(accent, 0.14));
    root.style.setProperty('--accent-2', lighten(accent, 0.35));
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0F1116' : accent);
  },

  stars(w) { const n = clamp(Number(w) || 0, 0, 5); return '★'.repeat(n) + '☆'.repeat(5 - n); },

  priLabel(p) { return p === 'high' ? '高' : p === 'low' ? '低' : '中'; },

  /* 打卡成功卡片（HTML） */
  checkinCard(d) {
    return '<div class="success-card">' +
      '<div class="sc-emoji">' + d.icon + '</div>' +
      '<div class="sc-title">' + esc(d.title) + '</div>' +
      '<div class="sc-sub">' + esc(d.subtitle) + '</div>' +
      '<div class="sc-stats">' +
      '<div><b>' + d.streak + '</b><span>连续天数</span></div>' +
      '<div><b>' + d.rate + '%</b><span>完成率</span></div>' +
      '<div><b>' + d.total + '</b><span>累计次数</span></div>' +
      '</div></div>';
  },

  /* 空状态文案 */
  empty(icon, text) { return '<div class="empty"><span class="big">' + icon + '</span>' + esc(text) + '</div>'; }
};

/* ===================== 4. MJStudio（素材生成） ===================== */
const MJStudio = {
  _cache: {},
  _uri(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); },

  badge(id) {
    if (this._cache['badge_' + id]) return this._cache['badge_' + id];
    const a = ACHIEVEMENTS.find(x => x.id === id) || ACHIEVEMENTS[0];
    const c1 = lighten(a.color, 0.55), c2 = a.color;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">' +
      '<defs><radialGradient id="g" cx="32%" cy="26%" r="86%"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></radialGradient></defs>' +
      '<circle cx="60" cy="60" r="56" fill="url(#g)"/>' +
      '<circle cx="60" cy="60" r="49" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="2" stroke-dasharray="3 5"/>' +
      '<circle cx="60" cy="60" r="40" fill="rgba(255,255,255,.18)"/>' +
      '<text x="60" y="77" font-size="42" text-anchor="middle">' + a.icon + '</text>' +
      '<text x="92" y="30" font-size="13">✨</text>' +
      '<text x="14" y="98" font-size="11">⭐</text>' +
      '</svg>';
    this._cache['badge_' + id] = this._uri(svg);
    return this._cache['badge_' + id];
  },

  /* 打卡配图：根据关键词生成一张渐变插画（SVG） */
  generateImage(prompt, accent) {
    const p = String(prompt || '').toLowerCase();
    const map = [
      [/跑|run|晨|morning|早/, '🌅'], [/读书|阅读|read|书/, '📚'], [/健身|运动|fit|练|肌肉/, '💪'],
      [/水|喝|drink/, '💧'], [/睡|night|晚安/, '🌙'], [/冥想|medit|静/, '🧘'], [/写|日记|note/, '📝'],
      [/单词|英语|word|学习|study/, '🔤'], [/代码|code|编程/, '💻'], [/饭|吃|food|健康饮食/, '🥗'],
      [/目标|goal|梦想/, '🎯'], [/音乐|music|歌/, '🎵']
    ];
    let emoji = '✨';
    for (const [re, em] of map) { if (re.test(p)) { emoji = em; break; } }
    const a = accent || Store.state.settings.accent || '#5B8DEF';
    const c1 = lighten(a, 0.45), c2 = a;
    const seed = Math.random();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">' +
      '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>' +
      '<rect width="400" height="400" fill="url(#bg)"/>' +
      '<circle cx="' + (80 + seed * 60) + '" cy="70" r="90" fill="rgba(255,255,255,.16)"/>' +
      '<circle cx="' + (300 - seed * 50) + '" cy="320" r="120" fill="rgba(255,255,255,.12)"/>' +
      '<circle cx="330" cy="80" r="34" fill="rgba(255,255,255,.22)"/>' +
      '<text x="200" y="235" font-size="130" text-anchor="middle">' + emoji + '</text>' +
      '<text x="200" y="330" font-size="24" text-anchor="middle" fill="rgba(255,255,255,.92)" font-family="sans-serif">' + esc(prompt || '今日打卡') + '</text>' +
      '</svg>';
    const id = ImageStore.put(this._uri(svg));
    return id;
  },

  /* 海报：在 canvas 上渲染（1080 × 1440） */
  poster(canvas, d) {
    const W = 1080, H = 1440;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const a = d.accent || Store.state.settings.accent || '#5B8DEF';
    const c1 = a, c2 = lighten(a, 0.42);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // 装饰
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.beginPath(); ctx.arc(900, 150, 240, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(120, 1320, 280, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.09)';
    ctx.beginPath(); ctx.arc(760, 1180, 150, 0, Math.PI * 2); ctx.fill();

    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('全能打卡助手', W / 2, 120);
    ctx.font = '28px sans-serif';
    ctx.globalAlpha = .85;
    ctx.fillText(d.date || todayStr(), W / 2, 170);
    ctx.globalAlpha = 1;

    // 徽章 / 主图
    if (d.badgeImg && d.badgeImg.complete && d.badgeImg.naturalWidth) {
      ctx.drawImage(d.badgeImg, W / 2 - 150, 210, 300, 300);
    } else {
      ctx.font = '150px sans-serif';
      ctx.fillText(d.icon || '🎯', W / 2, 420);
    }

    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(d.title || '今日打卡', W / 2, 600);
    if (d.subtitle) {
      ctx.font = '32px sans-serif'; ctx.globalAlpha = .9;
      ctx.fillText(d.subtitle, W / 2, 660); ctx.globalAlpha = 1;
    }

    // 数据条
    const stats = d.stats || [];
    const bw = 260, gap = 30, totalW = stats.length * bw + (stats.length - 1) * gap;
    let sx = (W - totalW) / 2;
    stats.forEach(s => {
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      roundRect(ctx, sx, 720, bw, 150, 28); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 56px sans-serif';
      ctx.fillText(String(s.value), sx + bw / 2, 800);
      ctx.font = '26px sans-serif'; ctx.globalAlpha = .88;
      ctx.fillText(s.label, sx + bw / 2, 840); ctx.globalAlpha = 1;
      sx += bw + gap;
    });

    // 今日清单
    const items = (d.items || []).slice(0, 6);
    let y = 960;
    ctx.textAlign = 'left'; ctx.font = '30px sans-serif';
    items.forEach(it => {
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      roundRect(ctx, 90, y - 40, W - 180, 62, 18); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText((it.done ? '✅ ' : '⬜ ') + it.name + (it.time ? '  ' + it.time : ''), 120, y);
      y += 74;
    });

    // 底部
    ctx.textAlign = 'center'; ctx.globalAlpha = .85; ctx.font = '26px sans-serif';
    ctx.fillText('每一天的坚持，都值得被记录  ·  ' + (d.nickname || '打卡人'), W / 2, H - 70);
    ctx.globalAlpha = 1;
    return canvas.toDataURL('image/png');
  },

  cover(seed) {
    const a = Store.state.settings.accent || '#5B8DEF';
    const c1 = lighten(a, 0.5), c2 = a;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 160" width="400" height="160">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>' +
      '<rect width="400" height="160" rx="24" fill="url(#g)"/>' +
      '<circle cx="340" cy="30" r="70" fill="rgba(255,255,255,.14)"/>' +
      '<circle cx="60" cy="140" r="80" fill="rgba(255,255,255,.1)"/>' +
      '</svg>';
    return this._uri(svg);
  }
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
