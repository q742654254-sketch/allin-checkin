/* ============================================================
 *  engine.js — 循环规则 / 统计 / 成就 / 断卡扫描 / 打卡动作
 * ============================================================ */

const Engine = {
  /* ---------- 规则 ---------- */
  isScheduled(task, date) {
    if (!task.enabled) return false;
    if (date < task.startDate) return false;
    const r = task.rule || { type: 'daily' };
    if (r.type === 'daily') return true;
    if (r.type === 'interval') {
      const n = Math.max(1, Number(r.interval) || 2);
      return daysBetween(task.startDate, date) % n === 0;
    }
    if (r.type === 'weekly') return (r.weekdays || []).indexOf(isoWeekday(date)) >= 0;
    if (r.type === 'custom') return (r.daysOfMonth || []).indexOf(dayOfMonth(date)) >= 0;
    return false;
  },

  ruleLabel(rule) {
    rule = rule || { type: 'daily' };
    if (rule.type === 'daily') return '每天';
    if (rule.type === 'interval') return '每 ' + Math.max(1, Number(rule.interval) || 2) + ' 天';
    if (rule.type === 'weekly') {
      const ws = (rule.weekdays || []).slice().sort();
      if (!ws.length) return '每周';
      if (ws.length === 7) return '每天';
      return '周' + ws.map(w => '一二三四五六日'[w - 1]).join('/');
    }
    if (rule.type === 'custom') {
      const ds = (rule.daysOfMonth || []).slice().sort((a, b) => a - b);
      return '每月 ' + (ds.length ? ds.join('/') + ' 号' : '—');
    }
    return '';
  },

  rec(date, taskId) {
    const d = Store.state.records[date];
    return d ? d[taskId] || null : null;
  },

  /* ---------- 连续天数 ---------- */
  streakOf(task, refDate) {
    let streak = 0, d = refDate || todayStr(), guard = 0;
    const ref = refDate || todayStr();
    while (guard++ < 800 && d >= task.startDate) {
      if (this.isScheduled(task, d)) {
        const r = this.rec(d, task.id);
        if (r) {
          if (r.status === 'done' || r.status === 'makeup') streak++;
          // leave / skip：不计数也不断卡
        } else if (d < ref) {
          break; // 漏打卡 → 断卡
        }
      }
      d = addDays(d, -1);
    }
    return streak;
  },

  longestStreak(task) {
    const today = todayStr();
    if (task.startDate > today) return 0;
    let best = 0, cur = 0, guard = 0;
    let d = task.startDate;
    while (d <= today && guard++ < 1500) {
      if (this.isScheduled(task, d)) {
        const r = this.rec(d, task.id);
        if (r && (r.status === 'done' || r.status === 'makeup')) { cur++; if (cur > best) best = cur; }
        else if (r && (r.status === 'leave' || r.status === 'skip')) { /* 中性 */ }
        else if (d < today) { cur = 0; }
      }
      d = addDays(d, 1);
    }
    return best;
  },

  /* ---------- 单任务统计 ---------- */
  taskStats(task) {
    const today = todayStr();
    let scheduled = 0, done = 0, makeup = 0, leave = 0, skip = 0, miss = 0;
    const recs = Store.state.records;
    if (task.startDate <= today) {
      const span = daysBetween(task.startDate, today);
      const start = Math.max(0, span - 729);
      for (let i = start; i <= span; i++) {
        const date = addDays(task.startDate, i);
        if (!this.isScheduled(task, date)) continue;
        scheduled++;
        const r = recs[date] && recs[date][task.id];
        if (r) {
          if (r.status === 'done') done++;
          else if (r.status === 'makeup') makeup++;
          else if (r.status === 'leave') leave++;
          else if (r.status === 'skip') skip++;
        } else if (date < today) miss++;
      }
    }
    const denom = Math.max(0, scheduled - leave - skip);
    const hits = done + makeup;
    return {
      scheduled, done, makeup, leave, skip, miss, hits,
      rate: denom ? Math.round(hits / denom * 100) : 0,
      current: this.streakOf(task, today),
      longest: this.longestStreak(task),
      score: hits * (task.weight || 1),
      progress: task.targetDays ? Math.min(100, Math.round(hits / task.targetDays * 100)) : 0
    };
  },

  /* ---------- 全局统计 ---------- */
  globalStats() {
    const s = Store.state;
    const tasks = s.tasks.filter(t => t.enabled);
    let scheduled = 0, hits = 0, leave = 0, skip = 0, score = 0, bestStreak = 0, totalCheckins = 0;
    let currentBest = 0;
    tasks.forEach(t => {
      const st = this.taskStats(t);
      scheduled += st.scheduled; hits += st.hits; leave += st.leave; skip += st.skip;
      score += st.score; totalCheckins += st.hits;
      if (st.longest > bestStreak) bestStreak = st.longest;
      if (st.current > currentBest) currentBest = st.current;
    });
    const denom = Math.max(0, scheduled - leave - skip);
    return {
      taskCount: tasks.length,
      scheduled, hits, leave, skip, score, totalCheckins,
      rate: denom ? Math.round(hits / denom * 100) : 0,
      bestStreak, currentBest,
      level: Math.floor(score / 300) + 1,
      exp: score % 300
    };
  },

  categoryStats() {
    const s = Store.state;
    const map = {};
    s.groups.forEach(g => { map[g.id] = { id: g.id, name: g.name, color: g.color, icon: g.icon, count: 0 }; });
    s.tasks.forEach(t => {
      const st = this.taskStats(t);
      const gid = map[t.groupId] ? t.groupId : 'g_other';
      if (!map[gid]) map[gid] = { id: gid, name: '其他', color: '#8E8E93', icon: '✨', count: 0 };
      map[gid].count += st.hits;
    });
    const arr = Object.keys(map).map(k => map[k]).filter(g => g.count > 0).sort((a, b) => b.count - a.count);
    const total = arr.reduce((a, b) => a + b.count, 0);
    arr.forEach(g => { g.pct = total ? Math.round(g.count / total * 100) : 0; });
    return { list: arr, total };
  },

  last7() {
    const out = [];
    const today = todayStr();
    for (let i = 6; i >= 0; i--) {
      const date = addDays(today, -i);
      const day = Store.state.records[date] || {};
      let cnt = 0;
      Object.keys(day).forEach(k => { const r = day[k]; if (r.status === 'done' || r.status === 'makeup') cnt++; });
      out.push({ date, label: date.slice(5).replace('-', '/'), count: cnt });
    }
    return out;
  },

  /* ---------- 某天完成情况（日历用） ---------- */
  daySummary(date) {
    const s = Store.state;
    let scheduled = 0, done = 0, miss = 0, leave = 0, skip = 0;
    const today = todayStr();
    s.tasks.forEach(t => {
      if (!t.enabled || !this.isScheduled(t, date)) return;
      scheduled++;
      const r = this.rec(date, t.id);
      if (r) {
        if (r.status === 'done' || r.status === 'makeup') done++;
        else if (r.status === 'leave') leave++;
        else if (r.status === 'skip') skip++;
      } else if (date < today) miss++;
    });
    return { scheduled, done, miss, leave, skip };
  },

  dayStatus(date) {
    const sm = this.daySummary(date);
    if (!sm.scheduled) return 'none';
    if (sm.done === sm.scheduled) return 'done';
    if (sm.miss > 0) return 'miss';
    if (sm.done > 0) return 'part';
    if (sm.done === 0 && sm.miss === 0 && sm.scheduled > 0) return 'part';
    return 'none';
  },

  /* ---------- 打卡 / 补卡 / 请假 / 跳过 / 撤销 ---------- */
  setStatus(taskId, opts) {
    const s = Store.state;
    const task = BeikeList.get(taskId);
    if (!task) return null;
    opts = opts || {};
    const date = opts.date || todayStr();
    const status = opts.status || 'done';
    const time = opts.time || nowHM();
    const type = status === 'done' ? 'checkin' : status;

    s.records[date] = s.records[date] || {};
    s.records[date][taskId] = {
      status: status,
      note: opts.note || '',
      mood: opts.mood || 0,
      images: opts.images || [],
      time: time,
      updatedAt: Date.now()
    };

    const label = { done: '打卡成功', makeup: '补卡成功', leave: '已请假', skip: '已跳过' }[status] || '已记录';
    const streak = (status === 'done' || status === 'makeup') ? this.streakOf(task, date) : this.streakOf(task, date);

    FastLog.append({
      type: type, date: date, time: time, taskId: task.id, taskName: task.name, groupId: task.groupId,
      text: task.name + ' ' + label, note: opts.note || '', mood: opts.mood || 0,
      images: opts.images || [], weight: task.weight,
      meta: { streak: streak, source: 'app' }
    });

    const unlocked = this.checkAchievements();
    Store.save();
    return { task, status, date, time, streak, unlocked, stats: this.taskStats(task), gstats: this.globalStats() };
  },

  undo(taskId, date) {
    const s = Store.state;
    const task = BeikeList.get(taskId);
    date = date || todayStr();
    if (!s.records[date] || !s.records[date][taskId]) return false;
    delete s.records[date][taskId];
    if (!Object.keys(s.records[date]).length) delete s.records[date];
    FastLog.append({ type: 'undo', date: date, taskId: taskId, taskName: task ? task.name : '', groupId: task ? task.groupId : '', text: '撤销「' + (task ? task.name : '') + '」' + relDate(date) + '的记录' });
    Store.save();
    return true;
  },

  /* ---------- 成就检测 ---------- */
  achievementProgress(id) {
    const g = this.globalStats();
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a) return { cur: 0, need: 0, pct: 0 };
    if (a.type === 'total') return { cur: g.totalCheckins, need: a.need, pct: Math.min(100, Math.round(g.totalCheckins / a.need * 100)) };
    if (a.type === 'streak') return { cur: g.bestStreak, need: a.need, pct: Math.min(100, Math.round(g.bestStreak / a.need * 100)) };
    if (id === 'all_rounder') return { cur: g.taskCount, need: 5, pct: Math.min(100, Math.round(g.taskCount / 5 * 100)) };
    return { cur: 0, need: 1, pct: this.hasPerfectMonth() ? 100 : 0 };
  },

  hasPerfectMonth() {
    const s = Store.state;
    const now = new Date();
    for (let k = 1; k <= 3; k++) {
      const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
      const y = d.getFullYear(), m = d.getMonth() + 1;
      const days = monthDays(y, m);
      let scheduled = 0, ok = true;
      for (let i = 1; i <= days && ok; i++) {
        const date = y + '-' + pad2(m) + '-' + pad2(i);
        s.tasks.forEach(t => {
          if (!t.enabled || !this.isScheduled(t, date)) return;
          scheduled++;
          const r = this.rec(date, t.id);
          if (!r || (r.status !== 'done' && r.status !== 'makeup' && r.status !== 'leave' && r.status !== 'skip')) ok = false;
        });
      }
      if (ok && scheduled > 0) return true;
    }
    return false;
  },

  checkAchievements() {
    const s = Store.state;
    const g = this.globalStats();
    const unlocked = [];
    ACHIEVEMENTS.forEach(a => {
      if (s.achievements[a.id]) return;
      let hit = false;
      if (a.type === 'total') hit = g.totalCheckins >= a.need;
      else if (a.type === 'streak') hit = g.bestStreak >= a.need;
      else if (a.id === 'all_rounder') hit = g.taskCount >= 5 && g.rate >= 80;
      else if (a.id === 'perfect_month') hit = this.hasPerfectMonth();
      if (hit) {
        s.achievements[a.id] = { unlockedAt: Date.now(), level: g.level };
        FastLog.append({ type: 'achievement', text: '解锁成就「' + a.name + '」' + a.desc, meta: { achievement: a.id } });
        unlocked.push(a);
      }
    });
    if (unlocked.length) Store.save();
    return unlocked;
  },

  /* ---------- 断卡扫描（漏打卡写入 FastLog） ---------- */
  scanBreaks() {
    const s = Store.state;
    const today = todayStr();
    if (s.meta.lastBreakScanDate === today) return 0;
    const seen = {};
    s.logs.forEach(l => { if (l.type === 'break') seen[l.taskId + '|' + l.date] = 1; });
    let n = 0;
    const floor = addDays(today, -60);
    s.tasks.forEach(task => {
      if (!task.enabled) return;
      const from = task.startDate > floor ? task.startDate : floor;
      for (let d = from; d < today; d = addDays(d, 1)) {
        if (!this.isScheduled(task, d)) continue;
        if (this.rec(d, task.id)) continue;
        if (seen[task.id + '|' + d]) continue;
        FastLog.append({
          type: 'break', date: d, time: '23:59', taskId: task.id, taskName: task.name, groupId: task.groupId,
          text: task.name + ' 当日未打卡，连续中断', weight: task.weight, meta: { auto: true }
        });
        seen[task.id + '|' + d] = 1;
        n++;
      }
    });
    s.meta.lastBreakScanDate = today;
    Store.save();
    return n;
  }
};
