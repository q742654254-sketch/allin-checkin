/* ============================================================
 *  app.js — 路由 / 事件 / 弹层 / 导出 / 海报 / Android 桥
 * ============================================================ */

const App = {
  ui: {
    tab: 'home',
    calY: 0, calM: 0, calSel: '',
    calGroup: 'all',
    listGroup: 'all',
    batch: false,
    selected: {},
    logFilter: { type: 'all', groupId: 'all', range: 'all', taskId: '' }
  },
  sheetOpen: false,
  tmp: null,
  lastPoster: null,

  /* ---------- 初始化 ---------- */
  init() {
    Store.load();
    const now = new Date();
    this.ui.calY = now.getFullYear();
    this.ui.calM = now.getMonth() + 1;
    this.ui.calSel = todayStr();
    Views._mc = { y: now.getFullYear(), m: now.getMonth() + 1 };
    TypoPet.applyTheme();
    Engine.scanBreaks();
    Engine.checkAchievements();
    this.bind();
    this.render();
    this.syncReminders();
  },

  bind() {
    document.addEventListener('click', e => this.onClick(e));
    document.addEventListener('change', e => this.onChange(e));
    window.addEventListener('resize', () => { });
    if (window.matchMedia) {
      try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (Store.state.settings.theme === 'auto') TypoPet.applyTheme(); }); } catch (e) { }
    }
  },

  /* ---------- 路由 ---------- */
  render() {
    const tab = this.ui.tab;
    const fn = { home: 'home', calendar: 'calendar', list: 'list', stats: 'stats', achievements: 'achievements', logs: 'logs', settings: 'settings' }[tab];
    $('#view').innerHTML = Views[fn]();
    $$('#tabbar .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const mainTabs = ['home', 'calendar', 'list', 'stats', 'achievements'];
    $('#tabbar').style.display = mainTabs.indexOf(tab) >= 0 ? 'flex' : 'none';
    try { window.scrollTo(0, 0); } catch (e) { }
  },

  go(tab) {
    if (this.sheetOpen) this.closeSheet();
    this.ui.tab = tab;
    if (tab === 'calendar') { this.ui.calSel = this.ui.calSel || todayStr(); }
    this.render();
  },

  back() {
    if (this.sheetOpen) { this.closeSheet(); return; }
    if (this.ui.tab !== 'home') { this.go('home'); return; }
    if (window.AndroidBridge && AndroidBridge.exitApp) AndroidBridge.exitApp();
  },

  /* ---------- Toast / 彩带 ---------- */
  toast(msg, ms) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('#toast-root').appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, ms || 1900);
  },

  confetti() {
    const root = $('#confetti-root');
    const colors = ['#5B8DEF', '#34C759', '#FF9F0A', '#FF453A', '#AF52DE', '#00B8D9', '#FFD60A'];
    for (let i = 0; i < 26; i++) {
      const d = document.createElement('i');
      d.className = 'confetti';
      d.style.left = (Math.random() * 100) + 'vw';
      d.style.background = colors[i % colors.length];
      d.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
      d.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      d.style.animationDelay = (Math.random() * .25) + 's';
      root.appendChild(d);
      setTimeout(() => d.remove(), 2000);
    }
  },

  /* ---------- 弹层 ---------- */
  sheet(html) {
    const root = $('#sheet-root');
    root.innerHTML = '<div class="sheet-mask" data-act="close-sheet"></div><div class="sheet"><div class="sheet-handle"></div>' + html + '</div>';
    root.style.pointerEvents = 'auto';
    const sheet = root.querySelector('.sheet');
    requestAnimationFrame(() => {
      root.querySelector('.sheet-mask').classList.add('show');
      sheet.classList.add('show');
    });
    this.sheetOpen = true;
    this._lastSheetHtml = html;
  },

  closeSheet() {
    const root = $('#sheet-root');
    const sheet = root.querySelector('.sheet');
    const mask = root.querySelector('.sheet-mask');
    if (sheet) sheet.classList.remove('show');
    if (mask) mask.classList.remove('show');
    this.sheetOpen = false;
    setTimeout(() => { if (!this.sheetOpen) { root.innerHTML = ''; root.style.pointerEvents = 'none'; } }, 260);
  },

  /* ---------- 事件分发 ---------- */
  onClick(e) {
    const tabBtn = e.target.closest('#tabbar .tab');
    if (tabBtn) { this.go(tabBtn.dataset.tab); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act, id = el.dataset.id || '', date = el.dataset.date || '';
    switch (act) {
      /* 路由 */
      case 'back': this.back(); break;
      case 'close-sheet': this.closeSheet(); break;
      case 'open-settings': this.go('settings'); break;
      case 'open-logs': this.ui.logFilter = { type: 'all', groupId: 'all', range: 'all', taskId: '' }; this.go('logs'); break;
      case 'open-task-logs': this.ui.logFilter = { type: 'all', groupId: 'all', range: 'all', taskId: id }; this.go('logs'); break;
      case 'log-clear-task': this.ui.logFilter.taskId = ''; this.render(); break;
      case 'goto-today': this.ui.calSel = todayStr(); this.render(); break;

      /* 日历 */
      case 'mc-prev': this.shiftMonth(-1, 'mc'); break;
      case 'mc-next': this.shiftMonth(1, 'mc'); break;
      case 'cal-prev': this.shiftMonth(-1, 'cal'); break;
      case 'cal-next': this.shiftMonth(1, 'cal'); break;
      case 'cal-today': { const n = new Date(); this.ui.calY = n.getFullYear(); this.ui.calM = n.getMonth() + 1; this.ui.calSel = todayStr(); this.render(); break; }
      case 'mini-day': { const d = el.dataset.date; this.ui.calSel = d; const p = d.split('-'); this.ui.calY = +p[0]; this.ui.calM = +p[1]; this.go('calendar'); break; }
      case 'cal-day': this.ui.calSel = date; this.render(); break;
      case 'cal-group': this.ui.calGroup = id; this.render(); break;

      /* 打卡 */
      case 'open-checkin': this.openCheckin(id, date || todayStr()); break;
      case 'task-menu': this.openTaskMenu(id, date || todayStr()); break;
      case 'do-checkin': this.doCheckin(); break;
      case 'do-status': this.doStatus(id); break;
      case 'do-undo': this.doUndo(this.tmp.taskId, this.tmp.date); break;
      case 'add-mood': this.readCheckinInputs(); this.tmp.mood = (this.tmp.mood === Number(id) ? 0 : Number(id)); this.refreshCheckinSheet(); break;
      case 'pick-image': this.pickImage(); break;
      case 'gen-image': this.genImage(); break;
      case 'del-image': this.readCheckinInputs(); this.tmp.images = this.tmp.images.filter(x => x !== id); this.refreshCheckinSheet(); break;
      case 'preview-img': this.previewImage(ImageStore.get(id)); break;

      /* 清单 */
      case 'list-group': this.ui.listGroup = id; this.render(); break;
      case 'open-templates': this.openTemplates(); break;
      case 'use-template': { const n = BeikeList.applyTemplate(id); this.closeSheet(); this.toast('已添加 ' + n + ' 个打卡任务'); this.go('list'); break; }
      case 'open-task-edit': this.openTaskEdit(id); break;
      case 'save-task': this.saveTask(); break;
      case 'delete-task': this.deleteTask(id); break;
      case 'toggle-batch': this.ui.batch = !this.ui.batch; this.ui.selected = {}; this.render(); break;
      case 'pick-task': this.ui.selected[id] = !this.ui.selected[id]; this.render(); break;
      case 'batch-enable': this.batchOp('enable'); break;
      case 'batch-disable': this.batchOp('disable'); break;
      case 'batch-weight': this.openBatchWeight(); break;
      case 'batch-group': this.openBatchGroup(); break;
      case 'batch-delete': this.batchDelete(); break;
      case 'set-batch-weight': this.batchSet('weight', id); break;
      case 'set-batch-group': this.batchSet('group', id); break;
      case 'open-group-add': this.openGroupAdd(); break;
      case 'save-group': this.saveGroup(); break;

      /* 统计 / 导出 */
      case 'open-export': this.openExport(); break;
      case 'export-text': this.exportLedger('text'); break;
      case 'export-csv': this.exportLedger('csv'); break;
      case 'export-json': this.exportBackup(); break;
      case 'open-import': this.openImport(); break;
      case 'do-import': this.doImport(); break;
      case 'clear-data': this.clearData(); break;
      case 'log-type': this.ui.logFilter.type = id; this.render(); break;

      /* 成就 / 海报 */
      case 'badge-tap': this.badgeTap(id); break;
      case 'make-poster': this.makePoster(el.dataset.kind || 'today'); break;
      case 'poster-save': this.savePoster(); break;
      case 'poster-share': this.sharePoster(); break;
      case 'preview-poster': this.previewImage(ImageStore.get(id)); break;
      case 'poster-to-achieve': this.makePoster('achieve'); break;

      /* 设置 */
      case 'set-theme': Store.state.settings.theme = id; Store.save(); TypoPet.applyTheme(); this.render(); break;
      case 'set-accent': Store.state.settings.accent = id; Store.save(); TypoPet.applyTheme(); this.render(); break;
      case 'set-card': Store.state.settings.cardStyle = id; Store.save(); TypoPet.applyTheme(); this.render(); break;
      case 'toggle-reminder': Store.state.settings.reminderEnabled = !Store.state.settings.reminderEnabled; Store.save(); this.render(); this.syncReminders(); break;
    }
  },

  onChange(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'log-group') { this.ui.logFilter.groupId = el.value; this.render(); }
    else if (act === 'log-range') { this.ui.logFilter.range = el.value; this.render(); }
    else if (act === 'set-nickname') { Store.state.settings.nickname = el.value.trim() || '打卡人'; Store.save(); this.toast('昵称已保存'); }
    else if (act === 'set-remind-time') { Store.state.settings.reminderTime = el.value || '20:00'; Store.save(); this.syncReminders(); this.toast('提醒时间已更新'); }
    else if (act === 'task-rule-type') { this.tmp.ruleType = el.value; this.refreshTaskSheet(); }
  },

  shiftMonth(delta, kind) {
    if (kind === 'mc') {
      let m = Views._mc.m + delta, y = Views._mc.y;
      if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
      Views._mc = { y, m }; this.render();
    } else {
      let m = this.ui.calM + delta, y = this.ui.calY;
      if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
      this.ui.calY = y; this.ui.calM = m;
      this.ui.calSel = y + '-' + pad2(m) + '-01';
      this.render();
    }
  },

  /* ================= 打卡弹层 ================= */
  openCheckin(taskId, date) {
    const task = BeikeList.get(taskId); if (!task) return;
    const r = Engine.rec(date, taskId);
    this.tmp = {
      taskId, date,
      note: r ? r.note : '',
      mood: r ? r.mood : 0,
      images: r ? (r.images || []).slice() : [],
      status: r ? r.status : null
    };
    this.refreshCheckinSheet();
  },

  refreshCheckinSheet() {
    const t = BeikeList.get(this.tmp.taskId);
    const grp = BeikeList.group(t.groupId);
    const isToday = this.tmp.date === todayStr();
    const st = Engine.taskStats(t);
    const moods = ['😫', '😕', '😐', '🙂', '🤩'];
    const imgs = this.tmp.images.map(id => {
      const src = ImageStore.get(id);
      return src ? '<div class="thumb"><img src="' + src + '" data-act="preview-img" data-id="' + id + '"><span class="del" data-act="del-image" data-id="' + id + '">×</span></div>' : '';
    }).join('');
    const html =
      '<div class="sheet-title"><span>' + (isToday ? '打卡' : '补卡') + ' · ' + t.icon + ' ' + esc(t.name) + '</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="muted" style="margin:-6px 0 12px">' + grp.name + ' · ' + Engine.ruleLabel(t.rule) + ' · 当前连续 ' + st.current + ' 天 · 完成率 ' + st.rate + '%</div>' +
      '<div class="field"><label>今日备注（可选）</label><textarea id="ci-note" placeholder="今天做了什么？感受如何？">' + esc(this.tmp.note) + '</textarea></div>' +
      '<div class="field"><label>心情</label><div class="emo-row">' +
      moods.map((m, i) => '<button class="' + (this.tmp.mood === i + 1 ? 'on' : '') + '" data-act="add-mood" data-id="' + (i + 1) + '">' + m + '</button>').join('') +
      '</div></div>' +
      '<div class="field"><label>配图（上传 或 MJStudio 生成）</label><div class="thumb-row">' + imgs +
      '<div class="upload-btn" data-act="pick-image"><b>📷</b>上传</div>' +
      '<div class="upload-btn" data-act="gen-image"><b>✨</b>生成</div>' +
      '</div></div>' +
      '<div class="row gap8" style="margin-top:4px">' +
      '<button class="btn primary block" data-act="do-checkin" style="flex:2">' + (isToday ? '✅ 确认打卡' : '🩹 确认补卡') + '</button>' +
      '</div>' +
      '<div class="row gap8" style="margin-top:8px">' +
      '<button class="btn ghost" style="flex:1" data-act="do-status" data-id="leave">⏸ 请假</button>' +
      '<button class="btn ghost" style="flex:1" data-act="do-status" data-id="skip">⏭ 跳过</button>' +
      (this.tmp.status ? '<button class="btn danger" style="flex:1" data-act="do-undo">↩️ 撤销</button>' : '') +
      '</div>';
    this.sheet(html);
  },

  readCheckinInputs() {
    const note = $('#ci-note');
    if (note) this.tmp.note = note.value;
  },

  doCheckin() {
    this.readCheckinInputs();
    const date = this.tmp.date;
    const status = date === todayStr() ? 'done' : 'makeup';
    const res = Engine.setStatus(this.tmp.taskId, { date, status, note: this.tmp.note, mood: this.tmp.mood, images: this.tmp.images });
    this.closeSheet();
    if (!res) return;
    this.toast('✅ ' + res.task.name + ' 打卡成功，连续 ' + res.streak + ' 天');
    this.confetti();
    if (window.AndroidBridge && AndroidBridge.vibrate) { try { AndroidBridge.vibrate(); } catch (e) { } }
    if (res.unlocked && res.unlocked.length) setTimeout(() => this.achievementPopup(res.unlocked[0]), 380);
    this.render();
  },

  doStatus(status) {
    this.readCheckinInputs();
    const res = Engine.setStatus(this.tmp.taskId, { date: this.tmp.date, status, note: this.tmp.note, mood: this.tmp.mood, images: this.tmp.images });
    this.closeSheet();
    if (res) this.toast(status === 'leave' ? '已请假，连续天数保留' : '已跳过今天');
    this.render();
  },

  doUndo(taskId, date) {
    const ok = Engine.undo(taskId, date);
    this.closeSheet();
    this.toast(ok ? '已撤销该记录' : '没有可撤销的记录');
    this.render();
  },

  openTaskMenu(taskId, date) {
    const t = BeikeList.get(taskId); if (!t) return;
    const r = Engine.rec(date, taskId);
    const isToday = date === todayStr();
    const html = '<div class="sheet-title"><span>' + t.icon + ' ' + esc(t.name) + '</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="muted" style="margin:-6px 0 12px">' + date + ' ' + weekdayName(date) + (r ? ' · 当前状态：' + ({ done: '已打卡', makeup: '已补卡', leave: '请假', skip: '跳过' }[r.status] || r.status) : ' · 尚未打卡') + '</div>' +
      '<div class="row gap8" style="flex-direction:column">' +
      '<button class="btn block" data-act="open-checkin" data-id="' + taskId + '" data-date="' + date + '">' + (isToday ? '✅ 去打卡 / 写备注' : '🩹 补卡 / 写备注') + '</button>' +
      '<button class="btn ghost block" data-act="do-status" data-id="leave" data-x="1">⏸ 请假</button>' +
      '<button class="btn ghost block" data-act="do-status" data-id="skip" data-x="1">⏭ 跳过</button>' +
      (r ? '<button class="btn danger block" data-act="do-undo" data-id="' + taskId + '" data-date="' + date + '">↩️ 撤销该日记录</button>' : '') +
      '<button class="btn block" data-act="open-task-edit" data-id="' + taskId + '">✏️ 编辑任务</button>' +
      '<button class="btn ghost block" data-act="open-task-logs" data-id="' + taskId + '">📜 查看该任务日志</button>' +
      '</div>';
    this.tmp = { taskId, date };
    this.sheet(html);
  },

  /* 图片 */
  pickImage() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.onchange = async () => {
      const f = input.files && input.files[0];
      if (f) {
        try {
          const dataUrl = await ImageStore.compress(f, 480, 0.72);
          const id = ImageStore.put(dataUrl);
          if (id) { this.readCheckinInputs(); this.tmp.images.push(id); this.refreshCheckinSheet(); }
          else this.toast('图片保存失败，存储空间不足');
        } catch (err) { this.toast('图片处理失败'); }
      }
      input.remove();
    };
    input.click();
  },

  genImage() {
    this.readCheckinInputs();
    const t = BeikeList.get(this.tmp.taskId);
    const id = MJStudio.generateImage(t ? t.name : '今日打卡', BeikeList.group(t ? t.groupId : '').color);
    if (id) { this.tmp.images.push(id); this.refreshCheckinSheet(); this.toast('✨ MJStudio 已生成打卡配图'); }
    else this.toast('生成失败，存储空间不足');
  },

  previewImage(src) {
    if (!src) return;
    this.sheet('<div class="sheet-title"><span>图片预览</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<img src="' + src + '" style="width:100%;border-radius:16px;display:block">');
  },

  /* ================= 成就 ================= */
  achievementPopup(a) {
    const html = '<div class="sheet-title"><span>🏆 解锁成就</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="ach-pop"><img src="' + MJStudio.badge(a.id) + '"><h3>' + esc(a.name) + '</h3><p>' + esc(a.desc) + '</p></div>' +
      '<div class="row gap8" style="margin-top:14px">' +
      '<button class="btn primary block" style="flex:1" data-act="poster-to-achieve">🎨 生成纪念海报</button>' +
      '<button class="btn ghost" style="flex:1" data-act="close-sheet">继续打卡</button></div>';
    this.sheet(html);
    this.confetti();
  },

  badgeTap(id) {
    const a = ACHIEVEMENTS.find(x => x.id === id); if (!a) return;
    const has = !!Store.state.achievements[id];
    const pg = Engine.achievementProgress(id);
    const html = '<div class="sheet-title"><span>徽章详情</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="ach-pop"><img src="' + MJStudio.badge(id) + '" style="' + (has ? '' : 'filter:grayscale(1) opacity(.45)') + '"><h3>' + esc(a.name) + '</h3><p>' + esc(a.desc) + '</p></div>' +
      '<div style="margin:14px 0"><div class="lv-bar" style="background:var(--line)"><i style="width:' + pg.pct + '%;background:var(--accent)"></i></div>' +
      '<div class="muted" style="text-align:center;margin-top:6px">' + (has ? '已解锁 · ' + new Date(Store.state.achievements[id].unlockedAt).toLocaleDateString() : '进度 ' + pg.cur + ' / ' + pg.need) + '</div></div>' +
      '<button class="btn primary block" data-act="make-poster" data-kind="achieve">🎨 生成成就纪念海报</button>';
    this.sheet(html);
  },

  /* ================= 海报 ================= */
  posterData(kind) {
    const s = Store.state, today = todayStr();
    const g = Engine.globalStats();
    if (kind === 'achieve') {
      const list = Object.keys(s.achievements);
      const last = list.length ? ACHIEVEMENTS.find(a => a.id === list[list.length - 1]) : ACHIEVEMENTS[0];
      return {
        title: last ? last.name : '启程', subtitle: last ? last.desc : '首次打卡',
        icon: last ? last.icon : '🚀', badgeId: last ? last.id : null,
        date: today, nickname: s.settings.nickname,
        stats: [{ value: g.totalCheckins, label: '累计打卡' }, { value: g.bestStreak, label: '最长连续' }, { value: Object.keys(s.achievements).length, label: '解锁成就' }],
        items: ACHIEVEMENTS.filter(a => s.achievements[a.id]).slice(0, 6).map(a => ({ name: a.name + ' · ' + a.desc, done: true, time: '' }))
      };
    }
    const items = BeikeList.tasks({ enabledOnly: true }).filter(t => Engine.isScheduled(t, today)).map(t => {
      const r = Engine.rec(today, t.id);
      return { name: t.name, done: !!(r && (r.status === 'done' || r.status === 'makeup')), time: r ? r.time : '' };
    });
    return {
      title: '今日打卡完成', subtitle: today + ' ' + weekdayName(today), icon: '🎯',
      date: today, nickname: s.settings.nickname,
      stats: [{ value: items.filter(i => i.done).length + '/' + items.length, label: '今日完成' }, { value: g.currentBest, label: '连续天数' }, { value: g.totalCheckins, label: '累计打卡' }],
      items: items
    };
  },

  async makePoster(kind) {
    this.closeSheet();
    const data = this.posterData(kind);
    const canvas = document.createElement('canvas');
    const run = () => {
      const dataUrl = MJStudio.poster(canvas, data);
      this.lastPoster = dataUrl;
      this.showPoster(dataUrl, data.title);
    };
    if (data.badgeId) {
      const img = new Image();
      img.onload = () => { data.badgeImg = img; run(); };
      img.onerror = run;
      img.src = MJStudio.badge(data.badgeId);
    } else run();
  },

  async showPoster(dataUrl, title) {
    const html = '<div class="sheet-title"><span>🎨 分享海报</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<img class="poster-preview" src="' + dataUrl + '">' +
      '<div class="row gap8"><button class="btn primary block" style="flex:1" data-act="poster-save">💾 保存图片</button>' +
      '<button class="btn block" style="flex:1" data-act="poster-share">📤 分享</button></div>';
    this.sheet(html);
    // 存缩略图到海报墙
    try {
      const thumb = await this.downscale(dataUrl, 360, 0.72);
      const imgId = ImageStore.put(thumb);
      if (imgId) {
        Store.state.posters.unshift({ id: uid('p'), ts: Date.now(), title: title, imgId: imgId });
        Store.state.posters = Store.state.posters.slice(0, 12);
        Store.save();
      }
    } catch (e) { }
  },

  downscale(dataUrl, maxSide, quality) {
    return new Promise(res => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        try { res(cv.toDataURL('image/jpeg', quality || 0.72)); } catch (e) { res(dataUrl); }
      };
      img.onerror = () => res(dataUrl);
      img.src = dataUrl;
    });
  },

  savePoster() {
    if (!this.lastPoster) return;
    const name = 'checkin-poster-' + todayStr().replace(/-/g, '') + '-' + Date.now().toString(36) + '.png';
    this.saveImage(this.lastPoster, name);
  },

  sharePoster() {
    if (!this.lastPoster) return;
    if (window.AndroidBridge && AndroidBridge.shareImage) { AndroidBridge.shareImage(this.lastPoster); return; }
    if (navigator.share) {
      try {
        const blob = this.dataUrlToBlob(this.lastPoster);
        const file = new File([blob], 'checkin-poster.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: '我的打卡海报' }); return; }
      } catch (e) { }
    }
    this.toast('当前环境不支持系统分享，请先保存图片');
  },

  dataUrlToBlob(dataUrl) {
    const p = dataUrl.split(',');
    const mime = (p[0].match(/:(.*?);/) || [, 'image/png'])[1];
    const bin = atob(p[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  },

  /* ================= 任务编辑 ================= */
  openTaskEdit(id) {
    const t = id ? BeikeList.get(id) : null;
    this.tmp = t ? JSON.parse(JSON.stringify(t)) : {
      id: '', name: '', icon: '⭐', groupId: 'g_health', weight: 3, priority: 'mid',
      rule: { type: 'daily', interval: 2, weekdays: [1, 3, 5], daysOfMonth: [1, 15] },
      startDate: todayStr(), reminder: '', targetDays: 0, enabled: true, note: ''
    };
    this.tmp.ruleType = this.tmp.rule.type;
    this.refreshTaskSheet();
  },

  refreshTaskSheet() {
    const t = this.tmp, s = Store.state;
    const rt = t.ruleType || 'daily';
    const wds = t.rule.weekdays || [];
    const html =
      '<div class="sheet-title"><span>' + (t.id ? '编辑任务' : '新增打卡任务') + '</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="field"><label>任务名称</label><input type="text" id="te-name" value="' + esc(t.name) + '" placeholder="例如：晨跑 5 公里" maxlength="24"></div>' +
      '<div class="field"><label>图标</label><div class="picker" id="te-icons">' +
      ICONS.map(ic => '<button class="' + (t.icon === ic ? 'on' : '') + '" data-act="te-icon" data-id="' + ic + '">' + ic + '</button>').join('') +
      '</div></div>' +
      '<div class="field"><label>分类</label><div class="picker" id="te-groups" style="gap:6px">' +
      s.groups.map(g => '<button class="' + (t.groupId === g.id ? 'on' : '') + '" data-act="te-group" data-id="' + g.id + '" style="width:auto;padding:0 10px;font-size:13px;font-weight:600">' + g.icon + ' ' + esc(g.name) + '</button>').join('') +
      '</div></div>' +
      '<div class="field"><label>循环周期</label>' +
      '<div class="seg" style="margin-bottom:8px">' +
      [['daily', '每天'], ['interval', '隔日'], ['weekly', '每周'], ['custom', '每月']].map(x =>
        '<button class="' + (rt === x[0] ? 'on' : '') + '" data-act="te-rule" data-id="' + x[0] + '">' + x[1] + '</button>').join('') +
      '</div>' +
      (rt === 'interval' ? '<div class="row gap8"><span class="muted">每</span><input type="number" id="te-interval" min="2" max="30" value="' + (t.rule.interval || 2) + '" style="width:80px"><span class="muted">天一次</span></div>' : '') +
      (rt === 'weekly' ? '<div class="picker" id="te-weekdays">' + [1, 2, 3, 4, 5, 6, 7].map(w =>
        '<button class="' + (wds.indexOf(w) >= 0 ? 'on' : '') + '" data-act="te-weekday" data-id="' + w + '" style="width:40px;font-size:12.5px;font-weight:700">' + '一二三四五六日'[w - 1] + '</button>').join('') + '</div>' : '') +
      (rt === 'custom' ? '<div class="row gap8"><span class="muted">每月</span><input type="text" id="te-dom" value="' + (t.rule.daysOfMonth || [1]).join(',') + '" placeholder="1,15" style="flex:1"><span class="muted">号</span></div>' : '') +
      '</div>' +
      '<div class="field"><label>难度权重</label><div class="emo-row" id="te-weights">' +
      [1, 2, 3, 4, 5].map(w => '<button class="' + (Number(t.weight) === w ? 'on' : '') + '" data-act="te-weight" data-id="' + w + '" style="width:48px;font-size:15px;color:var(--warn)">' + '★'.repeat(w) + '</button>').join('') +
      '</div></div>' +
      '<div class="field"><label>优先级</label><div class="seg" id="te-priority">' +
      [['high', '高'], ['mid', '中'], ['low', '低']].map(p =>
        '<button class="' + (t.priority === p[0] ? 'on' : '') + '" data-act="te-priority" data-id="' + p[0] + '">' + p[1] + '</button>').join('') +
      '</div></div>' +
      '<div class="row gap8">' +
      '<div class="field grow"><label>开始日期</label><input type="date" id="te-start" value="' + t.startDate + '"></div>' +
      '<div class="field grow"><label>提醒时间</label><input type="time" id="te-reminder" value="' + (t.reminder || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label>目标累计天数（0 = 不设目标）</label><input type="number" id="te-target" min="0" max="999" value="' + (t.targetDays || 0) + '"></div>' +
      '<div class="settings-row"><span class="k">启用该任务</span><button class="switch ' + (t.enabled ? 'on' : '') + '" data-act="te-enabled"><i></i></button></div>' +
      '<div class="row gap8" style="margin-top:14px">' +
      '<button class="btn primary block" style="flex:2" data-act="save-task">💾 保存</button>' +
      (t.id ? '<button class="btn danger" style="flex:1" data-act="delete-task" data-id="' + t.id + '">删除</button>' : '') +
      '</div>';
    this.sheet(html);
  },

  readTaskSheet() {
    const t = this.tmp;
    const name = $('#te-name'); if (name) t.name = name.value.trim() || '未命名任务';
    const iv = $('#te-interval'); if (iv) t.rule.interval = Math.max(2, Number(iv.value) || 2);
    const dom = $('#te-dom'); if (dom) t.rule.daysOfMonth = dom.value.split(/[,，\s]+/).map(Number).filter(n => n >= 1 && n <= 31);
    const sd = $('#te-start'); if (sd) t.startDate = sd.value || todayStr();
    const rm = $('#te-reminder'); if (rm) t.reminder = rm.value || '';
    const tg = $('#te-target'); if (tg) t.targetDays = Math.max(0, Number(tg.value) || 0);
    t.rule.type = t.ruleType || 'daily';
    if (t.rule.type === 'weekly' && (!t.rule.weekdays || !t.rule.weekdays.length)) t.rule.weekdays = [1, 3, 5];
    if (t.rule.type === 'custom' && (!t.rule.daysOfMonth || !t.rule.daysOfMonth.length)) t.rule.daysOfMonth = [1];
    if (t.rule.type === 'interval' && !t.rule.interval) t.rule.interval = 2;
  },

  saveTask() {
    this.readTaskSheet();
    const t = this.tmp;
    const data = {
      name: t.name, icon: t.icon, groupId: t.groupId, weight: t.weight, priority: t.priority,
      rule: t.rule, startDate: t.startDate, reminder: t.reminder, targetDays: t.targetDays, enabled: t.enabled
    };
    if (t.id) BeikeList.updateTask(t.id, data);
    else BeikeList.addTask(data);
    this.closeSheet();
    this.toast(t.id ? '任务已更新' : '任务已添加');
    this.syncReminders();
    this.render();
  },

  deleteTask(id) {
    if (!confirm('确定删除该任务？历史日志会保留。')) return;
    BeikeList.removeTask(id);
    this.closeSheet();
    this.toast('任务已删除');
    this.syncReminders();
    this.render();
  },

  /* 批量 */
  batchOp(kind) {
    const ids = Object.keys(this.ui.selected).filter(k => this.ui.selected[k]);
    if (!ids.length) { this.toast('请先勾选任务'); return; }
    if (kind === 'enable') { BeikeList.setEnabled(ids, true); this.toast('已开启 ' + ids.length + ' 个任务'); }
    else { BeikeList.setEnabled(ids, false); this.toast('已关闭 ' + ids.length + ' 个任务'); }
    this.ui.selected = {}; this.render();
  },

  openBatchWeight() {
    const html = '<div class="sheet-title"><span>批量设置权重</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="emo-row" style="justify-content:center;margin:10px 0 16px">' +
      [1, 2, 3, 4, 5].map(w => '<button data-act="set-batch-weight" data-id="' + w + '" style="width:58px;color:var(--warn);font-size:16px">' + '★'.repeat(w) + '</button>').join('') +
      '</div>';
    this.sheet(html);
  },

  openBatchGroup() {
    const html = '<div class="sheet-title"><span>批量移动到分组</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="picker" style="gap:8px">' +
      Store.state.groups.map(g => '<button data-act="set-batch-group" data-id="' + g.id + '" style="width:auto;padding:0 12px;font-size:13px;font-weight:600">' + g.icon + ' ' + esc(g.name) + '</button>').join('') +
      '</div>';
    this.sheet(html);
  },

  batchSet(kind, val) {
    const ids = Object.keys(this.ui.selected).filter(k => this.ui.selected[k]);
    if (kind === 'weight') { BeikeList.setWeight(ids, Number(val)); this.toast('已设置权重为 ' + val + ' 星'); }
    else { BeikeList.setGroup(ids, val); this.toast('已移动到「' + BeikeList.group(val).name + '」'); }
    this.closeSheet();
    this.ui.selected = {};
    this.render();
  },

  batchDelete() {
    const ids = Object.keys(this.ui.selected).filter(k => this.ui.selected[k]);
    if (!ids.length) return;
    if (!confirm('确定删除选中的 ' + ids.length + ' 个任务？')) return;
    BeikeList.removeMany(ids);
    this.ui.selected = {};
    this.toast('已删除 ' + ids.length + ' 个任务');
    this.render();
  },

  openGroupAdd() {
    const html = '<div class="sheet-title"><span>新建分组</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="field"><label>分组名称</label><input type="text" id="grp-name" placeholder="例如：理财" maxlength="8"></div>' +
      '<div class="field"><label>图标</label><div class="picker" id="grp-icon">' +
      ['💰', '🎮', '✈️', '🍳', '🐶', '🎵', '📷', '🌱', '⚽', '💼'].map(ic => '<button class="' + (ic === '💰' ? 'on' : '') + '" data-act="grp-icon" data-id="' + ic + '">' + ic + '</button>').join('') +
      '</div></div>' +
      '<div class="field"><label>颜色</label><div class="row gap8" id="grp-color" style="flex-wrap:wrap">' +
      ACCENTS.map((c, i) => '<button class="swatch ' + (i === 0 ? 'on' : '') + '" data-act="grp-color" data-id="' + c + '" style="background:' + c + '"></button>').join('') +
      '</div></div>' +
      '<button class="btn primary block" data-act="save-group">保存分组</button>';
    this.tmp = { grpIcon: '💰', grpColor: ACCENTS[0] };
    this.sheet(html);
  },

  saveGroup() {
    const name = ($('#grp-name') || {}).value;
    if (!name || !name.trim()) { this.toast('请填写分组名称'); return; }
    BeikeList.addGroup(name.trim(), this.tmp.grpIcon, this.tmp.grpColor);
    this.closeSheet();
    this.toast('分组已创建');
    this.render();
  },

  /* ================= 模板 ================= */
  openTemplates() {
    const html = '<div class="sheet-title"><span>📦 模板库（倍刻List）</span><button class="x" data-act="close-sheet">✕</button></div>' +
      TEMPLATES.map(tpl =>
        '<div class="card" style="margin-bottom:10px;padding:13px">' +
        '<div class="row between"><div class="row gap8"><span style="font-size:22px">' + tpl.icon + '</span>' +
        '<div><div style="font-weight:800;font-size:15px">' + esc(tpl.name) + '</div><div class="muted">' + esc(tpl.desc) + '</div></div></div>' +
        '<button class="btn primary sm" data-act="use-template" data-id="' + tpl.id + '">使用</button></div>' +
        '<div class="row gap8" style="flex-wrap:wrap;margin-top:10px">' +
        tpl.tasks.map(t => '<span class="chip">' + t.icon + ' ' + esc(t.name) + '</span>').join('') +
        '</div></div>').join('');
    this.sheet(html);
  },

  /* ================= 导出 / 导入 ================= */
  openExport() {
    const html = '<div class="sheet-title"><span>📤 导出与备份（FastLog）</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="muted" style="margin:-6px 0 12px">导出会按当前日志页的筛选条件生成台账</div>' +
      '<button class="btn block" data-act="export-text" style="margin-bottom:10px">📄 导出文本台账（.txt）</button>' +
      '<button class="btn block" data-act="export-csv" style="margin-bottom:10px">📊 导出 CSV 台账（.csv，Excel 可开）</button>' +
      '<button class="btn block primary" data-act="export-json" style="margin-bottom:10px">💾 备份全部数据（.json）</button>' +
      '<button class="btn block ghost" data-act="open-import">📥 从 JSON 恢复备份</button>';
    this.sheet(html);
  },

  exportLedger(kind) {
    const f = this.ui.logFilter;
    const today = todayStr();
    let from = '', to = '';
    if (f.range === 'today') from = today;
    else if (f.range === '7d') from = addDays(today, -6);
    else if (f.range === '30d') from = addDays(today, -29);
    else if (f.range === 'month') from = today.slice(0, 8) + '01';
    const filter = { type: f.type === 'achievement' ? 'all' : f.type, groupId: f.groupId, from, to, taskId: f.taskId || '' };
    const stamp = today.replace(/-/g, '') + '-' + Date.now().toString(36);
    if (kind === 'csv') {
      const csv = FastLog.exportCSV(filter);
      this.saveText('打卡台账-' + stamp + '.csv', 'text/csv', csv);
      FastLog.append({ type: 'export', text: '导出 CSV 台账', meta: { kind: 'csv', count: FastLog.query(filter).length } });
    } else {
      const txt = FastLog.exportText(filter);
      this.saveText('打卡台账-' + stamp + '.txt', 'text/plain', txt);
      FastLog.append({ type: 'export', text: '导出文本台账', meta: { kind: 'text', count: FastLog.query(filter).length } });
    }
    Store.save();
    this.toast('已导出到「下载」目录');
  },

  exportBackup() {
    const data = JSON.stringify({ app: 'allin-checkin', version: 1, exportedAt: new Date().toISOString(), state: Store.state }, null, 2);
    const stamp = todayStr().replace(/-/g, '');
    this.saveText('allin-checkin-backup-' + stamp + '.json', 'application/json', data);
    FastLog.append({ type: 'export', text: '备份全部数据', meta: { kind: 'json' } });
    Store.save();
    this.toast('备份文件已保存到「下载」目录');
  },

  openImport() {
    const html = '<div class="sheet-title"><span>📥 恢复备份</span><button class="x" data-act="close-sheet">✕</button></div>' +
      '<div class="muted" style="margin-bottom:8px">选择备份 JSON 文件，或把备份内容粘贴到下面。恢复会覆盖当前数据。</div>' +
      '<div class="field"><input type="file" id="imp-file" accept=".json,application/json" style="padding:10px"></div>' +
      '<div class="field"><textarea id="imp-text" placeholder="粘贴 JSON 备份内容"></textarea></div>' +
      '<button class="btn primary block" data-act="do-import">确认恢复</button>';
    this.sheet(html);
    const file = $('#imp-file');
    if (file) file.onchange = () => {
      const f = file.files && file.files[0]; if (!f) return;
      const fr = new FileReader();
      fr.onload = () => { $('#imp-text').value = fr.result; };
      fr.readAsText(f);
    };
  },

  doImport() {
    const txt = ($('#imp-text') || {}).value || '';
    try {
      const obj = JSON.parse(txt);
      const st = obj.state || obj;
      if (!st || !st.tasks || !st.records) throw new Error('bad');
      Store.state = st;
      Store.load();
      FastLog.append({ type: 'import', text: '恢复备份：' + (st.tasks || []).length + ' 个任务，' + (st.logs || []).length + ' 条日志' });
      Store.save();
      this.closeSheet();
      TypoPet.applyTheme();
      this.toast('数据已恢复');
      this.render();
    } catch (e) {
      this.toast('恢复失败：不是有效的备份 JSON');
    }
  },

  clearData() {
    if (!confirm('确定清空所有打卡数据？此操作不可恢复。')) return;
    if (!confirm('再确认一次：所有任务、记录、日志都会被删除。')) return;
    Store.reset();
    ImageStore.index().forEach(x => ImageStore.del(x.id));
    this.closeSheet();
    TypoPet.applyTheme();
    this.toast('已清空所有数据');
    this.render();
  },

  /* ================= 文件保存（Android 桥 / 网页降级） ================= */
  saveText(name, mime, content) {
    if (window.AndroidBridge && AndroidBridge.saveText) {
      try { const p = AndroidBridge.saveText(name, content); if (p) this.toast('已保存：' + p, 2600); return; } catch (e) { }
    }
    this.webDownload(name, mime, new Blob([content], { type: mime + ';charset=utf-8' }));
  },

  saveImage(dataUrl, name) {
    if (window.AndroidBridge && AndroidBridge.saveImage) {
      try { const p = AndroidBridge.saveImage(name, dataUrl); if (p) this.toast('已保存：' + p, 2600); return; } catch (e) { }
    }
    const blob = this.dataUrlToBlob(dataUrl);
    this.webDownload(name, 'image/png', blob);
  },

  webDownload(name, mime, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
  },

  /* ================= 提醒同步 ================= */
  syncReminders() {
    if (!window.AndroidBridge || !AndroidBridge.scheduleReminder) return;
    try {
      const st = Store.state.settings;
      if (!st.reminderEnabled) { if (AndroidBridge.cancelReminders) AndroidBridge.cancelReminders(); return; }
      const list = Store.state.tasks.filter(t => t.enabled).map(t => ({
        id: t.id, title: t.name, time: t.reminder || st.reminderTime
      }));
      AndroidBridge.cancelReminders();
      list.forEach(x => {
        const p = (x.time || '20:00').split(':');
        AndroidBridge.scheduleReminder(x.id, '全能打卡助手', '该打卡啦：' + x.title, Number(p[0]) || 20, Number(p[1]) || 0);
      });
    } catch (e) { }
  }
};

/* 任务编辑弹层内的交互（走单独委托，避免污染主 switch） */
document.addEventListener('click', function (e) {
  const el = e.target.closest('[data-act]');
  if (!el || !App.tmp) return;
  const act = el.dataset.act, id = el.dataset.id || '';
  const t = App.tmp;
  if (act.indexOf('te-') === 0 && act !== 'te-enabled') App.readTaskSheet();
  if (act === 'te-icon') { t.icon = id; App.refreshTaskSheet(); }
  else if (act === 'te-group') { t.groupId = id; App.refreshTaskSheet(); }
  else if (act === 'te-rule') { t.ruleType = id; App.refreshTaskSheet(); }
  else if (act === 'te-weekday') {
    const w = Number(id); const arr = t.rule.weekdays || [];
    const i = arr.indexOf(w); if (i >= 0) arr.splice(i, 1); else arr.push(w);
    t.rule.weekdays = arr.sort((a, b) => a - b); App.refreshTaskSheet();
  }
  else if (act === 'te-weight') { t.weight = Number(id); App.refreshTaskSheet(); }
  else if (act === 'te-priority') { t.priority = id; App.refreshTaskSheet(); }
  else if (act === 'te-enabled') { t.enabled = !t.enabled; App.refreshTaskSheet(); }
  else if (act === 'grp-icon') { t.grpIcon = id; $$('#grp-icon button').forEach(b => b.classList.toggle('on', b.dataset.id === id)); }
  else if (act === 'grp-color') { t.grpColor = id; $$('#grp-color button').forEach(b => b.classList.toggle('on', b.dataset.id === id)); }
});

window.addEventListener('DOMContentLoaded', function () { App.init(); });
