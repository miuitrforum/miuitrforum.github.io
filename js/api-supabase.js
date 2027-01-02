import { preparePostImage } from './watermark.js';
// Supabase veri katmanı — api-demo.js ile aynı arayüzü sunar
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { SUPABASE_URL, SUPABASE_ANON_KEY, SITE } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true } });
const PS = SITE.pageSize;
const AUTHOR = 'author:profiles!topics_author_id_fkey(id,username,avatar_url,role,verified)';
const LAST = 'last:profiles!topics_last_poster_id_fkey(username,role,verified,avatar_url)';
const TOPIC_SEL = `*, ${AUTHOR}, ${LAST}, forum:forums(slug,name,icon)`;
const BADGES = 'user_badges(granted_at, badge:badges(*))';
let ignoredCache = null;
const POST_AUTHOR = `author:profiles!posts_author_id_fkey(*, profile_age, ${BADGES})`;

const RANGE_PAST_END = 'PGRST103'; // istenen sayfa son sayfadan sonra: boş sayfa döndür
const ok = ({ data, error, count }) => {
  if (error?.code === RANGE_PAST_END) return Object.assign([], { data: [], count: 0 });
  if (error) throw error;
  return count === undefined || count === null ? data : { data, count };
};
const range = (page) => [(page - 1) * PS, page * PS - 1];
const likeSafe = (s) => String(s).replace(/[%_,()]/g, ' ').trim();
/** Kullanıcı adını birebir aramak için: _ ve % joker karakter olmasın */
const ilikeExact = (s) => String(s).replace(/[\\%_]/g, '\\$&');

let me = null;
const authCbs = [];
/** Oturumdaki kullanıcının profilini yükler; ağ hatasında eldeki profili korur (kullanıcı çıkış yapmış görünmesin) */
async function loadMe(user) {
  if (!user) { me = null; return null; }
  const [prof, priv] = await Promise.all([
    sb.from('profiles').select('*, profile_age').eq('id', user.id).maybeSingle(),
    sb.from('profile_private').select('birth_date').eq('id', user.id).maybeSingle(),
  ]);
  if (prof.error) {
    if (me?.id === user.id) return me;
    throw prof.error;
  }
  const birth = priv.error ? (me?.birth_date ?? null) : (priv.data?.birth_date || null);
  me = prof.data ? { ...prof.data, birth_date: birth } : null;
  return me;
}

/** Doğum tarihi ayrı (gizli) tabloda tutulur; profil güncellemesinden ayırıp oraya yazar */
async function splitBirth(userId, patch) {
  if (!('birth_date' in patch)) return patch;
  const { birth_date: birth, ...rest } = patch;
  if (birth) await sb.from('profile_private').upsert({ id: userId, birth_date: birth }).then(ok);
  return rest;
}

/** Üst forumların altına alt forumları yerleştirir; sayıları ve son konuyu üst foruma toplar */
export function groupForums(cats, forums) {
  const kids = (id) => forums.filter((x) => x.parent_id === id);
  const later = (a, b) => (!a ? b : !b ? a : (a.last_post_at > b.last_post_at ? a : b));
  return cats.map((c) => ({
    ...c,
    forums: forums.filter((f) => f.category_id === c.id && !f.parent_id).map((f) => {
      const subs = kids(f.id);
      return {
        ...f, subs,
        topic_count: subs.reduce((n, x) => n + x.topic_count, f.topic_count),
        post_count: subs.reduce((n, x) => n + x.post_count, f.post_count),
        last: subs.reduce((l, x) => later(l, x.last), f.last),
      };
    }),
  })).filter((c) => c.forums.length);
}

/** Bölümlere son konularını ekler */
async function withLast(forums) {
  const ids = forums.map((f) => f.last_topic_id).filter(Boolean);
  if (!ids.length) return forums.map((f) => ({ ...f, last: null }));
  const lasts = await sb.from('topics').select(`id,title,prefix,last_post_at,${LAST}`).in('id', ids).then(ok);
  const byId = new Map(lasts.map((t) => [t.id, t]));
  return forums.map((f) => ({ ...f, last: byId.get(f.last_topic_id) || null }));
}

let pageInfo = {};
let trackPage = () => {};

export const api = {
  mode: 'supabase',
  me: () => me,

  async init() {
    // Şifre sıfırlama bağlantısından gelindiyse yeni şifre ekranına yönlendir
    const recovery = /type=recovery/.test(location.hash + location.search);
    const { data } = await sb.auth.getSession();
    if (recovery) setTimeout(() => { location.hash = '#/reset'; }, 0);
    const m = await loadMe(data.session?.user);
    if (m) sb.rpc('award_auto_badges', { uid: m.id }).then(() => {});
    return m;
  },
  onAuth(cb) {
    authCbs.push(cb);
    // Callback içinde Supabase çağrısı await edilirse auth kilidi kilitlenir (supabase-js bilinen sorun);
    // bu yüzden işi bir sonraki tura erteliyoruz.
    sb.auth.onAuthStateChange((ev, session) => {
      // Sekmeye dönünce/token yenilenince sayfa yeniden çizilmesin (yarım yazılan mesaj kaybolmasın)
      if (ev === 'INITIAL_SESSION' || ev === 'TOKEN_REFRESHED') return;
      if (ev === 'SIGNED_IN' && me && session?.user?.id === me.id) return;
      setTimeout(async () => {
        try {
          cb(await loadMe(session?.user));
          if (ev === 'PASSWORD_RECOVERY') location.hash = '#/reset';
        } catch (e) { console.warn('Oturum yenilenemedi:', e); }
      }, 0);
    });
  },
  async signUp({ email, password, username, fullName }) {
    const { data: taken } = await sb.from('profiles').select('id').ilike('username', ilikeExact(username)).maybeSingle();
    if (taken) throw new Error('Bu kullanıcı adı alınmış.');
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: { data: { username, full_name: fullName }, emailRedirectTo: location.origin + location.pathname },
    });
    if (error) throw error;
    return { needsConfirm: !data.session };
  },
  async signIn({ email, password }) {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async signOut() { await sb.auth.signOut(); },
  async resetPassword(email) {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw error;
  },

  async categories() {
    const [cats, forums] = await Promise.all([
      sb.from('categories').select('*').order('sort').then(ok),
      sb.from('forums').select('*').order('sort').then(ok),
    ]);
    return groupForums(cats, await withLast(forums));
  },
  /** Yalnızca kategori adları (gezinme izi için) */
  async categoryList() { return sb.from('categories').select('id,name,sort').order('sort').then(ok); },
  async forum(slug) {
    const f = await sb.from('forums').select('*').eq('slug', slug).maybeSingle().then(ok);
    if (!f) return null;
    const [subs, parent] = await Promise.all([
      sb.from('forums').select('*').eq('parent_id', f.id).order('sort').then(ok).then(withLast),
      f.parent_id ? sb.from('forums').select('slug,name,icon').eq('id', f.parent_id).maybeSingle().then(ok) : null,
    ]);
    return { ...f, subs, parent };
  },
  async forumList() {
    return sb.from('forums').select('id,slug,name,icon,is_rom,staff_only,category_id,parent_id').order('category_id').order('sort').then(ok);
  },

  /** @param {{forumId?:number, sort?:string, page?:number, rom?:boolean, q?:string, tag?:string, device?:string, authorId?:string}} o */
  async topics(o = {}) {
    const page = o.page || 1;
    let q = sb.from('topics').select(TOPIC_SEL, { count: 'exact' });
    if (o.forumId) q = q.eq('forum_id', o.forumId);
    if (o.authorId) q = q.eq('author_id', o.authorId);
    if (o.rom) q = q.not('rom', 'is', null);
    if (o.device) q = q.ilike('rom->>device', `%${likeSafe(o.device)}%`);
    if (o.tag) q = q.contains('tags', [o.tag]);
    if (o.q) q = q.ilike('title', `%${likeSafe(o.q)}%`);
    if (o.forumId) q = q.order('pinned', { ascending: false });
    const col = { new: 'created_at', likes: 'like_count', views: 'views', replies: 'reply_count' }[o.sort] || 'last_post_at';
    q = q.order(col, { ascending: false }).range(...range(page));
    const { data, count } = ok(await q);
    return { items: data, total: count || 0 };
  },
  async topic(id) {
    return sb.from('topics').select(TOPIC_SEL).eq('id', id).maybeSingle().then(ok);
  },
  addView(id) { sb.rpc('add_view', { tid: id }).then(() => {}); },

  async posts(topicId, page = 1) {
    const { data, count } = ok(
      await sb.from('posts').select(`*, ${POST_AUTHOR}`, { count: 'exact' })
        .eq('topic_id', topicId).order('id').range(...range(page)),
    );
    let liked = new Set();
    if (me && data.length) {
      const rows = await sb.from('likes').select('post_id').eq('user_id', me.id).in('post_id', data.map((p) => p.id)).then(ok);
      liked = new Set(rows.map((r) => r.post_id));
    }
    return { items: data.map((p) => ({ ...p, liked: liked.has(p.id) })), total: count || 0 };
  },

  async createTopic({ forumId, title, prefix, tags, rom, body }) {
    const t = await sb.from('topics')
      .insert({ forum_id: forumId, author_id: me.id, title, prefix: prefix || null, tags, rom: rom || null })
      .select('id').single().then(ok);
    try {
      await sb.from('posts').insert({ topic_id: t.id, author_id: me.id, body }).then(ok);
    } catch (e) {
      await sb.from('topics').delete().eq('id', t.id);
      throw e;
    }
    return t.id;
  },
  async updateTopic(id, patch) { await sb.from('topics').update(patch).eq('id', id).then(ok); },
  async deleteTopic(id) { await sb.from('topics').delete().eq('id', id).then(ok); },

  async reply(topicId, body) {
    await sb.from('posts').insert({ topic_id: topicId, author_id: me.id, body }).then(ok);
    const { count } = await sb.from('posts').select('id', { count: 'exact', head: true }).eq('topic_id', topicId);
    return Math.max(1, Math.ceil((count || 1) / PS));
  },
  async editPost(id, body) { await sb.from('posts').update({ body }).eq('id', id).then(ok); },
  async deletePost(id) { await sb.from('posts').delete().eq('id', id).then(ok); },
  async toggleLike(postId, liked) {
    const r = liked
      ? await sb.from('likes').delete().eq('post_id', postId).eq('user_id', me.id)
      : await sb.from('likes').insert({ post_id: postId, user_id: me.id });
    ok(r);
  },

  async profile(username) {
    const p = await sb.from('profiles').select(`*, profile_age, ${BADGES}`).ilike('username', ilikeExact(username)).maybeSingle().then(ok);
    return p && me && p.id === me.id ? { ...p, birth_date: me.birth_date } : p;
  },
  async badges() { return sb.from('badges').select('*').order('sort').then(ok); },
  async setBadge(userId, badgeId, on) {
    const r = on
      ? await sb.from('user_badges').upsert({ user_id: userId, badge_id: badgeId })
      : await sb.from('user_badges').delete().eq('user_id', userId).eq('badge_id', badgeId);
    ok(r);
  },
  async adminUpdateProfile(userId, patch) {
    const rest = await splitBirth(userId, patch);
    return sb.from('profiles').update(rest).eq('id', userId).select('*, profile_age').single().then(ok);
  },
  async sanction(target, kind, days = 0, reason = null) {
    ok(await sb.rpc('admin_sanction', { target, kind, days, reason }));
  },
  async isFollowing(userId) {
    if (!me) return false;
    const { data } = await sb.from('follows').select('follower_id').eq('follower_id', me.id).eq('following_id', userId).maybeSingle();
    return Boolean(data);
  },
  /** Bugünkü girişi seriye işler, üyenin serisini döndürür */
  async touchStreak() { return (await sb.rpc('touch_streak').then(ok))[0]; },
  async streakBoard() { return sb.rpc('streak_board').then(ok); },
  /** Üyeye el sallar; bugün ilk kezse true */
  async wave(userId) { return sb.rpc('wave_to', { target: userId }).then(ok); },
  async waveBoard() { return sb.rpc('wave_board').then(ok); },
  async follow(userId, on) {
    const r = on
      ? await sb.from('follows').insert({ follower_id: me.id, following_id: userId })
      : await sb.from('follows').delete().eq('follower_id', me.id).eq('following_id', userId);
    ok(r);
  },
  async updateProfile(patch) {
    const rest = await splitBirth(me.id, patch);
    const row = await sb.from('profiles').update(rest).eq('id', me.id).select('*, profile_age').single().then(ok);
    me = (await loadMe({ id: row.id })) || row;
    await sb.rpc('award_auto_badges', { uid: me.id }); // takım / sosyal kimlik görevleri
    authCbs.forEach((cb) => cb(me));
    return me;
  },
  async authEmail() { const { data } = await sb.auth.getUser(); return data.user?.email || ''; },
  /** FMKOS panelinden taşınan hesap mı, adını değiştirebilir mi (yalnız kendi satırı okunur) */
  async fmkosUye() {
    if (!me) return null;
    const { data, error } = await sb.from('fmkos_uye').select('prime, bizden, ad_degisti').eq('user_id', me.id).maybeSingle();
    return error ? null : data;
  },
  /** Panelden taşınan hesabın otomatik kullanıcı adını bir kez değiştirir */
  async fmkosAdDegistir(yeni) {
    const { data, error } = await sb.rpc('fmkos_ad_degistir', { p_yeni: yeni });
    if (error) throw error;
    const { data: s } = await sb.auth.getSession();
    await loadMe(s.session?.user);
    return data;
  },
  /** E-posta veya şifre değiştirir (e-posta değişikliği onay postası gerektirir) */
  async updateAuth(attrs) { const { error } = await sb.auth.updateUser(attrs); if (error) throw error; },
  async following() {
    const rows = await sb.from('follows').select('created_at, user:profiles!follows_following_id_fkey(username,avatar_url,role,verified,post_count)')
      .eq('follower_id', me.id).order('created_at', { ascending: false }).then(ok);
    return rows.map((r) => ({ ...r.user, since: r.created_at }));
  },
  /** Sıkıştırılmış profil resmini Storage'a yükler, herkese açık adresini döndürür */
  async uploadAvatar(raw) {
    const blob = raw;
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${me.id}/avatar.${ext}`;
    const { error } = await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: blob.type, cacheControl: '3600' });
    if (error) throw error;
    return `${sb.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
  },
  /** Konu/cevap görseli: küçültülmüş ve filigranlı olarak yükler, herkese açık adresini döndürür */
  async uploadPostImage(file) {
    if (!me) throw new Error('Görsel eklemek için giriş yapmalısın.');
    const blob = await preparePostImage(file);
    const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/gif': 'gif' }[blob.type] || 'webp';
    const path = `${me.id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from('post-images').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
    if (error) throw error;
    return sb.storage.from('post-images').getPublicUrl(path).data.publicUrl;
  },
  /** Çevrimiçi listesinde "şu an nerede" bilgisi */
  setPage(info) { pageInfo = info; trackPage(); },
  async members(page = 1, sort = 'posts') {
    const { data, count } = ok(await sb.from('profiles').select('*, profile_age', { count: 'exact' }).eq('is_editor', false)
      .order(sort === 'new' ? 'created_at' : 'post_count', { ascending: false }).range(...range(page)));
    return { items: data, total: count || 0 };
  },
  /** Yönetim paneli kullanıcı seçici için tüm kullanıcı adları */
  async allUsernames() {
    const rows = await sb.from('profiles').select('username').order('username').limit(5000).then(ok);
    return rows.map((r) => r.username);
  },
  async stats() { return sb.rpc('forum_stats').then(ok); },
  /** Yalnızca yönetici: ziyaretçi toplamları */
  async visitReport(days) { return sb.rpc('visit_report', { days }).then(ok); },
  /** Profil mesajları: profileId verilirse o profilin duvarı, yoksa sitedeki en yenileri */
  async profilePosts({ profileId, limit = 30 } = {}) {
    let q = sb.from('profile_posts')
      .select('*, author:profiles!profile_posts_author_id_fkey(id, username, avatar_url, role, verified), profile:profiles!profile_posts_profile_id_fkey(id, username)')
      .order('created_at', { ascending: false }).limit(limit);
    if (profileId) q = q.eq('profile_id', profileId);
    return q.then(ok);
  },
  async addProfilePost(profileId, body) {
    if (!me) throw new Error('Giriş yapmalısın.');
    await sb.from('profile_posts').insert({ profile_id: profileId, author_id: me.id, body }).then(ok);
  },
  async deleteProfilePost(id) { await sb.from('profile_posts').delete().eq('id', id).then(ok); },

  async chatHistory() {
    const rows = await sb.from('chat_messages').select('*, author:profiles(username,avatar_url,role,verified)')
      .order('id', { ascending: false }).limit(60).then(ok);
    return rows.reverse();
  },
  async chatSend(body) { await sb.from('chat_messages').insert({ author_id: me.id, body }).then(ok); },
  async chatDelete(id) { await sb.from('chat_messages').delete().eq('id', id).then(ok); },
  chatSubscribe(onMsg, onDelete) {
    const cache = {};
    const ch = sb.channel('chat')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, async ({ new: m }) => {
        cache[m.author_id] ??= await sb.from('profiles').select('username,avatar_url,role,verified').eq('id', m.author_id).single().then(ok);
        onMsg({ ...m, author: cache[m.author_id] });
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages' }, ({ old }) => onDelete(old.id))
      .subscribe();
    return () => sb.removeChannel(ch);
  },

  /** Özel mesajlar: son mesaja göre sohbet listesi */
  async dmConversations() {
    if (!me) return [];
    const U = 'username,avatar_url,role,verified';
    const rows = await sb.from('direct_messages')
      .select(`*, sender:profiles!direct_messages_sender_id_fkey(id,${U}), recipient:profiles!direct_messages_recipient_id_fkey(id,${U})`)
      .or(`sender_id.eq.${me.id},recipient_id.eq.${me.id}`)
      .order('id', { ascending: false }).limit(500).then(ok);
    const map = new Map();
    for (const m of rows) {
      const other = m.sender_id === me.id ? m.recipient : m.sender;
      if (!other) continue;
      const c = map.get(other.id) || { user: other, last: m, unread: 0 };
      if (m.recipient_id === me.id && !m.read_at) c.unread++;
      map.set(other.id, c);
    }
    return [...map.values()];
  },
  async dmThread(otherId) {
    const rows = await sb.from('direct_messages').select('*')
      .or(`and(sender_id.eq.${me.id},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${me.id})`)
      .order('id', { ascending: false }).limit(200).then(ok);
    return rows.reverse();
  },
  async dmSend(recipientId, body) {
    return sb.from('direct_messages').insert({ sender_id: me.id, recipient_id: recipientId, body }).select().single().then(ok);
  },
  async dmMarkRead(otherId) { if (me) await sb.rpc('mark_dm_read', { other: otherId }); },
  async dmUnread() {
    if (!me) return 0;
    const { count } = await sb.from('direct_messages').select('id', { count: 'exact', head: true })
      .eq('recipient_id', me.id).is('read_at', null);
    return count || 0;
  },
  /** Bana gelen ve benim gönderdiğim yeni mesajlar anlık olarak */
  dmSubscribe(onMsg) {
    if (!me) return () => {};
    const ch = sb.channel(`dm-${me.id}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `recipient_id=eq.${me.id}` }, ({ new: m }) => onMsg(m))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `sender_id=eq.${me.id}` }, ({ new: m }) => onMsg(m))
      .subscribe();
    return () => sb.removeChannel(ch);
  },
  async userById(id) {
    return sb.from('profiles').select('id,username,avatar_url,role,verified').eq('id', id).maybeSingle().then(ok);
  },

  /** Çevrimiçi üyeler (Realtime Presence) */
  presence(onChange) {
    const key = me?.id || `guest-${Math.random().toString(36).slice(2)}`;
    const ch = sb.channel('online', { config: { presence: { key } } });
    const base = me && me.show_online !== false ? { username: me.username, role: me.role, avatar_url: me.avatar_url, verified: me.verified } : {};
    let ready = false;
    const track = () => { if (ready) ch.track({ ...base, ...pageInfo, at: Date.now() }); };
    ch.on('presence', { event: 'sync' }, () => {
      const all = Object.values(ch.presenceState()).map((v) => v[0]);
      const users = all.filter((u) => u.username);
      onChange({ users, guests: all.length - users.length, all });
    }).subscribe((s) => { if (s === 'SUBSCRIBED') { ready = true; track(); } });
    trackPage = track;
    return () => { trackPage = () => {}; sb.removeChannel(ch); };
  },

  async notifications() {
    if (!me) return [];
    return sb.from('notifications')
      .select('*, actor:profiles!notifications_actor_id_fkey(username), topic:topics(id,title)')
      .eq('user_id', me.id).order('id', { ascending: false }).limit(30).then(ok);
  },
  async markRead() {
    if (me) await sb.rpc('mark_notifications_read');
  },
  /** Hesap sekmeleri için tüm bildirimler; kind verilirse yalnızca o tür (ör. 'like') */
  async notificationsAll(kind = null) {
    if (!me) return [];
    let q = sb.from('notifications')
      .select('*, actor:profiles!notifications_actor_id_fkey(username,avatar_url,role,verified), topic:topics(id,title)')
      .eq('user_id', me.id).order('id', { ascending: false }).limit(100);
    if (kind) q = q.eq('kind', kind);
    return q.then(ok);
  },
  async bookmarks() {
    if (!me) return [];
    const rows = await sb.from('bookmarks').select(`created_at, topic:topics(${TOPIC_SEL})`).eq('user_id', me.id)
      .order('created_at', { ascending: false }).then(ok);
    return rows.filter((r) => r.topic).map((r) => ({ ...r.topic, saved_at: r.created_at }));
  },
  async isBookmarked(topicId) {
    if (!me) return false;
    const { data } = await sb.from('bookmarks').select('topic_id').eq('user_id', me.id).eq('topic_id', topicId).maybeSingle();
    return Boolean(data);
  },
  async setBookmark(topicId, on) {
    ok(on ? await sb.from('bookmarks').upsert({ user_id: me.id, topic_id: topicId })
      : await sb.from('bookmarks').delete().eq('user_id', me.id).eq('topic_id', topicId));
  },
  async ignores() {
    if (!me) return [];
    const rows = await sb.from('ignores').select('created_at, user:profiles!ignores_ignored_id_fkey(id,username,avatar_url,role,verified)')
      .eq('user_id', me.id).order('created_at', { ascending: false }).then(ok);
    return rows.filter((r) => r.user).map((r) => ({ ...r.user, since: r.created_at }));
  },
  async setIgnore(userId, on) {
    ok(on ? await sb.from('ignores').upsert({ user_id: me.id, ignored_id: userId })
      : await sb.from('ignores').delete().eq('user_id', me.id).eq('ignored_id', userId));
    ignoredCache = null;
  },
  /** Yok sayılan üye kimlikleri (önbellekli) */
  async ignoredIds() {
    if (!me) return new Set();
    if (!ignoredCache) {
      const rows = await sb.from('ignores').select('ignored_id').eq('user_id', me.id).then(ok);
      ignoredCache = new Set(rows.map((r) => r.ignored_id));
    }
    return ignoredCache;
  },
};
