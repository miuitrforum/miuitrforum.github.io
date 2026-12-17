// Profil sayfası: üye kartı, takip, konular, rozet vitrini, profil ayarları, yönetici paneli
import { api } from './api.js';
import { SITE, FOUNDER_ID } from './config.js';
import { esc, format, avatar, toast, errMsg, safeUrl, compressImage, $, $$ } from './util.js';
import { userCard, badgesOf, badgeIcon } from './profilecard.js';
import { topicRow } from './views.js';
import { bindWave } from './catalog.js';
import { profilePostRow, bindProfilePostDelete } from './pages.js';


export async function profile(el, { params, query, go }) {
  const u = await api.profile(decodeURIComponent(params.name));
  if (!u) { el.innerHTML = '<div class="card"><div class="empty">Üye bulunamadı.</div></div>'; return; }
  document.title = `${u.username} — ${SITE.name}`;
  const me = api.me();
  const mine = me?.id === u.id;
  const isFounder = me?.id === FOUNDER_ID;
  const tab = query.tab || 'konular';
  const tabs = [['konular', 'Konular'], ['mesajlar', 'Profil mesajları'], ['rozetler', `Rozetler (${badgesOf(u).length})`]];
  if (mine) tabs.push(['ayarlar', '⚙️ Profil ayarları']);
  if (isFounder) tabs.push(['yonetim', '🛡️ Yönetim']);
  const following = me && !mine ? await api.isFollowing(u.id) : false;
  const ignoring = me && !mine ? (await api.ignoredIds()).has(u.id) : false;

  el.innerHTML = `<div class="prof">
    <aside class="prof-side card">${userCard(u)}
      ${me && !mine ? `<button class="btn ${following ? '' : 'pri'}" id="followBtn" style="width:100%;margin-top:12px">${following ? '✓ Takip ediliyor' : '＋ Takip et'}</button>
        ${u.is_editor ? '' : `<button class="btn" id="waveBtn" style="width:100%;margin-top:6px">👋 El salla</button>
        <a class="btn dm-btn" href="#/messages/${encodeURIComponent(u.username)}" style="width:100%;margin-top:6px;justify-content:center">✉️ Mesaj gönder</a>`}
        <button class="btn sm ghost" id="ignBtn" style="width:100%;margin-top:6px">${ignoring ? '✓ Yok sayılıyor — kaldır' : '🚫 Yok say'}</button>` : ''}
      ${mine || u.show_follows !== false ? `<div class="prof-follow"><span><b>${u.follower_count || 0}</b> takipçi</span><span><b>${u.following_count || 0}</b> takip</span></div>` : ''}
    </aside>
    <section class="prof-main">
      ${u.bio ? `<div class="card"><div class="card-b p-body">${format(u.bio)}</div></div>` : ''}
      <div class="card"><div class="tabs">${tabs.map(([k, l]) => `<a class="${k === tab ? 'on' : ''}" href="#/u/${encodeURIComponent(u.username)}?tab=${k}">${l}</a>`).join('')}</div>
      <div id="ptab"><div class="skel"></div></div></div>
    </section></div>`;

  $('#followBtn', el)?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await api.follow(u.id, !following); go(location.hash, true); } catch (err) { toast(errMsg(err), 'err'); e.target.disabled = false; }
  });

  bindWave($('#waveBtn', el), u);

  $('#ignBtn', el)?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await api.setIgnore(u.id, !ignoring); toast(ignoring ? 'Yok sayma kaldırıldı' : 'Üye yok sayıldı'); go(location.hash, true); } catch (err) { toast(errMsg(err), 'err'); e.target.disabled = false; }
  });

  const box = $('#ptab', el);
  if (tab === 'rozetler') return badgeShowcase(box, u);
  if (tab === 'ayarlar' && mine) { go('#/account/detaylar'); return; }
  if (tab === 'yonetim' && isFounder) return adminPanel(box, u, go);
  if (tab === 'mesajlar') return profileWall(box, u);
  const { items } = await api.topics({ authorId: u.id, sort: 'new' });
  box.innerHTML = items.length ? items.map((t) => topicRow(t)).join('') : '<div class="empty">Henüz konu açmamış.</div>';
}

// ---------- Profil mesajları (duvar) ----------
const PP_MAX = 1000;
async function profileWall(box, u) {
  const me = api.me();
  const list = await api.profilePosts({ profileId: u.id, limit: 50 });
  box.innerHTML = `${me ? `<form class="card-b pp-form"><textarea maxlength="${PP_MAX}" rows="3" placeholder="${esc(u.username)} için bir profil mesajı yaz…" required></textarea>
      <div style="text-align:right;margin-top:8px"><button class="btn pri sm">Gönder</button></div></form>`
      : '<div class="card-b hint"><a href="#/login">Giriş yap</a> ve profil mesajı bırak.</div>'}
    <div class="pp-list">${list.map((p) => profilePostRow(p)).join('') || '<div class="empty">Henüz profil mesajı yok.</div>'}</div>`;
  const reload = () => profileWall(box, u);
  bindProfilePostDelete(box, reload);
  const form = $('.pp-form', box);
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ta = $('textarea', form);
    const body = ta.value.trim();
    if (!body) return;
    const btn = $('button', form); btn.disabled = true;
    try { await api.addProfilePost(u.id, body); toast('Mesaj gönderildi'); reload(); } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });
}

// ---------- Rozet vitrini ----------
async function badgeShowcase(box, u) {
  const all = await api.badges();
  const have = new Set(badgesOf(u).map((b) => b.id));
  const card = (b) => `<div class="bcard ${have.has(b.id) ? 'on' : 'off'}">${badgeIcon(b, 'lg')}
    <div><b>${esc(b.name)}</b><div class="hint">${esc(b.description || '')}</div>
    ${b.task ? `<div class="btask ${have.has(b.id) ? 'done' : ''}">${have.has(b.id) ? '✅ Görev tamamlandı' : `🎯 Görev: ${esc(b.task)}`}${b.auto_rule || have.has(b.id) ? '' : ' <span class="muted">(yönetici onayı)</span>'}</div>` : ''}</div></div>`;
  const earned = all.filter((b) => have.has(b.id));
  const locked = all.filter((b) => !have.has(b.id));
  box.innerHTML = `<div class="card-b">
    <h3 class="sec">Kazanılan rozetler</h3><div class="bgrid">${earned.map(card).join('') || '<span class="muted">Henüz rozet yok.</span>'}</div>
    <h3 class="sec">Kazanılabilecek rozetler</h3><p class="hint">Otomatik rozetler mesaj, konu, beğeni ve takipçi sayısına göre kendiliğinden verilir. Diğerlerini yöneticiler verir.</p>
    <div class="bgrid">${locked.map(card).join('')}</div></div>`;
}

// ---------- Profil ayarları ----------
function settings(box, u, go) {
  box.innerHTML = `<form class="card-b" id="pf">
    <div class="av-edit"><span id="avPrev">${avatar(u, 96)}</span><div>
      <label class="btn" for="avFile">📷 Profil resmi seç</label>
      <input id="avFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
      ${u.avatar_url ? '<button type="button" class="btn ghost" id="avDel">Resmi kaldır</button>' : ''}
      <p class="hint">Otomatik olarak kare kırpılır ve 256×256 boyutuna sıkıştırılır.</p></div></div>
    <div class="field"><label>Kişisel yazı <span class="hint">(adının altında görünür, en fazla 60 karakter)</span></label>
      <input id="pTitle" maxlength="60" value="${esc(u.title || '')}" placeholder="ör. çαlışαn hαtα чαpαr"></div>
    <div class="grid2">
      <div class="field"><label>Konum</label><input id="pLoc" maxlength="40" value="${esc(u.location || '')}" placeholder="İzmir"></div>
      <div class="field"><label>İnternet sitesi</label><input id="pWeb" maxlength="120" value="${esc(u.website || '')}" placeholder="miuitr.info"></div>
      <div class="field"><label>Doğum tarihi <span class="hint">(yalnızca yaşın gösterilir)</span></label><input id="pBirth" type="date" value="${esc(u.birth_date || '')}" max="${new Date().toISOString().slice(0, 10)}"></div>
    </div>
    <div class="field"><label>Cihazların <span class="hint">(her satıra bir cihaz, en fazla 8)</span></label>
      <textarea id="pDev" style="min-height:110px" placeholder="Xiaomi 14 (Houji)&#10;Redmi Note 13 Pro (Emerald)">${esc((u.devices || []).join('\n'))}</textarea></div>
    <div class="field"><label>Hakkında</label><textarea id="pBio" maxlength="300" style="min-height:80px">${esc(u.bio || '')}</textarea></div>
    <div class="row" style="justify-content:flex-end"><button class="btn pri">Kaydet</button></div></form>`;

  let blob = null; let remove = false;
  $('#avFile', box).addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      blob = await compressImage(f); remove = false;
      $('#avPrev', box).innerHTML = `<img class="av" style="--s:96px" src="${URL.createObjectURL(blob)}" alt="">`;
      toast(`Resim hazır (${Math.max(1, Math.round(blob.size / 1024))} KB). Kaydet'e bas.`);
    } catch (err) { toast(errMsg(err), 'err'); }
  });
  $('#avDel', box)?.addEventListener('click', () => { remove = true; blob = null; $('#avPrev', box).innerHTML = avatar({ username: u.username }, 96); });

  $('#pf', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try {
      const v = (id) => $(id, box).value.trim();
      const web = v('#pWeb');
      if (web && !safeUrl(/^https?:/i.test(web) ? web : `https://${web}`)) throw new Error('İnternet sitesi geçersiz.');
      const patch = {
        title: v('#pTitle') || null, location: v('#pLoc') || null, website: web || null,
        birth_date: v('#pBirth') || null, bio: v('#pBio') || null,
        devices: v('#pDev').split('\n').map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 8),
      };
      if (blob) patch.avatar_url = await api.uploadAvatar(blob);
      else if (remove) patch.avatar_url = null;
      await api.updateProfile(patch);
      toast('Profil güncellendi');
      go(`#/u/${encodeURIComponent(u.username)}`, true);
    } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });
}

// ---------- Yönetici paneli ----------
const active = (d) => Boolean(d) && (d === 'infinity' || new Date(d) > new Date());
const untilText = (d) => (d === 'infinity' || new Date(d).getFullYear() > 9000 ? 'süresiz'
  : new Date(d).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }));

function sanctionBox(u) {
  if (u.id === FOUNDER_ID) return '<h3 class="sec">Kısıtlamalar</h3><p class="hint">Site kurucusuna kısıtlama uygulanamaz.</p>';
  const st = [active(u.banned_until) ? `🟥 Banlı — bitiş: ${untilText(u.banned_until)}` : '',
    active(u.muted_until) ? `🟨 Susturuldu — bitiş: ${untilText(u.muted_until)}` : ''].filter(Boolean);
  return `<div id="sx"><h3 class="sec">Kısıtlamalar (sustur / banla)</h3>
    <p class="hint">Kırmızı kart: forumdan uzaklaştırır (hiçbir işlem yapamaz). Sarı kart: susturur (konu, yorum, sohbet, profil mesajı yazamaz).</p>
    <p><b>Durum:</b> ${st.length ? st.map(esc).join(' · ') : '✅ Temiz'}${u.sanction_reason && st.length ? ` <small>(Sebep: ${esc(u.sanction_reason)})</small>` : ''}</p>
    <div class="grid2">
      <div class="field"><label>Süre</label><select id="sxDays">${[[1, '1 gün'], [3, '3 gün'], [7, '7 gün'], [30, '30 gün'], [0, 'Süresiz']].map(([v, l]) => `<option value="${v}" ${v === 7 ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Sebep</label><input id="sxWhy" class="input" maxlength="300" placeholder="Kural ihlali…"></div>
    </div>
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <button type="button" class="btn" data-sx="ban" style="background:#dc2626;color:#fff">🟥 Kırmızı kart (banla)</button>
      <button type="button" class="btn" data-sx="mute" style="background:#eab308;color:#111">🟨 Sarı kart (sustur)</button>
      ${active(u.banned_until) ? '<button type="button" class="btn" data-sx="unban">Banı kaldır</button>' : ''}
      ${active(u.muted_until) ? '<button type="button" class="btn" data-sx="unmute">Susturmayı kaldır</button>' : ''}
    </div></div>`;
}

function bindSanction(box, u, go) {
  $$('[data-sx]', box).forEach((b) => b.addEventListener('click', async () => {
    const kind = b.dataset.sx;
    const msg = { ban: 'banlamak', mute: 'susturmak', unban: 'banını kaldırmak', unmute: 'susturmasını kaldırmak' }[kind];
    if (!confirm(`${u.username} kullanıcısını ${msg} istiyor musun?`)) return;
    b.disabled = true;
    try {
      await api.sanction(u.id, kind, Number($('#sxDays', box).value), $('#sxWhy', box).value.trim() || null);
      toast('Yaptırım güncellendi');
      go(`#/u/${encodeURIComponent(u.username)}?tab=yonetim`, true);
    } catch (err) { toast(errMsg(err), 'err'); b.disabled = false; }
  }));
}

async function adminPanel(box, u, go) {
  const all = await api.badges();
  const have = new Set(badgesOf(u).map((b) => b.id));
  const names = await api.allUsernames().catch(() => []);
  box.innerHTML = `<div class="card-b adm-pick">
    <div class="field"><label>Kullanıcı seç</label>
      <div class="row" style="gap:8px"><input id="aPick" class="input" list="aUsers" placeholder="Kullanıcı adı yaz veya listeden seç…" autocomplete="off">
      <button type="button" class="btn pri" id="aGo">Aç</button></div>
      <datalist id="aUsers">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <p class="hint">Sitedeki ${names.length} üye. Şu an yönetilen: <b>${esc(u.username)}</b></p></div></div>
    <form class="card-b" id="af">
    <h3 class="sec">Rol ve hesap</h3>
    <div class="grid2">
      <div class="field"><label>Kullanıcı adını değiştir</label><input id="aName" value="${esc(u.username)}" pattern="[A-Za-z0-9_.\\-]{3,24}" required></div>
      <div class="field"><label>Rol</label><select id="aRole">${[['member', 'Üye'], ['mod', 'Moderatör'], ['admin', 'Yönetici']].map(([k, l]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    </div>
    <label class="row sm" style="gap:8px;margin-bottom:16px"><input type="checkbox" id="aVer" ${u.verified ? 'checked' : ''}> Mavi onay tiki (doğrulanmış hesap)</label>
    <h3 class="sec">Rozetler</h3><p class="hint">İşaretle / kaldır. Otomatik rozetler şartı sağlanınca yeniden verilir.</p>
    <div class="bpick">${all.map((b) => `<label class="bp ${have.has(b.id) ? 'on' : ''}"><input type="checkbox" value="${esc(b.id)}" ${have.has(b.id) ? 'checked' : ''}>${badgeIcon(b, 'sm')}<span>${esc(b.name)}</span></label>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn pri">Değişiklikleri kaydet</button></div></form>
    <div class="card-b">${sanctionBox(u)}</div>`;
  const open = () => {
    const n = $('#aPick', box).value.trim();
    if (!n) return;
    if (!names.includes(n)) { toast('Bu kullanıcı adı bulunamadı.', 'err'); return; }
    go(`#/u/${encodeURIComponent(n)}?tab=yonetim`);
  };
  $('#aGo', box).addEventListener('click', open);
  $('#aPick', box).addEventListener('change', open);
  $('#aPick', box).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); open(); } });
  bindSanction(box, u, go);
  $$('.bp input', box).forEach((i) => i.addEventListener('change', () => i.closest('.bp').classList.toggle('on', i.checked)));

  $('#af', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try {
      const name = $('#aName', box).value.trim();
      const updated = await api.adminUpdateProfile(u.id, { username: name, role: $('#aRole', box).value, verified: $('#aVer', box).checked });
      const jobs = $$('.bp input', box).filter((i) => i.checked !== have.has(i.value)).map((i) => api.setBadge(u.id, i.value, i.checked));
      await Promise.all(jobs);
      toast('Üye güncellendi');
      go(`#/u/${encodeURIComponent(updated.username)}?tab=yonetim`, true);
    } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });
}
