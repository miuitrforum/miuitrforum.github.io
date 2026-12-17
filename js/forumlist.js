// Forum listesi sayfaları: ana sayfa, kategori ve bölüm (alt bölümleriyle)
import { canShareRom, FMKOS } from './featured.js';
import { api } from './api.js';
import { SITE } from './config.js';
import { icon } from './icons.js';
import { forumTree, crumbs, forumIcon, isFmkos, fmkosMemberForum, FMKOS_SLUG } from './forumtree.js';
import { prefixTag, skeleton, notFound, topicList, apkNotice } from './views.js';
import { esc, ago, num, avatar, userLink, errMsg, $, $$ } from './util.js';

const LATEST_COUNT = 10;
const COLLAPSE_KEY = 'kapaliKategoriler';

// ---------- Bölüm satırı ----------
const subLinks = (subs) => (subs?.length
  ? `<ul class="n-subs">${subs.map((x) => `<li><a href="#/f/${esc(x.slug)}" title="${esc(x.name)}">${forumIcon(x, 14)}<span>${esc(x.name)}</span></a></li>`).join('')}</ul>` : '');

const userHref = (u) => `#/u/${encodeURIComponent(u?.username || '')}`;

const lastPost = (t) => (t
  ? `<a class="n-av" href="${userHref(t.last)}" tabindex="-1" aria-hidden="true">${avatar(t.last, 36)}</a>
    <div class="n-lt"><a class="t" href="#/t/${t.id}" title="${esc(t.title)}">${prefixTag(t.prefix)}<span class="t-tx">${esc(t.title)}</span></a>
      <div class="n-lm">${ago(t.last_post_at)} · ${userLink(t.last)}</div></div>`
  : '<span class="muted sm">Henüz konu yok</span>');

const forumRow = (f) => `<div class="node${f.slug === FMKOS_SLUG ? ' fk-row' : ''}">
    <span class="n-ico" aria-hidden="true">${forumIcon(f)}</span>
    <div class="n-main"><h3><a class="f-name" href="#/f/${esc(f.slug)}">${esc(f.name)}</a></h3>
      ${f.description ? `<p class="n-desc">${esc(f.description)}</p>` : ''}${subLinks(f.subs)}</div>
    <dl class="n-stats"><div><dt>Konular</dt><dd>${num(f.topic_count)}</dd></div><div><dt>Mesajlar</dt><dd>${num(f.post_count)}</dd></div></dl>
    <div class="n-last">${lastPost(f.last)}</div>
  </div>`;

// ---------- Kategori kutusu (açılıp kapanır, tercih tarayıcıda saklanır) ----------
function collapsedSet() {
  try { return new Set(JSON.parse(localStorage.getItem(COLLAPSE_KEY)) || []); } catch { return new Set(); }
}
const categoryBox = (c, closed) => `<section class="card cat${closed ? ' closed' : ''}" data-cat="${c.id}">
    <div class="card-h"><h2><a href="#/c/${c.id}">${esc(c.name)}</a></h2>
      <button type="button" class="cat-tg" aria-expanded="${!closed}" aria-label="${esc(c.name)} kategorisini aç veya kapat">${icon('chevron', 18)}</button></div>
    <div class="cat-b">${c.forums.map(forumRow).join('')}</div></section>`;

function bindCollapse(el) {
  $$('.cat-tg', el).forEach((b) => b.addEventListener('click', () => {
    const box = b.closest('.cat');
    const closed = box.classList.toggle('closed');
    b.setAttribute('aria-expanded', String(!closed));
    const rest = [...collapsedSet()].filter((id) => id !== box.dataset.cat);
    try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify(closed ? [...rest, box.dataset.cat] : rest)); } catch { /* gizli mod: tercih saklanmaz */ }
  }));
}

// ---------- FMKOS Prime özel alanı ----------
const deviceStrip = () => `<div class="fk-strip">${FMKOS.devices.map((d) => `<a href="#/t/${d.topic}"><img src="${esc(d.img)}" alt="" loading="lazy">
    <span><b>${esc(d.name)}</b><small>${esc(d.code)} · ${esc(d.os)}</small></span></a>`).join('')}</div>`;
const fmkosZone = (f) => `<section class="card fk-zone">${forumRow(f)}${deviceStrip()}</section>`;

// ---------- Ana sayfa ----------
const LATEST_TABS = [['latest', 'Yeni mesajlar', 'chat'], ['new', 'Yeni konular', 'folder'], ['replies', 'En çok cevap', 'reply'], ['views', 'En çok görüntülenen', 'eye']];
const latestRow = (t) => `<div class="lrow"><a class="l-av" href="${userHref(t.author)}" tabindex="-1" aria-hidden="true">${avatar(t.author, 22)}</a>
    <a class="t" href="#/t/${t.id}" title="${esc(t.title)}">${prefixTag(t.prefix)}<span class="t-tx">${esc(t.title)}</span></a>
    <span class="l-n" title="Cevap">${icon('reply', 13)} ${num(t.reply_count)}</span><span class="l-d">${ago(t.last_post_at)}</span><span class="l-u">${userLink(t.last)}</span></div>`;

function bindLatest(box) {
  const list = $('.l-list', box);
  let requested = '';
  const load = async (sort) => {
    requested = sort;
    $$('[data-sort]', box).forEach((b) => {
      const on = b.dataset.sort === sort;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on));
    });
    list.setAttribute('aria-busy', 'true');
    let html;
    try {
      const { items } = await api.topics({ sort, page: 1 });
      html = items.slice(0, LATEST_COUNT).map(latestRow).join('') || '<div class="empty">Henüz konu yok.</div>';
    } catch (err) { html = `<div class="empty">Konular yüklenemedi: ${esc(errMsg(err))}</div>`; }
    if (requested !== sort) return; // bu arada başka sekmeye geçildi
    list.innerHTML = html;
    list.removeAttribute('aria-busy');
  };
  $$('[data-sort]', box).forEach((b) => b.addEventListener('click', () => load(b.dataset.sort)));
  return load('latest');
}

export async function home(el) {
  el.innerHTML = `<div class="page-h"><h1>Xiaomi, HyperOS ve Custom ROM Forumu</h1>
      <div class="row"><a class="btn" href="#/new-posts">${icon('bolt', 14)} Yeni mesajlar</a><a class="btn pri" href="#/new">${icon('edit', 14)} Konu aç</a></div></div>
    <section class="card latest"><div class="l-tabs" role="tablist">${LATEST_TABS.map(([k, l, i]) => `<button type="button" role="tab" data-sort="${k}">${icon(i, 14)} ${l}</button>`).join('')}</div>
      <div class="l-list">${'<div class="skel"></div>'.repeat(4)}</div></section>
    <div id="cats">${skeleton(8)}</div>`;
  const latest = bindLatest($('.latest', el));
  await drawCategories(el);
  await latest;
}

/** Forumlar sayfası: yalnızca bölüm listesi */
export async function forums(el) {
  document.title = `Forumlar — ${SITE.name}`;
  el.innerHTML = `<div class="page-h"><div><h1>Forumlar</h1><p>Tüm bölümler ve alt bölümler</p></div><a class="btn pri" href="#/new">${icon('edit', 14)} Konu aç</a></div>
    <div id="cats">${skeleton(8)}</div>`;
  await drawCategories(el);
}

async function drawCategories(el) {
  const cats = await api.categories();
  const fmkos = cats.flatMap((c) => c.forums).find((f) => f.slug === FMKOS_SLUG);
  const rest = cats.map((c) => ({ ...c, forums: c.forums.filter((f) => f.slug !== FMKOS_SLUG) })).filter((c) => c.forums.length);
  const closed = collapsedSet();
  $('#cats', el).innerHTML = (fmkos ? fmkosZone(fmkos) : '') + rest.map((c) => categoryBox(c, closed.has(String(c.id)))).join('');
  bindCollapse(el);
}

// ---------- Kategori ----------
export async function category(el, { params }) {
  el.innerHTML = skeleton();
  const cat = (await api.categories()).find((c) => c.id === +params.id);
  if (!cat) return notFound(el, 'Kategori');
  document.title = `${cat.name} — ${SITE.name}`;
  el.innerHTML = `<nav class="bc" aria-label="Gezinme izi"><ol><li><a href="#/">Ana sayfa</a></li></ol></nav>
    <div class="page-h"><h1>${esc(cat.name)}</h1></div><section class="card">${cat.forums.map(forumRow).join('')}</section>`;
}

// ---------- Bölüm ----------
function newTopicButton(f, tree) {
  if (!f.staff_only || canShareRom()) return `<a class="btn pri" href="#/new?f=${esc(f.slug)}">${icon('edit', 14)} Konu aç</a>`;
  const open = f.slug === FMKOS_SLUG ? fmkosMemberForum(tree) : null;
  return open ? `<a class="btn pri" href="#/new?f=${esc(open.slug)}">${icon('edit', 14)} FMKOS konusu aç</a>`
    : `<span class="pill-lock">${icon('lock', 13)} Yalnızca yönetim konu açabilir</span>`;
}

export async function forum(el, { params, query }) {
  el.innerHTML = skeleton();
  const [f, tree] = await Promise.all([api.forum(params.slug), forumTree()]);
  if (!f) return notFound(el, 'Bölüm');
  document.title = `${f.name} — ${SITE.name}`;
  const special = isFmkos(tree, f.slug);
  el.innerHTML = `${crumbs(tree, f.slug)}
    <div class="page-h"><div><h1>${esc(f.name)}</h1>${f.description ? `<p>${esc(f.description)}</p>` : ''}</div>${newTopicButton(f, tree)}</div>
    ${apkNotice(f.slug, true)}
    ${special ? `<section class="card fk-zone">${deviceStrip()}<p class="fk-rule">Bu alan yalnızca FMKOS Prime içindir. Başka ROM'larla ilgili konular kendi bölümüne taşınır.</p></section>` : ''}
    ${f.subs?.length ? `<section class="card">${f.subs.map(forumRow).join('')}</section>` : ''}
    <div id="list"${special ? ' class="fk-topics"' : ''}>${skeleton()}</div>`;
  await topicList($('#list', el), { forumId: f.id, sort: query.sort, page: +query.p || 1 }, `#/f/${f.slug}`);
}
