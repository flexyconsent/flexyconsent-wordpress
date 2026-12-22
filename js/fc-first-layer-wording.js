/*
 * FlexyConsent — the banner wording check at Save (owner decision 2026-12-04 #4.2, re-decided 2026-12-07): does the
 * site's OWN first-layer wording promise a button the first layer does not show? One standalone file, no dependencies,
 * shipped byte for byte by the store apps (Shopify, WordPress, PrestaShop, Magento). The master copy is this file in
 * cmp-flexyconsent-web (src/main/webapp/consent/panel/js/fc-first-layer-wording.js); each app's test checks its copy
 * against it when both checkouts are present, and runs the shared cases src/test/resources/first-layer-wording-cases.json.
 *
 * Use: FcFirstLayerWording.issues({ bannerText, experiment, privacyButtonOn, rejectAllOn })
 *   bannerText      = cmpBannerText: { homeTitle?, homeDescription?, translations?: { <code>: { homeTitle?, homeDescription? } } }
 *   experiment      = cmpExperiment: { status: 'running'|'stopped', arms: [{ id: 'a', value: null }, { id: 'b', value: <text> }] };
 *                     arm B is checked only while the status is 'running'
 *   privacyButtonOn = the "Display privacy button" switch; rejectAllOn = the first-layer "Reject all" switch. A switch is
 *                     OFF only when it is false / 0 / '0' / 'false' (an unknown value checks nothing).
 *   Returns { button: [{ where, words }], reject: [{ where, words }] }: `where` = 'default.homeTitle',
 *   'default.homeDescription', '<code>.homeTitle', '<code>.homeDescription' or 'experiment'; `words` = the matched words
 *   as found in the text (tags stripped), each once. `button`: the switch is off and a text names the privacy / consent
 *   management button; `reject`: "Reject all" is off and a text speaks of rejecting / refusing.
 *
 * KEYWORDS — { <lang>: { button: [stems], reject: [stems] } } for every base banner language of tj/cui (59; the files
 * iw / in / mo / no are he / id / ro / nb, see ALIASES, regional files take their base): af ar az be bg bs ca cnr cs cy
 * da de el en es et eu fa fi fr ga gd gl gsw he hr hu id it ja ka kk ko ky lb lt lv mk ms mt nb nl nn pl ps pt ro ru sk
 * sl sr sv tk tl tr uk ur uz zh. Every stem is taken from that language's own consent catalogue (tj/cui/<lang>*.json:
 * homeRejectButton, preferencesRejectAllButton, the "refuse all" choice of homeDescription / homeChoicesNoReject, and
 * the "consent management button" sentence of homeDescription); tests/panel/first-layer-wording.test.cjs fails if a
 * stem does not occur there. A few words sites write that the catalogues do not use are added on purpose, and the test
 * lists them by name (EXTRA_STEMS): the spec's own examples English "icon" / "declin…" and Turkish "buton" / "simge" /
 * "ret" (the noun as a whole word; not "red", which Turkish shop texts use for the English colour), and Spanish "boton" /
 * Portuguese "botao" as typed without the accent.
 * Stems are NFKC, lower case, Turkish I folded (see normalize).
 *
 * Matching: tags stripped, entities decoded, NFKC + lower case + Turkish İ/I/ı folded to i. A stem matches at the START
 * of a word (so inflections match: "redded" finds "reddedebilirsiniz"); a stem ending in '$' must be the whole word
 * (Persian / Pashto "رد", Uzbek "rad", Turkmen "ret": as word starts they would find unrelated words); a stem starting
 * with '*' may also end a compound (Norwegian Bokmål "samtykkehåndteringsknappen" for "*knapp"); a stem written in
 * Han / Hiragana / Katakana / Thai (zh, ja: no spaces) matches anywhere. A text of a known language (a translations
 * code whose base language has KEYWORDS) is matched with that language's stems and English's (sites mix); a text of
 * unknown language (the default fields, the A/B arm, an unlisted code) with every language's stems of at least 4
 * letters (stems in CJK or Hangul script: 2 characters), so that short words of one language do not hit words of
 * another; there a '*' stem matches only at a word start (German "Verknappung" is no button). Words a stem finds that
 * mean something else are not counted: NOT_WORDS in any text (Swedish "knappt", "barely"; English "knapsack"),
 * UNKNOWN_NOT_WORDS in a text of unknown language, where they are ordinary words of another language (German "knapp" /
 * Danish "knap", "barely"; Tagalog "tugma", "matching" — Uzbek writes "tugmasini"; Italian "avvisa", "notifies";
 * Croatian / Bosnian "neka", "some"). The Serbian / Macedonian "Откажи" (the vendor screen's "Cancel") is left to the
 * Russian / Bulgarian "отказ…" / "откаж…": in Bulgarian and Macedonian it is also the refusal word, and a first layer
 * has no "Cancel".
 */
(function (root) {
    'use strict';
    var KEYWORDS = {
        af: { button: ['knoppie'], reject: ['weier'] },
        ar: { button: ['زر'], reject: ['رفض'] },
        az: { button: ['düymə'], reject: ['rədd'] },
        be: { button: ['кнопк'], reject: ['адхіл'] },
        bg: { button: ['бутон'], reject: ['отхвърл', 'откаж'] },
        bs: { button: ['dugm'], reject: ['odbac', 'odbij', 'odbit'] },
        ca: { button: ['botó'], reject: ['rebutj'] },
        cnr: { button: ['дугм'], reject: ['одбац', 'одбиј', 'одбит'] },
        cs: { button: ['tlačítk'], reject: ['odmít'] },
        cy: { button: ['botwm'], reject: ['gwrthod', 'wrthod'] },
        da: { button: ['knap'], reject: ['afvis'] },
        de: { button: ['schaltfläche'], reject: ['ablehn', 'abzulehn', 'abgelehnt'] },
        el: { button: ['κουμπ'], reject: ['απόρριψ', 'απορρίψ'] },
        en: { button: ['button', 'icon'], reject: ['reject', 'refus', 'declin'] },
        es: { button: ['botón', 'boton'], reject: ['rechaz'] },
        et: { button: ['nupp'], reject: ['keeldu', 'lükak', 'lükat'] },
        eu: { button: ['botoi'], reject: ['baztert', 'ukatu', 'ukatz'] },
        fa: { button: ['دکمه'], reject: ['رد$'] },
        fi: { button: ['painik'], reject: ['hylk', 'hylä'] },
        fr: { button: ['bouton'], reject: ['refus', 'rejet'] },
        ga: { button: ['gcnaipe'], reject: ['diúlt', 'dhiúlt'] },
        gd: { button: ['putan'], reject: ['diùlt', 'dhiùlt'] },
        gl: { button: ['botón'], reject: ['rexeit'] },
        gsw: { button: ['schaltfläche'], reject: ['ablehn', 'abzulehn', 'abgelehnt'] },
        he: { button: ['כפתור'], reject: ['דחה', 'לסרב'] },
        hr: { button: ['gumb'], reject: ['odbac', 'odbij', 'odbit', 'odbil'] },
        hu: { button: ['gomb'], reject: ['elutasít'] },
        id: { button: ['tombol'], reject: ['tolak', 'menolak'] },
        it: { button: ['pulsant'], reject: ['rifiut'] },
        ja: { button: ['ボタン'], reject: ['拒否'] },
        ka: { button: ['ღილაკ'], reject: ['უარყ', 'უარი'] },
        kk: { button: ['түйме'], reject: ['тарт'] },
        ko: { button: ['버튼'], reject: ['거부'] },
        ky: { button: ['баскыч'], reject: ['тарт'] },
        lb: { button: ['knäpp'], reject: ['refuséier', 'ofleen'] },
        lt: { button: ['mygtuk'], reject: ['atmest'] },
        lv: { button: ['pog'], reject: ['noraid'] },
        mk: { button: ['копч'], reject: ['одбиј', 'одбие'] },
        ms: { button: ['butang'], reject: ['tolak', 'menolak'] },
        mt: { button: ['buttuna'], reject: ['irrifjut', 'tirrifjut'] },
        nb: { button: ['*knapp'], reject: ['avvis$', 'avvise$', 'avvist$', 'avslå'] },
        nl: { button: ['knop'], reject: ['weiger', 'afwijz'] },
        nn: { button: ['knapp'], reject: ['avvis$', 'avvise$', 'avvist$'] },
        pl: { button: ['przycisk'], reject: ['odrzu'] },
        ps: { button: ['تڼۍ'], reject: ['رد$'] },
        pt: { button: ['botão', 'botao'], reject: ['rejeit', 'recus'] },
        ro: { button: ['buton'], reject: ['respin', 'refuz'] },
        ru: { button: ['кнопк'], reject: ['отклон', 'отказ'] },
        sk: { button: ['tlačidl'], reject: ['odmietn'] },
        sl: { button: ['gumb'], reject: ['zavrn'] },
        sr: { button: ['дугм'], reject: ['одбац', 'одбиј', 'одбит'] },
        sv: { button: ['knapp'], reject: ['avvisa$', 'neka$'] },
        tk: { button: ['düwme'], reject: ['ret$'] },
        tl: { button: ['button'], reject: ['tanggih'] },
        tr: { button: ['düğme', 'buton', 'simge'], reject: ['reddet', 'redded', 'ret$'] },
        uk: { button: ['кнопк'], reject: ['відхил'] },
        ur: { button: ['بٹن'], reject: ['مسترد'] },
        uz: { button: ['tugma'], reject: ['rad$'] },
        zh: { button: ['按钮', '按鈕'], reject: ['拒绝', '拒絕'] }
    };
    // tj/cui files that carry another code's language (byte-identical files)
    var ALIASES = { iw: 'he', 'in': 'id', mo: 'ro', no: 'nb' };
    // words a stem finds that mean something else (normalized): never counted / not counted in a text of unknown language
    var NOT_WORDS = ['knappt', 'knapsack', 'knapsacks'];
    var UNKNOWN_NOT_WORDS = ['knap', 'knapp', 'knappe', 'tugma', 'avvisa', 'neka'];
    var KINDS = ['button', 'reject'];
    var FIELDS = ['homeTitle', 'homeDescription'];
    var CJK = /[⺀-⿟々぀-ヿ㐀-䶿一-鿿豈-﫿฀-๿]/;
    var HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;
    // a word: a run of CJK / Thai characters, or a run of other letters, marks and digits
    var WORD = /[⺀-⿟々぀-ヿ㐀-䶿一-鿿豈-﫿฀-๿]+|(?:(?![⺀-⿟々぀-ヿ㐀-䶿一-鿿豈-﫿฀-๿])[\p{L}\p{M}\p{N}])+/gu;
    var ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

    /** NFKC, lower case, Turkish İ / I / ı folded to i. */
    function normalize(s) {
        s = String(s == null ? '' : s);
        if (s.normalize) s = s.normalize('NFKC');
        return s.replace(/İ/g, 'i').toLowerCase().replace(/ı/g, 'i').replace(/i̇/g, 'i');
    }
    /** The text without its tags (each tag becomes a space) and with its character entities decoded. */
    function stripTags(html) {
        return String(html == null ? '' : html)
            .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
            .replace(/<!--[\s\S]*?-->/g, ' ')
            .replace(/<[^>]*>/g, ' ')
            .replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, function (all, e) {
                var c = e.charAt(0) === '#' ? parseInt(e.charAt(1).toLowerCase() === 'x' ? e.slice(2) : e.slice(1), e.charAt(1).toLowerCase() === 'x' ? 16 : 10) : NaN;
                if (!isNaN(c)) return c > 0 && c <= 0x10FFFF ? String.fromCodePoint(c) : ' ';
                return Object.prototype.hasOwnProperty.call(ENTITIES, e.toLowerCase()) ? ENTITIES[e.toLowerCase()] : all;
            });
    }
    /** The KEYWORDS language of a banner text code ('pt-br' -> 'pt', 'iw' -> 'he'), '' when there is none. */
    function baseLanguage(code) {
        var base = String(code == null ? '' : code).trim().toLowerCase().replace(/_/g, '-').split('-')[0];
        base = Object.prototype.hasOwnProperty.call(ALIASES, base) ? ALIASES[base] : base;
        return Object.prototype.hasOwnProperty.call(KEYWORDS, base) ? base : '';
    }
    function stemLength(stem) {
        return Array.from(stem.replace(/^\*|\$$/g, '')).length;
    }
    // does the normalized word `low` carry the normalized non-CJK stem `stem`
    function stemFinds(stem, low) {
        if (stem.charAt(0) === '*') return low.indexOf(stem.slice(1)) >= 0;
        if (stem.charAt(stem.length - 1) === '$') return low === stem.slice(0, -1);
        return low.indexOf(stem) === 0;
    }
    // stems of a text: its language's and English's; for an unknown language every language's long enough ones, a '*'
    // stem there only as a word start
    function stemsFor(lang, kind) {
        var out = [], langs = lang ? [lang, 'en'] : Object.keys(KEYWORDS);
        langs.forEach(function (l) {
            KEYWORDS[l][kind].forEach(function (stem) {
                var s = normalize(stem);
                if (!lang && stemLength(s) < (CJK.test(s) || HANGUL.test(s) ? 2 : 4)) return;
                if (!lang && s.charAt(0) === '*') s = s.slice(1);
                if (out.indexOf(s) < 0) out.push(s);
            });
        });
        return out;
    }
    /** The words of `text` (tags stripped) that the `kind` stems of language `lang` ('' = unknown) find, in text order. */
    function wordsIn(text, lang, kind) {
        var base = lang ? baseLanguage(lang) : '';
        var stems = stemsFor(base, kind), words = [], seen = {}, m;
        var plain = stripTags(text);
        WORD.lastIndex = 0;
        while ((m = WORD.exec(plain))) {
            var word = m[0], low = normalize(word);
            if (NOT_WORDS.indexOf(low) >= 0 || (!base && UNKNOWN_NOT_WORDS.indexOf(low) >= 0)) continue;
            var hits = [];
            stems.forEach(function (stem) {
                if (CJK.test(stem)) {
                    var at = low.indexOf(stem);
                    if (at >= 0) hits.push({ at: at, word: stem });
                } else if (stemFinds(stem, low)) {
                    hits.push({ at: 0, word: word });
                }
            });
            hits.sort(function (a, b) { return a.at - b.at; }).forEach(function (h) {
                var key = normalize(h.word);
                if (!seen[key]) {
                    seen[key] = true;
                    words.push(h.word);
                }
            });
        }
        return words;
    }
    function isOff(v) {
        return v === false || v === 0 || v === '0' || v === 'false';
    }
    // [{ where, lang, text }] of the wording: default fields, each translation, the running A/B arm B
    function textsOf(bannerText, experiment) {
        var out = [];
        var bt = bannerText && typeof bannerText === 'object' ? bannerText : {};
        FIELDS.forEach(function (f) {
            if (typeof bt[f] === 'string' && bt[f].trim()) out.push({ where: 'default.' + f, lang: '', text: bt[f] });
        });
        var tr = bt.translations && typeof bt.translations === 'object' ? bt.translations : {};
        Object.keys(tr).forEach(function (code) {
            var t = tr[code] && typeof tr[code] === 'object' ? tr[code] : {};
            FIELDS.forEach(function (f) {
                if (typeof t[f] === 'string' && t[f].trim()) out.push({ where: code + '.' + f, lang: baseLanguage(code), text: t[f] });
            });
        });
        if (experiment && typeof experiment === 'object' && experiment.status === 'running' && Array.isArray(experiment.arms)) {
            experiment.arms.forEach(function (arm) {
                if (arm && arm.id === 'b' && typeof arm.value === 'string' && arm.value.trim())
                    out.push({ where: 'experiment', lang: '', text: arm.value });
            });
        }
        return out;
    }
    /** See the file header. */
    function issues(o) {
        o = o || {};
        var result = { button: [], reject: [] };
        var check = { button: isOff(o.privacyButtonOn), reject: isOff(o.rejectAllOn) };
        if (!check.button && !check.reject) return result;
        textsOf(o.bannerText, o.experiment).forEach(function (t) {
            KINDS.forEach(function (kind) {
                if (!check[kind]) return;
                var words = wordsIn(t.text, t.lang, kind);
                if (words.length) result[kind].push({ where: t.where, words: words });
            });
        });
        return result;
    }

    var api = { issues: issues, wordsIn: wordsIn, baseLanguage: baseLanguage, normalize: normalize, stripTags: stripTags,
        KEYWORDS: KEYWORDS, ALIASES: ALIASES, NOT_WORDS: NOT_WORDS, UNKNOWN_NOT_WORDS: UNKNOWN_NOT_WORDS, version: 1 };
    root.FcFirstLayerWording = api;
    if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
