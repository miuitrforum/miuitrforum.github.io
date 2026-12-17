// Forum ağacı: kategori > bölüm > alt bölüm yolu, gezinme izi (breadcrumb) ve bölüm simgeleri
import { api } from './api.js';
import { icon } from './icons.js';
import { esc } from './util.js';

export const FMKOS_SLUG = 'fmkos-prime';
const TREE_TTL_MS = 5 * 60_000;
let cached = null;

/** Kategoriler ve tüm bölümler (kısa süre önbellekte); hata olursa sonraki çağrı yeniden dener */
export function forumTree() {
  if (cached && Date.now() - cached.at < TREE_TTL_MS) return cached.promise;
  const promise = Promise.all([api.categoryList(), api.forumList()]).then(([cats, forums]) => ({ cats, forums }));
  const entry = { at: Date.now(), promise };
  cached = entry;
  promise.catch(() => { if (cached === entry) cached = null; });
  return promise;
}

/** Bir bölümün kategorisi ve üst bölümü */
export function pathOf({ cats, forums }, slug) {
  const forum = forums.find((f) => f.slug === slug) || null;
  const parent = forum?.parent_id ? forums.find((f) => f.id === forum.parent_id) || null : null;
  const cat = forum ? cats.find((c) => c.id === forum.category_id) || null : null;
  return { cat, parent, forum };
}

/** Bölüm FMKOS Prime alanında mı (kendisi veya alt bölümü)? */
export function isFmkos(tree, slug) {
  const { forum, parent } = pathOf(tree, slug);
  return forum?.slug === FMKOS_SLUG || parent?.slug === FMKOS_SLUG;
}

/** Üyenin FMKOS Prime içinde konu açabildiği ilk alt bölüm */
export function fmkosMemberForum({ forums }) {
  const root = forums.find((f) => f.slug === FMKOS_SLUG);
  return (root && forums.find((f) => f.parent_id === root.id && !f.staff_only)) || null;
}

/** Kategori başına [bölüm, alt bölümler…] sırasıyla düz liste */
export function forumGroups({ cats, forums }) {
  return cats.map((cat) => ({
    cat,
    forums: forums.filter((f) => f.category_id === cat.id && !f.parent_id)
      .flatMap((f) => [f, ...forums.filter((x) => x.parent_id === f.id)]),
  })).filter((g) => g.forums.length);
}

const link = (href, label) => `<li><a href="${href}">${esc(label)}</a></li>`;

/** Ana sayfa › Kategori › Bölüm › Alt bölüm. withForum: bölümün kendisi de bağlantı olsun (konu sayfası) */
export function crumbs(tree, slug, { withForum = false, bottom = false } = {}) {
  const { cat, parent, forum } = pathOf(tree, slug);
  const items = [link('#/', 'Ana sayfa')];
  // Kategoriyle aynı adlı bölümde (FMKOS Prime) ad iki kez yazılmaz
  const sameName = cat && cat.name === (parent || forum)?.name && (parent || withForum);
  if (cat && !sameName) items.push(link(`#/c/${cat.id}`, cat.name));
  if (parent) items.push(link(`#/f/${parent.slug}`, parent.name));
  if (withForum && forum) items.push(link(`#/f/${forum.slug}`, forum.name));
  return `<nav class="bc${bottom ? ' bc-b' : ''}" aria-label="Gezinme izi"><ol>${items.join('')}</ol></nav>`;
}

const ICONS = {
  duyurular: 'megaphone', haberler: 'news', rehberler: 'book', yardim: 'help', tamir: 'wrench', sohbet: 'chat', 'cop-kutusu': 'trash',
  'fmkos-prime': 'trophy', 'fmkos-yardim': 'help', 'fmkos-deneyim': 'chat', 'diger-rom': 'rom',
  'china-rom': 'flag', 'global-rom': 'globe', 'china-beta': 'flask', 'china-dev': 'code', 'china-stabil': 'check',
  'xiaomi-pad': 'tablet', 'poco-pad': 'tablet', 'redmi-pad': 'tablet', 'xiaomi-giyilebilir': 'watch', 'xiaomi-buds': 'headphones', 'redmi-buds': 'headphones',
  kernel: 'cpu', recovery: 'sos', root: 'key', 'magisk-modul': 'bolt', xposed: 'bolt',
  uygulamalar: 'grid', 'pc-araclari': 'monitor', gcam: 'camera', 'apk-dosyalari': 'download',
  temalar: 'brush', animasyon: 'hourglass', 'kisisel-araclar': 'wrench', 'duvar-kagidi': 'image', 'kilit-ekrani': 'lock',
  'duzenleme-programlari': 'wrench', operatorler: 'signal', 'gelistirme-anlatimlar': 'book', 'duzenleme-talimatlari': 'list',
  diller: 'globe', modlar: 'bolt', programlar: 'monitor',
};
/** Adı listede olmayan bölümler kategorisine göre simge alır */
const CATEGORY_ICONS = { 2: 'rom', 3: 'rom', 4: 'phone', 5: 'sos', 6: 'grid', 7: 'signal', 8: 'brush' };
export const forumIcon = (f, size = 26) => icon(ICONS[f.slug] || CATEGORY_ICONS[f.category_id] || 'chat', size);
