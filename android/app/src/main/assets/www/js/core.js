/* ============================================================
 *  core.js — 基础工具 / 常量 / 本地存储 / 图片素材库
 * ============================================================ */

/* ---------- 通用工具 ---------- */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
const pad2 = n => (n < 10 ? '0' + n : '' + n);

function fmtDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function parseDate(s) { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
function addDays(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return fmtDate(d); }
function daysBetween(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 86400000); }
function isoWeekday(s) { const w = parseDate(s).getDay(); return w === 0 ? 7 : w; }
function todayStr() { return fmtDate(new Date()); }
function nowHM() { const d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function dayOfMonth(s) { return Number(s.slice(8, 10)); }
function monthDays(y, m) { return new Date(y, m, 0).getDate(); }
function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
function weekdayName(s) { return ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'][isoWeekday(s)]; }
function relDate(s) {
  const t = todayStr();
  if (s === t) return '今天';
  if (s === addDays(t, -1)) return '昨天';
  if (s === addDays(t, 1)) return '明天';
  return s.slice(5);
}
function hexToRgba(hex, a) {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const n = parseInt(v, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function lighten(hex, k) {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const n = parseInt(v, 16);
  const r = clamp(Math.round(((n >> 16) & 255) + (255 - ((n >> 16) & 255)) * k), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) + (255 - ((n >> 8) & 255)) * k), 0, 255);
  const b = clamp(Math.round((n & 255) + (255 - (n & 255)) * k), 0, 255);
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}

/* ---------- 常量：分组 / 模板 / 成就 / 图标库 ---------- */
const GROUPS = [
  { id: 'g_health', name: '健康', icon: '🩺', color: '#34C759' },
  { id: 'g_study', name: '学习', icon: '📚', color: '#5B8DEF' },
  { id: 'g_work', name: '工作', icon: '💼', color: '#FF9F0A' },
  { id: 'g_hobby', name: '爱好', icon: '🎨', color: '#AF52DE' },
  { id: 'g_other', name: '其他', icon: '✨', color: '#8E8E93' }
];

const ACCENTS = ['#5B8DEF', '#34C759', '#FF9F0A', '#FF453A', '#AF52DE', '#00B8D9', '#FF6B9A', '#2F3E5C'];

const ICONS = ['🏃', '💧', '📖', '🧘', '🌅', '🌙', '🔤', '✍️', '🎧', '💪', '🏋️', '🥗', '🚴', '🏊', '🧠', '📝', '🎯', '⏰', '🍅', '📊', '💼', '📥', '🧭', '🎨', '🎸', '🎬', '🧹', '💊', '☀️', '🍎', '🛏️', '📵', '💻', '🗣️', '🙏', '🌸', '🎮', '✈️'];

const TEMPLATES = [
  {
    id: 'tpl_self_discipline', name: '早起自律', icon: '🌅', desc: '5 个基础习惯，适合刚开始建立作息', tags: ['健康', '作息'],
    tasks: [
      { name: '早起 6:30', icon: '🌅', groupId: 'g_health', weight: 3, priority: 'high', rule: { type: 'daily' }, reminder: '06:30', targetDays: 30 },
      { name: '早睡 23:00', icon: '🌙', groupId: 'g_health', weight: 2, priority: 'mid', rule: { type: 'daily' }, reminder: '22:45', targetDays: 30 },
      { name: '喝水 8 杯', icon: '💧', groupId: 'g_health', weight: 1, priority: 'low', rule: { type: 'daily' }, reminder: '10:00', targetDays: 21 },
      { name: '冥想 10 分钟', icon: '🧘', groupId: 'g_health', weight: 2, priority: 'mid', rule: { type: 'daily' }, reminder: '21:00', targetDays: 21 },
      { name: '写日记', icon: '📝', groupId: 'g_hobby', weight: 2, priority: 'low', rule: { type: 'daily' }, reminder: '22:00', targetDays: 0 }
    ]
  },
  {
    id: 'tpl_exam', name: '备考冲刺', icon: '📚', desc: '背单词 + 刷题 + 复盘，适合考试月', tags: ['学习'],
    tasks: [
      { name: '背单词 30 个', icon: '🔤', groupId: 'g_study', weight: 3, priority: 'high', rule: { type: 'daily' }, reminder: '07:30', targetDays: 60 },
      { name: '刷题 20 道', icon: '✍️', groupId: 'g_study', weight: 4, priority: 'high', rule: { type: 'daily' }, reminder: '19:30', targetDays: 60 },
      { name: '错题复盘', icon: '🔍', groupId: 'g_study', weight: 3, priority: 'mid', rule: { type: 'weekly', weekdays: [1, 3, 5, 7] }, reminder: '21:30', targetDays: 0 },
      { name: '精听 15 分钟', icon: '🎧', groupId: 'g_study', weight: 2, priority: 'mid', rule: { type: 'interval', interval: 2 }, reminder: '20:00', targetDays: 0 },
      { name: '阅读 30 分钟', icon: '📖', groupId: 'g_study', weight: 2, priority: 'low', rule: { type: 'daily' }, reminder: '22:00', targetDays: 0 }
    ]
  },
  {
    id: 'tpl_fitness', name: '健身塑形', icon: '💪', desc: '有氧 + 力量 + 拉伸，隔日训练更科学', tags: ['健康', '运动'],
    tasks: [
      { name: '晨跑 5 公里', icon: '🏃', groupId: 'g_health', weight: 4, priority: 'high', rule: { type: 'interval', interval: 2 }, reminder: '06:40', targetDays: 30 },
      { name: '力量训练', icon: '🏋️', groupId: 'g_health', weight: 5, priority: 'high', rule: { type: 'weekly', weekdays: [2, 4, 6] }, reminder: '19:00', targetDays: 0 },
      { name: '拉伸 10 分钟', icon: '🤸', groupId: 'g_health', weight: 1, priority: 'low', rule: { type: 'daily' }, reminder: '21:00', targetDays: 0 },
      { name: '蛋白质达标', icon: '🥗', groupId: 'g_health', weight: 2, priority: 'mid', rule: { type: 'daily' }, reminder: '12:00', targetDays: 0 },
      { name: '步数 8000', icon: '👟', groupId: 'g_health', weight: 2, priority: 'low', rule: { type: 'daily' }, reminder: '20:30', targetDays: 0 }
    ]
  },
  {
    id: 'tpl_reading', name: '阅读成长', icon: '🌱', desc: '输入 + 输出闭环，适合长期主义', tags: ['学习', '爱好'],
    tasks: [
      { name: '阅读 30 分钟', icon: '📖', groupId: 'g_study', weight: 2, priority: 'high', rule: { type: 'daily' }, reminder: '21:00', targetDays: 100 },
      { name: '读书笔记', icon: '🗒️', groupId: 'g_study', weight: 3, priority: 'mid', rule: { type: 'weekly', weekdays: [3, 7] }, reminder: '22:00', targetDays: 0 },
      { name: '摘抄 3 句', icon: '✒️', groupId: 'g_hobby', weight: 1, priority: 'low', rule: { type: 'daily' }, reminder: '', targetDays: 0 },
      { name: '听播客 1 期', icon: '🎙️', groupId: 'g_hobby', weight: 1, priority: 'low', rule: { type: 'weekly', weekdays: [6] }, reminder: '', targetDays: 0 }
    ]
  },
  {
    id: 'tpl_work', name: '职场高效', icon: '💼', desc: '每日三件事 + 番茄钟 + 复盘', tags: ['工作'],
    tasks: [
      { name: '今日三件事', icon: '🎯', groupId: 'g_work', weight: 3, priority: 'high', rule: { type: 'weekly', weekdays: [1, 2, 3, 4, 5] }, reminder: '09:00', targetDays: 0 },
      { name: '番茄钟 ×4', icon: '🍅', groupId: 'g_work', weight: 3, priority: 'mid', rule: { type: 'weekly', weekdays: [1, 2, 3, 4, 5] }, reminder: '10:00', targetDays: 0 },
      { name: '写日报', icon: '📊', groupId: 'g_work', weight: 2, priority: 'mid', rule: { type: 'weekly', weekdays: [1, 2, 3, 4, 5] }, reminder: '18:00', targetDays: 0 },
      { name: '收件箱清零', icon: '📥', groupId: 'g_work', weight: 1, priority: 'low', rule: { type: 'weekly', weekdays: [1, 2, 3, 4, 5] }, reminder: '17:30', targetDays: 0 },
      { name: '周复盘', icon: '🧭', groupId: 'g_work', weight: 4, priority: 'high', rule: { type: 'custom', daysOfMonth: [1, 15] }, reminder: '20:00', targetDays: 0 }
    ]
  }
];

const ACHIEVEMENTS = [
  { id: 'first_checkin', name: '启程', icon: '🚀', desc: '首次打卡', type: 'total', need: 1, color: '#5B8DEF' },
  { id: 'streak_7', name: '七日之约', icon: '🌱', desc: '连续打卡 7 天', type: 'streak', need: 7, color: '#34C759' },
  { id: 'streak_30', name: '月满', icon: '🌕', desc: '连续打卡 30 天', type: 'streak', need: 30, color: '#FF9F0A' },
  { id: 'streak_100', name: '百日筑基', icon: '💎', desc: '连续打卡 100 天', type: 'streak', need: 100, color: '#00B8D9' },
  { id: 'total_50', name: '五十里程', icon: '🏅', desc: '累计打卡 50 次', type: 'total', need: 50, color: '#FF6B9A' },
  { id: 'total_100', name: '百次俱乐部', icon: '🏆', desc: '累计打卡 100 次', type: 'total', need: 100, color: '#FFB300' },
  { id: 'all_rounder', name: '全能选手', icon: '🎯', desc: '5 个任务且完成率 ≥80%', type: 'combo', need: 0, color: '#AF52DE' },
  { id: 'perfect_month', name: '满月全勤', icon: '📅', desc: '单月全勤无漏卡', type: 'combo', need: 0, color: '#2FBF71' }
];

/* ---------- 状态存储 ---------- */
function defaultState() {
  const t = todayStr();
  return {
    version: 1,
    settings: {
      theme: 'light', accent: '#5B8DEF', cardStyle: 'rounded', nickname: '打卡人',
      reminderEnabled: true, reminderTime: '20:00', weekStart: 1
    },
    groups: GROUPS.map(g => Object.assign({}, g)),
    tasks: [
      {
        id: 't_sample', name: '早起 6:30', icon: '🌅', groupId: 'g_health', weight: 3, priority: 'high',
        rule: { type: 'daily' }, startDate: t, reminder: '06:30', targetDays: 30, enabled: true, note: '', createdAt: Date.now()
      }
    ],
    records: {},
    logs: [],
    achievements: {},
    posters: [],
    meta: { lastBreakScanDate: null, seeded: true }
  };
}

const Store = {
  KEY: 'occ_state_v1',
  state: null,
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      this.state = raw ? JSON.parse(raw) : null;
    } catch (e) { this.state = null; }
    if (!this.state || !this.state.version) this.state = defaultState();
    const s = this.state;
    s.settings = Object.assign({}, defaultState().settings, s.settings || {});
    s.groups = s.groups && s.groups.length ? s.groups : GROUPS.map(g => Object.assign({}, g));
    s.tasks = s.tasks || [];
    s.records = s.records || {};
    s.logs = s.logs || [];
    s.achievements = s.achievements || {};
    s.posters = s.posters || [];
    s.meta = s.meta || { lastBreakScanDate: null };
    return s;
  },
  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.state));
      return true;
    } catch (e) {
      if (window.App && App.toast) App.toast('存储空间不足，请清理素材或导出备份后清理数据');
      return false;
    }
  },
  reset() { this.state = defaultState(); this.save(); }
};

/* ---------- 图片素材库（localStorage 独立 key，避免撑爆主状态） ---------- */
const ImageStore = {
  PREFIX: 'occ_img_',
  INDEX: 'occ_img_index',
  index() {
    try { return JSON.parse(localStorage.getItem(this.INDEX) || '[]'); } catch (e) { return []; }
  },
  saveIndex(list) { try { localStorage.setItem(this.INDEX, JSON.stringify(list)); } catch (e) { } },
  put(dataUrl) {
    const id = uid('img');
    try {
      localStorage.setItem(this.PREFIX + id, dataUrl);
      const idx = this.index(); idx.unshift({ id, ts: Date.now() }); this.saveIndex(idx.slice(0, 300));
      return id;
    } catch (e) {
      // 空间不足：淘汰最旧的一半素材后重试
      const idx = this.index();
      idx.slice(Math.floor(idx.length / 2)).forEach(x => { try { localStorage.removeItem(this.PREFIX + x.id); } catch (e2) { } });
      this.saveIndex(idx.slice(0, Math.floor(idx.length / 2)));
      try { localStorage.setItem(this.PREFIX + id, dataUrl); return id; } catch (e3) { return null; }
    }
  },
  get(id) { try { return localStorage.getItem(this.PREFIX + id); } catch (e) { return null; } },
  del(id) { try { localStorage.removeItem(this.PREFIX + id); } catch (e) { } this.saveIndex(this.index().filter(x => x.id !== id)); },
  async compress(file, maxSide, quality) {
    maxSide = maxSide || 480; quality = quality || 0.72;
    const dataUrl = await new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => rej(fr.error);
      fr.readAsDataURL(file);
    });
    return await new Promise(res => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        const k = Math.min(1, maxSide / Math.max(w, h));
        w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        try { res(cv.toDataURL('image/jpeg', quality)); } catch (e) { res(dataUrl); }
      };
      img.onerror = () => res(dataUrl);
      img.src = dataUrl;
    });
  }
};
