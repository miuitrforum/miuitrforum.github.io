import { preparePostImage } from './watermark.js';
// DEMO veri katmanı: Supabase ayarlanmadan önce siteyi denemek için (veriler yalnızca bu tarayıcıda)
import { SITE } from './config.js';

const KEY = 'miuitr_demo';
const PS = SITE.pageSize;
const now = () => new Date().toISOString();
const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();

const CATS = [[1, 'Genel'], [2, "Özel ROM'lar"], [3, 'Orijinal Yazılımlar'], [4, 'Cihazlar'], [5, 'Kernel, Recovery & Root'], [6, 'Uygulamalar & Kişiselleştirme']]
  .map(([id, name]) => ({ id, name, sort: id }));
const FORUMS = [
  [1, 'duyurular', 'Duyurular', 'Forum haberleri ve resmi duyurular', '📢'],
  [1, 'haberler', 'Haberler', 'Xiaomi, HyperOS ve Android dünyasından haberler', '📰'],
  [1, 'rehberler', 'Rehberler', 'Adım adım anlatımlar: bootloader, flash, yedekleme', '📘'],
  [1, 'yardim', 'Yardım & Sorun Giderme', 'Takıldığın yeri sor, topluluk cevaplasın', '🛟'],
  [1, 'sohbet', 'Sohbet', 'Konu dışı muhabbet, tanışma, gündem', '☕'],
  [2, 'hyperos-mod', "HyperOS Mod ROM'lar", "HyperOS tabanlı modlanmış ROM'lar", '🚀', true],
  [2, 'xiaomi-eu', 'Xiaomi.eu', 'Xiaomi.eu ROM paylaşımları ve tartışmaları', '🇪🇺', true],
  [2, 'aosp', "AOSP & Custom ROM'lar", 'LineageOS, crDroid, PixelOS, Evolution X…', '🤖', true],
  [3, 'global-rom', "Global ROM'lar", "Resmi Global / EEA / TR fastboot & recovery ROM'ları", '🌍', true],
  [3, 'china-rom', "Çin ROM'ları", "Resmi Çin Stabil / Beta ROM'ları", '🇨🇳', true],
  [4, 'xiaomi', 'Xiaomi Serisi', 'Xiaomi cihazlarına özel konular', '📱'],
  [4, 'redmi', 'Redmi Serisi', 'Redmi ve Redmi Note cihazları', '📱'],
  [4, 'poco', 'Poco Serisi', 'Poco F, X, M, C serisi', '📱'],
  [4, 'diger-markalar', 'Diğer Markalar', 'Samsung, Oppo, Realme, Huawei…', '📲'],
  [5, 'kernel', 'Kernel', 'Özel çekirdekler', '⚙️'],
  [5, 'recovery', 'Recovery', 'TWRP, OrangeFox ve diğerleri', '🧰', true],
  [5, 'root', 'Root & Modüller', 'Magisk, KernelSU, LSPosed modülleri', '🔓'],
  [6, 'uygulamalar', 'Uygulamalar', 'Android ve PC araçları, Google Kamera', '🧩'],
  [6, 'temalar', 'Temalar & Duvar Kağıtları', 'Temalar, ikonlar, fontlar, animasyonlar', '🎨'],
].map(([category_id, slug, name, description, icon, is_rom = false], i) => ({ id: i + 1, category_id, slug, name, description, icon, is_rom, sort: i }));

function seed() {
  const users = [
    { id: 'u1', username: 'Yonetici', role: 'admin', device: 'Xiaomi 14', bio: 'Forumun kurucusu.', created_at: hoursAgo(900) },
    { id: 'u2', username: 'RomUstasi', role: 'mod', device: 'Poco F6', bio: 'ROM derlerim.', created_at: hoursAgo(500) },
    { id: 'u3', username: 'redmici', role: 'member', device: 'Redmi Note 13 Pro', created_at: hoursAgo(40) },
  ].map((u) => ({ avatar_url: '', bio: '', ...u, email: `${u.username.toLowerCase()}@demo`, password: 'demo1234' }));
  const T = [
    [1, 'u1', 'MIUITR Forum yayında! Kurallar ve rehber', 'Duyuru', [], null, true, 'Hoş geldiniz! 👋\n\n**Kurallar:**\n- Saygılı olun\n- ROM paylaşırken kaynak ve değişiklik listesi ekleyin\n- Yasadışı / ücretli içerik paylaşmayın'],
    [6, 'u2', 'HyperOS 2.0 Mod — Poco F6 (peridot) Stabil', 'ROM', ['poco-f6', 'hyperos2'], { device: 'Poco F6 (peridot)', version: 'OS2.0.6.0.VNPMIXM', android: '15', size: '6.2 GB', url: 'https://example.com/peridot-mod.zip', mirror: '' }, false, '**Özellikler:**\n- Debloat\n- Türkçe tam çeviri\n- Gelişmiş ayarlar\n\n```\nfastboot flashing unlock\n```'],
    [9, 'u1', 'Redmi Note 13 Pro 4G Global Stabil ROM', 'Global', ['redmi-note-13-pro'], { device: 'Redmi Note 13 Pro 4G (emerald)', version: 'OS1.0.9.0.UNFMIXM', android: '14', size: '5.8 GB', url: 'https://example.com/emerald-global.tgz', mirror: 'https://example.org/mirror' }, false, 'Resmi fastboot ROM. Kurulum için Mi Flash Tool kullanın.'],
    [4, 'u3', 'Bootloader kilidi açtıktan sonra bankacılık uygulaması açılmıyor', 'Soru', ['root', 'play-integrity'], null, false, 'Merhaba, Play Integrity testi geçmiyor. Ne yapmam lazım?'],
    [5, 'u3', 'Herkese selam, yeni üyeyim 🙂', 'Sohbet', [], null, false, 'Redmi Note 13 Pro kullanıyorum, ROM denemeye başlayacağım.'],
  ];
  const topics = []; const posts = [];
  T.forEach(([forum_id, author_id, title, prefix, tags, rom, pinned, body], i) => {
    const id = i + 1; const at = hoursAgo(60 - i * 11);
    topics.push({ id, forum_id, author_id, title, prefix, tags, rom, pinned, locked: false, views: 40 + i * 37, reply_count: 0, like_count: 0, created_at: at, last_post_at: at, last_poster_id: author_id });
    posts.push({ id, topic_id: id, author_id, body, like_count: 0, created_at: at, edited_at: null });
  });
  const rp = [[4, 'u2', "Magisk + **Play Integrity Fix** modülünü kur, sonra DenyList'e banka uygulamasını ekle."], [5, 'u1', 'Hoş geldin! Önce rehberler bölümüne göz at 👍'], [2, 'u3', 'Teşekkürler, sorunsuz çalışıyor!']];
  rp.forEach(([topic_id, author_id, body], i) => {
    const at = hoursAgo(5 - i);
    posts.push({ id: posts.length + 1, topic_id, author_id, body, like_count: 0, created_at: at, edited_at: null });
    Object.assign(topics.find((t) => t.id === topic_id), { reply_count: 1, last_post_at: at, last_poster_id: author_id });
  });
  const chat = [['u2', 'Selam millet, yeni F6 build yükledim'], ['u3', 'Hemen deniyorum 🔥']]
    .map(([author_id, body], i) => ({ id: i + 1, author_id, body, created_at: hoursAgo(2 - i) }));
  return { users, topics, posts, likes: [], chat, notifs: [], session: null };
}

let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const listeners = { auth: [], chat: [] };

const user = (id) => db.users.find((u) => u.id === id);
const pub = (u) => (u ? { id: u.id, username: u.username, avatar_url: u.avatar_url, role: u.role, device: u.device, bio: u.bio, created_at: u.created_at, post_count: db.posts.filter((p) => p.author_id === u.id).length, like_count: db.likes.filter((l) => db.posts.find((p) => p.id === l.post_id)?.author_id === u.id).length } : null);
const forumOf = (id) => FORUMS.find((f) => f.id === id);
const hydrate = (t) => ({ ...t, author: pub(user(t.author_id)), last: pub(user(t.last_poster_id)), forum: forumOf(t.forum_id) });
const page = (arr, p = 1) => ({ items: arr.slice((p - 1) * PS, p * PS), total: arr.length });
const mustMe = () => { const m = api.me(); if (!m) throw new Error('Giriş yapmalısın.'); return m; };
const isMod = () => ['mod', 'admin'].includes(api.me()?.role);
const wait = (v) => new Promise((r) => setTimeout(() => r(v), 60));
const nextId = (arr) => arr.reduce((m, x) => Math.max(m, x.id), 0) + 1;
const notify = (uid, kind, topic_id) => { const m = api.me(); if (uid !== m.id) db.notifs.push({ id: nextId(db.notifs), user_id: uid, actor_id: m.id, topic_id, kind, read: false, created_at: now() }); };

export const api = {
  mode: 'demo',
  me: () => pub(user(db.session)),
  async init() { return wait(this.me()); },
  onAuth(cb) { listeners.auth.push(cb); },
  _emit() { save(); listeners.auth.forEach((cb) => cb(this.me())); },

  async signUp({ email, password, username }) {
    if (db.users.some((u) => u.email === email)) throw new Error('Bu e-posta zaten kayıtlı.');
    if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) throw new Error('Bu kullanıcı adı alınmış.');
    const u = { id: `u${Date.now()}`, username, email, password, role: 'member', avatar_url: '', bio: '', device: '', created_at: now() };
    db.users.push(u); db.session = u.id; this._emit();
    return { needsConfirm: false };
  },
  async signIn({ email, password }) {
    const u = db.users.find((x) => x.email === email && x.password === password);
    if (!u) throw new Error('Invalid login');
    db.session = u.id; this._emit();
  },
  async signOut() { db.session = null; this._emit(); },
  async resetPassword() { throw new Error('Demo modda şifre sıfırlama yok.'); },

  async categories() {
    return wait(CATS.map((c) => ({
      ...c,
      forums: FORUMS.filter((f) => f.category_id === c.id).map((f) => {
        const ts = db.topics.filter((t) => t.forum_id === f.id);
        const last = [...ts].sort((a, b) => b.last_post_at.localeCompare(a.last_post_at))[0];
        return { ...f, topic_count: ts.length, post_count: db.posts.filter((p) => ts.some((t) => t.id === p.topic_id)).length, last: last ? hydrate(last) : null };
      }),
    })));
  },
  async forum(slug) { return wait(FORUMS.find((f) => f.slug === slug) || null); },
  async categoryList() { return wait(CATS); },
  async forumList() { return wait(FORUMS); },

  async topics(o = {}) {
    let ts = db.topics.slice();
    if (o.forumId) ts = ts.filter((t) => t.forum_id === o.forumId);
    if (o.authorId) ts = ts.filter((t) => t.author_id === o.authorId);
    if (o.rom) ts = ts.filter((t) => t.rom);
    if (o.device) ts = ts.filter((t) => t.rom?.device.toLowerCase().includes(o.device.toLowerCase()));
    if (o.tag) ts = ts.filter((t) => t.tags.includes(o.tag));
    if (o.q) ts = ts.filter((t) => t.title.toLocaleLowerCase('tr').includes(o.q.toLocaleLowerCase('tr')));
    const col = { new: 'created_at', likes: 'like_count', views: 'views', replies: 'reply_count' }[o.sort] || 'last_post_at';
    ts.sort((a, b) => (o.forumId ? b.pinned - a.pinned : 0) || (typeof a[col] === 'string' ? b[col].localeCompare(a[col]) : b[col] - a[col]));
    const r = page(ts, o.page);
    return wait({ ...r, items: r.items.map(hydrate) });
  },
  async topic(id) { const t = db.topics.find((x) => x.id === id); return wait(t ? hydrate(t) : null); },
  addView(id) { const t = db.topics.find((x) => x.id === id); if (t) { t.views++; save(); } },

  async posts(topicId, p = 1) {
    const mine = this.me()?.id;
    const r = page(db.posts.filter((x) => x.topic_id === topicId), p);
    return wait({ ...r, items: r.items.map((x) => ({ ...x, author: pub(user(x.author_id)), liked: db.likes.some((l) => l.post_id === x.id && l.user_id === mine) })) });
  },

  async createTopic({ forumId, title, prefix, tags, rom, body }) {
    const m = mustMe(); const id = nextId(db.topics); const at = now();
    db.topics.push({ id, forum_id: forumId, author_id: m.id, title, prefix, tags, rom, pinned: false, locked: false, views: 0, reply_count: 0, like_count: 0, created_at: at, last_post_at: at, last_poster_id: m.id });
    db.posts.push({ id: nextId(db.posts), topic_id: id, author_id: m.id, body, like_count: 0, created_at: at, edited_at: null });
    save(); return wait(id);
  },
  async updateTopic(id, patch) {
    const t = db.topics.find((x) => x.id === id);
    if (!isMod() && t.author_id !== this.me()?.id) throw new Error('Yetkin yok.');
    Object.assign(t, patch); save();
  },
  async deleteTopic(id) {
    if (!isMod()) throw new Error('Yetkin yok.');
    db.topics = db.topics.filter((t) => t.id !== id); db.posts = db.posts.filter((p) => p.topic_id !== id); save();
  },
  async reply(topicId, body) {
    const m = mustMe(); const t = db.topics.find((x) => x.id === topicId);
    if (t.locked && !isMod()) throw new Error('Konu kilitli');
    db.posts.push({ id: nextId(db.posts), topic_id: topicId, author_id: m.id, body, like_count: 0, created_at: now(), edited_at: null });
    Object.assign(t, { reply_count: t.reply_count + 1, last_post_at: now(), last_poster_id: m.id });
    notify(t.author_id, 'reply', topicId); save();
    return Math.ceil(db.posts.filter((p) => p.topic_id === topicId).length / PS);
  },
  async editPost(id, body) { Object.assign(db.posts.find((p) => p.id === id), { body, edited_at: now() }); save(); },
  async deletePost(id) { db.posts = db.posts.filter((p) => p.id !== id); save(); },
  async toggleLike(postId, liked) {
    const m = mustMe(); const p = db.posts.find((x) => x.id === postId); const t = db.topics.find((x) => x.id === p.topic_id);
    if (liked) db.likes = db.likes.filter((l) => !(l.post_id === postId && l.user_id === m.id));
    else { db.likes.push({ post_id: postId, user_id: m.id }); notify(p.author_id, 'like', p.topic_id); }
    const d = liked ? -1 : 1; p.like_count += d; t.like_count += d; save();
  },

  async profile(name) { return wait(pub(db.users.find((u) => u.username.toLowerCase() === name.toLowerCase()))); },
  async updateProfile(patch) { Object.assign(user(db.session), patch); this._emit(); return this.me(); },
  async badges() { return []; },
  async setBadge() { throw new Error('Demo modda rozet verilemez.'); },
  async notificationsAll() { return []; },
  async bookmarks() { return []; },
  async isBookmarked() { return false; },
  async setBookmark() { throw new Error('Demo modda kullanılamaz.'); },
  async ignores() { return []; },
  async setIgnore() { throw new Error('Demo modda kullanılamaz.'); },
  async ignoredIds() { return new Set(); },
  async allUsernames() { return []; },
  async sanction() { throw new Error('Demo modda kullanılamaz.'); },
  async adminUpdateProfile() { throw new Error('Demo modda kullanılamaz.'); },
  async isFollowing() { return false; },
  async authEmail() { return 'yonetici@demo'; },
  async updateAuth() { throw new Error('Demo modda hesap bilgisi değiştirilemez.'); },
  async following() { return []; },
  async visitReport() { return { gunler: [{ day: '2026-12-17', ziyaretci: 12, sayfa: 40 }], kaynaklar: [{ key: 'google', n: 8 }, { key: 'telegram', n: 4 }], sayfalar: [{ key: 't:1', n: 9, title: 'Örnek konu' }, { key: 'anasayfa', n: 7 }] }; },
  async touchStreak() { return { current_days: 1, best_days: 1 }; },
  async streakBoard() { return wait(db.users.slice(0, 3).map((u, i) => ({ ...pub(u), current_days: 5 - i, best_days: 9 - i }))); },
  async wave() { return true; },
  async waveBoard() { return wait(db.users.slice(0, 2).map((u, i) => ({ ...pub(u), waves: 4 - i, people: 2 }))); },
  async follow() { throw new Error('Demo modda takip yok.'); },
  async uploadAvatar(raw) {
    const blob = raw;
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  },
  async uploadPostImage() { throw new Error('Demo modda görsel yüklenemez.'); },
  async members(p = 1, sort = 'posts') { return wait(page(db.users.map(pub).sort((a, b) => (sort === 'new' ? b.created_at.localeCompare(a.created_at) : b.post_count - a.post_count)), p)); },
  setPage() {},
  async profilePosts() { return wait([]); },
  async addProfilePost() { throw new Error('Demo modda profil mesajı yok.'); },
  async deleteProfilePost() {},
  async stats() {
    const newest = [...db.users].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    return wait({ topics: db.topics.length, posts: db.posts.length, users: db.users.length, newest: newest?.username });
  },

  async chatHistory() { return wait(db.chat.slice(-60).map((m) => ({ ...m, author: pub(user(m.author_id)) }))); },
  async chatSend(body) {
    const m = mustMe(); const msg = { id: nextId(db.chat), author_id: m.id, body, created_at: now() };
    db.chat.push(msg); save(); listeners.chat.forEach((l) => l.onMsg({ ...msg, author: m }));
  },
  async chatDelete(id) { db.chat = db.chat.filter((m) => m.id !== id); save(); listeners.chat.forEach((l) => l.onDelete(id)); },
  chatSubscribe(onMsg, onDelete) {
    const l = { onMsg, onDelete }; listeners.chat.push(l);
    return () => { listeners.chat = listeners.chat.filter((x) => x !== l); };
  },
  presence(onChange) {
    const m = this.me();
    const users = [m, pub(user('u2'))].filter(Boolean).map((u) => ({ ...u, path: '#/', title: 'Forumlar', at: Date.now() }));
    onChange({ users, guests: 3, all: [...users, { path: '#/roms', title: "ROM'lar", at: Date.now() }] });
    return () => {};
  },
  async notifications() {
    const m = this.me(); if (!m) return [];
    return wait(db.notifs.filter((n) => n.user_id === m.id).reverse().slice(0, 30)
      .map((n) => ({ ...n, actor: pub(user(n.actor_id)), topic: db.topics.find((t) => t.id === n.topic_id) })));
  },
  async markRead() { const m = this.me(); db.notifs.forEach((n) => { if (n.user_id === m?.id) n.read = true; }); save(); },
};
