// Çok dilli arayüz: metinler src/i18n/locales/<dil>/<bölüm>.ts dosyalarındadır.
// Türkçe kaynak dildir ve pakete gömülüdür; diğer diller seçildiğinde ayrı parça olarak yüklenir.
// Anahtar biçimi: "<bölüm>.<anahtar>", örneğin t('settings.title').
//
// Metin söz dizimi:
//   {ad}                          → değişken (t(..., { ad: 'x' }))
//   {n, plural, one {# kalem} other {# kalem}}  → sayıya göre biçim (Intl.PluralRules; # = sayı)
//   <b>..</b> <strong> <em> <i> <u> <code> <kbd> <sub> <sup> <br/>  → yalnız rich() ile biçimlenir
//   <ad>..</ad>                   → rich() ile verilen yuvaya (slots.ad) gider
import { createElement, Fragment, useSyncExternalStore, type ReactNode } from 'react';

export type Lang = 'tr' | 'en' | 'zh' | 'hi' | 'es' | 'fr' | 'ar' | 'bn' | 'pt' | 'ru' | 'ur' | 'id' | 'de' | 'ja' | 'ko';

export interface LanguageInfo {
  code: Lang;
  /** Dilin kendi dilindeki adı */
  native: string;
  /** Türkçe adı */
  turkish: string;
  /** Intl biçimlendirme yereli */
  locale: string;
  dir: 'ltr' | 'rtl';
}

/** En çok konuşulan diller (Türkçe kaynak dil) */
export const LANGUAGES: LanguageInfo[] = [
  { code: 'tr', native: 'Türkçe', turkish: 'Türkçe', locale: 'tr-TR', dir: 'ltr' },
  { code: 'en', native: 'English', turkish: 'İngilizce', locale: 'en-US', dir: 'ltr' },
  { code: 'zh', native: '中文（简体）', turkish: 'Çince', locale: 'zh-CN', dir: 'ltr' },
  { code: 'hi', native: 'हिन्दी', turkish: 'Hintçe', locale: 'hi-IN', dir: 'ltr' },
  { code: 'es', native: 'Español', turkish: 'İspanyolca', locale: 'es-ES', dir: 'ltr' },
  { code: 'fr', native: 'Français', turkish: 'Fransızca', locale: 'fr-FR', dir: 'ltr' },
  { code: 'ar', native: 'العربية', turkish: 'Arapça', locale: 'ar', dir: 'rtl' },
  { code: 'bn', native: 'বাংলা', turkish: 'Bengalce', locale: 'bn-BD', dir: 'ltr' },
  { code: 'pt', native: 'Português', turkish: 'Portekizce', locale: 'pt-BR', dir: 'ltr' },
  { code: 'ru', native: 'Русский', turkish: 'Rusça', locale: 'ru-RU', dir: 'ltr' },
  { code: 'ur', native: 'اردو', turkish: 'Urduca', locale: 'ur-PK', dir: 'rtl' },
  { code: 'id', native: 'Bahasa Indonesia', turkish: 'Endonezce', locale: 'id-ID', dir: 'ltr' },
  { code: 'de', native: 'Deutsch', turkish: 'Almanca', locale: 'de-DE', dir: 'ltr' },
  { code: 'ja', native: '日本語', turkish: 'Japonca', locale: 'ja-JP', dir: 'ltr' },
  { code: 'ko', native: '한국어', turkish: 'Korece', locale: 'ko-KR', dir: 'ltr' },
];

export const LANG_CODES = LANGUAGES.map((l) => l.code);
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANG_CODES as string[]).includes(v);
export const languageInfo = (l: Lang): LanguageInfo => LANGUAGES.find((x) => x.code === l) ?? LANGUAGES[0];

export type Dict = Record<string, string>;

/** Türkçe metinler: bölüm adı → { anahtar → metin } */
const TR_MODULES = import.meta.glob<Dict>('./locales/tr/*.ts', { eager: true, import: 'default' });

function flatten(mods: Record<string, Dict>): Dict {
  const out: Dict = {};
  for (const [path, d] of Object.entries(mods)) {
    const ns = path.split('/').pop()!.replace(/\.ts$/, '');
    if (ns === 'index') continue;
    for (const [k, v] of Object.entries(d)) out[`${ns}.${k}`] = v;
  }
  return out;
}

export const TR_DICT: Dict = flatten(TR_MODULES);

/** Diğer diller: her dil tek bir parça olarak (locales/<dil>/index.ts) istenince yüklenir. */
const LOADERS = import.meta.glob<Record<string, Dict>>('./locales/*/index.ts', { import: 'default' });

let lang: Lang = 'tr';
let dict: Dict = TR_DICT;
const cache = new Map<Lang, Dict>([['tr', TR_DICT]]);
const listeners = new Set<() => void>();

export async function loadDictionary(l: Lang): Promise<Dict> {
  const hit = cache.get(l);
  if (hit) return hit;
  const loader = LOADERS[`./locales/${l}/index.ts`];
  if (!loader) return TR_DICT;
  const d = flatten(await loader());
  cache.set(l, d);
  return d;
}

/** Dili yükler ve etkinleştirir (belge dili, yazı yönü ve dinleyiciler dahil). */
export async function setLanguage(l: Lang): Promise<void> {
  const d = await loadDictionary(isLang(l) ? l : 'tr');
  lang = isLang(l) ? l : 'tr';
  dict = d;
  pluralCache.clear();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    // Düzen her dilde soldan sağadır: Arapça ve Urducada da ekran aynalanmaz, yalnız metinler o dildedir.
    document.documentElement.dir = 'ltr';
  }
  listeners.forEach((fn) => fn());
}

export const getLang = () => lang;
/** Intl için yerel: rakamlar her dilde Latin rakamlarıdır (hesap girdileriyle tutarlı olsun diye). */
export const getLocale = () => `${languageInfo(lang).locale}-u-nu-latn`;
export const isRtl = () => languageInfo(lang).dir === 'rtl';

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const onLanguageChange = subscribe;

/** Bileşeni dil değişiminde yeniden çizer; etkin dili döndürür. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang);
}

// ---------------------------------------------------------------------------
// Metin çözümleme

export type Vars = Record<string, string | number>;

const pluralCache = new Map<string, Intl.PluralRules>();
function pluralCategory(n: number): Intl.LDMLPluralRule {
  const loc = languageInfo(lang).locale;
  let pr = pluralCache.get(loc);
  if (!pr) {
    pr = new Intl.PluralRules(loc);
    pluralCache.set(loc, pr);
  }
  return pr.select(n);
}

/** Ham metni bulur: etkin dil → Türkçe → anahtarın kendisi */
export function raw(key: string): string {
  return dict[key] ?? TR_DICT[key] ?? key;
}

export const has = (key: string) => key in TR_DICT;

/** "{...}" bloğunun kapanışını bulur (iç içe süslü parantezleri sayar). */
function matchBrace(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '{') depth++;
    else if (s[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Değişkenleri ve çoğul biçimleri yerleştirir; değerler parçalar halinde döner (ReactNode olabilir). */
function interpolate<V>(s: string, vars: Record<string, V> | undefined, toText: (v: V) => string): (string | V)[] {
  const out: (string | V)[] = [];
  let buf = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch !== '{') {
      buf += ch;
      i++;
      continue;
    }
    const end = matchBrace(s, i);
    if (end < 0) {
      buf += s.slice(i);
      break;
    }
    const body = s.slice(i + 1, end);
    const m = /^\s*([\w]+)\s*(?:,\s*plural\s*,([\s\S]*))?$/.exec(body);
    if (!m) {
      buf += s.slice(i, end + 1);
    } else if (m[2] !== undefined) {
      const v = vars?.[m[1]];
      const n = typeof v === 'number' ? v : Number(v === undefined ? NaN : toText(v));
      buf += pluralPick(m[2], n, v === undefined ? '#' : toText(v));
    } else if (vars && m[1] in vars) {
      const v = vars[m[1]];
      if (typeof v === 'string' || typeof v === 'number') buf += String(v);
      else {
        if (buf) out.push(buf);
        buf = '';
        out.push(v);
      }
    } else {
      buf += s.slice(i, end + 1);
    }
    i = end + 1;
  }
  if (buf) out.push(buf);
  return out;
}

/** "one {# kalem} other {# kalem}" içinden sayıya uyan seçeneği seçer. */
function pluralPick(options: string, n: number, shown: string): string {
  const forms = new Map<string, string>();
  let i = 0;
  while (i < options.length) {
    const m = /\s*(=\d+|zero|one|two|few|many|other)\s*\{/y;
    m.lastIndex = i;
    const r = m.exec(options);
    if (!r) break;
    const open = m.lastIndex - 1;
    const end = matchBrace(options, open);
    if (end < 0) break;
    forms.set(r[1], options.slice(open + 1, end));
    i = end + 1;
  }
  const exact = forms.get(`=${n}`);
  const pick = exact ?? (Number.isFinite(n) ? forms.get(pluralCategory(n)) : undefined) ?? forms.get('other') ?? '';
  return pick.replace(/#/g, shown);
}

/** Düz metin: t('settings.title'), t('scenarios.count', { n: 3 }) */
export function t(key: string, vars?: Vars): string {
  // Düz metinde biçim etiketleri kaldırılır (<b>x</b> → x, <br/> → satır sonu); değişken değerlerine dokunulmaz.
  const s = raw(key)
    .replace(/<br\s*\/?>/g, String.fromCharCode(10))
    .replace(/<\/?(b|strong|em|i|u|code|kbd|sub|sup|[a-z][\w-]*)>/g, '');
  return interpolate(s, vars, (v) => String(v)).join('');
}

// ---------------------------------------------------------------------------
// Biçimli metin (React)

const TAGS = new Set(['b', 'strong', 'em', 'i', 'u', 'code', 'kbd', 'sub', 'sup']);
export type Slot = (children: ReactNode) => ReactNode;

/**
 * Biçimli metin: <strong>, <em>... etiketleri ve React değişkenleri desteklenir.
 * rich('help.intro', { formul: <Tex .../> }, { link: (c) => <a href="...">{c}</a> })
 */
export function rich(key: string, vars?: Record<string, ReactNode>, slots?: Record<string, Slot>): ReactNode {
  const s = raw(key);
  const parts = interpolate<ReactNode>(s, vars, (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : ''));
  // Parçaları etiket ağacına çevir
  type Node = { tag: string | null; children: ReactNode[] };
  const root: Node = { tag: null, children: [] };
  const stack: Node[] = [root];
  let k = 0;
  const push = (n: ReactNode) => stack[stack.length - 1].children.push(n);
  for (const part of parts) {
    if (typeof part !== 'string') {
      push(createElement(Fragment, { key: `v${k++}` }, part));
      continue;
    }
    const re = /<(\/?)([a-z][\w-]*)\s*(\/?)>/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(part))) {
      if (m.index > last) push(part.slice(last, m.index));
      last = re.lastIndex;
      const [, closing, tag, selfClose] = m;
      if (tag === 'br') {
        push(createElement('br', { key: `br${k++}` }));
      } else if (!closing && !selfClose) {
        stack.push({ tag, children: [] });
      } else if (closing && stack.length > 1 && stack[stack.length - 1].tag === tag) {
        const node = stack.pop()!;
        const kids = node.children;
        const slot = slots?.[tag];
        if (slot) push(createElement(Fragment, { key: `s${k++}` }, slot(kids.length === 1 ? kids[0] : createElement(Fragment, null, ...kids))));
        else if (TAGS.has(tag)) push(createElement(tag, { key: `t${k++}` }, ...kids));
        else push(createElement(Fragment, { key: `f${k++}` }, ...kids));
      }
    }
    if (last < part.length) push(part.slice(last));
  }
  // Kapanmamış etiketlerin içeriği düz eklenir
  while (stack.length > 1) {
    const node = stack.pop()!;
    stack[stack.length - 1].children.push(...node.children);
  }
  return createElement(Fragment, null, ...root.children);
}
