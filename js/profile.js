// Profil sayfası: üye kartı, takip, konular, rozet vitrini, profil ayarları, yönetici paneli
import { api } from './api.js';
import { SITE } from './config.js';
import { esc, format, avatar, toast, errMsg, safeUrl, compressImage, $, $$ } from './util.js';
import { userCard, badgesOf, badgeIcon } from './profilecard.js';
import { topicRow, topicHead } from './views.js';
import { profilePostRow, bindProfilePostDelete } from './pages.js';


export async function profile(el, { params, query, go }) {
  const u = await api.profile(decodeURIComponent(params.name));
  if (!u) { el.innerHTML = '<div class="card"><div class="empty">Üye bulunamadı.</div></div>'; return; }
  document.title = `${u.username} — ${SITE.name}`;
  const me = api.me();
  const mine = me?.id === u.id;
  const isAdmin = me?.role === 'admin';
  const tab = query.tab || 'konular';
  const tabs = [['konular', 'Konular'], ['mesajlar', 'Profil mesajları'], ['rozetler', `Rozetler (${badgesOf(u).length})`]];
  if (mine) tabs.push(['ayarlar', '⚙️ Profil ayarları']);
  if (isAdmin) tabs.push(['yonetim', '🛡️ Yönetim']);
  const following = me && !mine ? await api.isFollowing(u.id) : false;

  el.innerHTML = `<div class="prof">
    <aside class="prof-side card">${userCard(u, { open: true })}
      ${me && !mine ? `<button class="btn ${following ? '' : 'pri'}" id="followBtn" style="width:100%;margin-top:12px">${following ? '✓ Takip ediliyor' : '＋ Takip et'}</button>` : ''}
      <div class="prof-follow"><span><b>${u.follower_count || 0}</b> takipçi</span><span><b>${u.following_count || 0}</b> takip</span></div>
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

  const box = $('#ptab', el);
  if (tab === 'rozetler') return badgeShowcase(box, u);
  if (tab === 'ayarlar' && mine) { go('#/account/detaylar'); return; }
  if (tab === 'yonetim' && isAdmin) return adminPanel(box, u, go);
  if (tab === 'mesajlar') return profileWall(box, u);
  const { items } = await api.topics({ authorId: u.id, sort: 'new' });
  box.innerHTML = items.length ? topicHead() + items.map((t) => topicRow(t)).join('') : '<div class="empty">Henüz konu açmamış.</div>';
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
async function adminPanel(box, u, go) {
  const all = await api.badges();
  const have = new Set(badgesOf(u).map((b) => b.id));
  box.innerHTML = `<form class="card-b" id="af">
    <div class="grid2">
      <div class="field"><label>Kullanıcı adı</label><input id="aName" value="${esc(u.username)}" pattern="[A-Za-z0-9_.\\-]{3,24}" required></div>
      <div class="field"><label>Rol</label><select id="aRole">${[['member', 'Üye'], ['mod', 'Moderatör'], ['admin', 'Yönetici']].map(([k, l]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    </div>
    <label class="row sm" style="gap:8px;margin-bottom:16px"><input type="checkbox" id="aVer" ${u.verified ? 'checked' : ''}> Mavi onay tiki (doğrulanmış hesap)</label>
    <h3 class="sec">Rozetler</h3><p class="hint">İşaretle / kaldır. Otomatik rozetler şartı sağlanınca yeniden verilir.</p>
    <div class="bpick">${all.map((b) => `<label class="bp ${have.has(b.id) ? 'on' : ''}"><input type="checkbox" value="${esc(b.id)}" ${have.has(b.id) ? 'checked' : ''}>${badgeIcon(b, 'sm')}<span>${esc(b.name)}</span></label>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn pri">Değişiklikleri kaydet</button></div></form>`;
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
