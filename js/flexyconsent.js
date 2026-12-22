(function ($) {
    const currencyMap = { 'USD': '$', 'EUR': '€', 'GBP': '£', 'TR': '₺' };

    /*
     * Every API call below now targets this site's own REST API -- the
     * FlexyConsent proxy, which attaches the account credentials server-side
     * so they never reach the browser. Those routes are cookie-authenticated
     * and therefore need the REST nonce, which this attaches once for all of
     * them rather than repeating beforeSend at each call site.
     */
    $.ajaxPrefilter(function (options) {
        var restRoot = flexyconsentData.resturl || '';
        if (restRoot && typeof options.url === 'string' && options.url.indexOf(restRoot) === 0) {
            options.headers = options.headers || {};
            options.headers['X-WP-Nonce'] = flexyconsentData.nonce;
        }
    });

    /* ------------------------------------------------------------------
     * Consent regions
     *
     * The same thirteen regions drive both the IAB TCF section and the
     * browser-storage section. Order matches the markup in
     * pages/projectSettingsPage.php.
     * ------------------------------------------------------------------ */
    const FC_REGIONS = ['eu', 'ca', 'qc', 'tr', 'br', 'za', 'jp', 'ch', 'au', 'kr', 'th', 'in', 'us', 'others'];

    // Regions where consent is legally mandated. Used as the default state
    // for browser-storage consent when the account has no stored value yet.
    const FC_REGIONS_REQUIRED = ['eu', 'ca', 'qc', 'tr', 'br', 'za', 'jp', 'ch', 'au', 'kr', 'th', 'in'];

    // Quebec (Law 25; backend J129, as in the web panel) FOLLOWS Canada until the user changes it: while it follows,
    // its box mirrors Canada's and a save leaves `qc` out, so the backend keeps judging Quebec visitors by the Canada
    // row. Sending Canada's value of the day would freeze Quebec there. Only a click sets it apart.
    const FC_FOLLOWS = { qc: 'ca' };

    // A country's IAB TCF value never saved FOLLOWS "Other countries" (backend J247, 2026-10-16, as in the web panel):
    // its box mirrors "Other countries" and says so, and a save sends null for it (keep following) until the user
    // changes it. IAB TCF only: the browser-storage rows of these countries are unchanged.
    const FC_TCF_FOLLOWS = { tr: 'others', br: 'others', za: 'others', jp: 'others', au: 'others', kr: 'others', th: 'others', in: 'others' };

    // The follow map of one section: Quebec everywhere, the eight countries in the IAB TCF section.
    function fcFollowsFor(prefix) {
        return prefix === 'advertising' ? Object.assign({}, FC_FOLLOWS, FC_TCF_FOLLOWS) : FC_FOLLOWS;
    }

    // Switzerland's IAB TCF switch IS the EU / EEA / UK one (backend J248, owner 2026-10-16: "We need to include
    // switzerland in tcf group if they follow gdpr and iab tcf"). The IAB TCF section draws no Switzerland card; a
    // save sends ch = eu (the backend enforces the same), and everything that reads a region's IAB TCF state reads
    // Switzerland's from the EU box. Its browser-storage row stays its own.
    const FC_TCF_SAME_AS = { ch: 'eu' };

    // The IAB TCF box that decides a region (Switzerland -> the EU box).
    function fcTcfEl(region) {
        return document.getElementById('advertising_' + (FC_TCF_SAME_AS[region] || region));
    }

    function fcSetFollows(prefix, region, follows) {
        const el = document.getElementById(prefix + '_' + region);
        if (!el) return;
        el.fcFollows = !!follows;
        const hint = document.getElementById(prefix + '_' + region + '_follows');
        if (hint && hint.classList) hint.classList.toggle('d-none', !follows);
    }

    function fcSyncFollowers(prefix) {
        const follows = fcFollowsFor(prefix);
        Object.keys(follows).forEach(function (region) {
            const el = document.getElementById(prefix + '_' + region);
            const leader = document.getElementById(prefix + '_' + follows[region]);
            if (el && leader && el.fcFollows) el.checked = leader.checked;
        });
    }

    // US state sections. California has no targeted-advertising field.
    const FC_US_SECTIONS = [
        { key: 'usNat', prefix: 'us_nat', ads: true },
        { key: 'usCa', prefix: 'us_ca', ads: false },
        { key: 'usVa', prefix: 'us_va', ads: true },
        { key: 'usCo', prefix: 'us_co', ads: true },
        { key: 'usUt', prefix: 'us_ut', ads: true },
        { key: 'usCt', prefix: 'us_ct', ads: true },
        { key: 'usTx', prefix: 'us_tx', ads: true },
        { key: 'usOr', prefix: 'us_or', ads: true },
        { key: 'usMt', prefix: 'us_mt', ads: true },
        { key: 'usDe', prefix: 'us_de', ads: true },
        { key: 'usIa', prefix: 'us_ia', ads: true },
        { key: 'usNh', prefix: 'us_nh', ads: true },
        { key: 'usNj', prefix: 'us_nj', ads: true },
        { key: 'usTn', prefix: 'us_tn', ads: true },
        { key: 'usMn', prefix: 'us_mn', ads: true },
        { key: 'usNe', prefix: 'us_ne', ads: true },
        { key: 'usFl', prefix: 'us_fl', ads: true }
    ];

    const FC_US_DEFAULTS = { simplificationPersonalData: 0, targetedAdvertising: 1, sensitiveData: 1 };

    /**
     * Escape a value for safe interpolation into an HTML template string (text or
     * a double/single-quoted attribute). Cookie names/fields reach the cookie
     * manager from the remote scanner and the API, so anything rendered via
     * innerHTML must pass through here. Module-scoped so every renderer can use it.
     */
    function fcEscapeHtml(value) {
        const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
        return String(value == null ? '' : value).replace(/[&<>"']/g, m => map[m]);
    }

    function fcRegionEl(prefix, region) {
        return document.getElementById(prefix + '_' + region);
    }

    /**
     * Repaint the Consent & Privacy coverage-map iframe. A region is shaded when
     * it is selected for IAB TCF (advertising_<r>) or Browser Storage
     * (site_data_enable_<r>); 'others' shades every country not otherwise mapped.
     * The map is a self-contained data: document. D3, topojson and the
     * world-atlas geometry ship with the plugin (js/vendor/) -- wordpress.org
     * does not allow loading them from a third-party CDN. The atlas is a script
     * rather than a .json file because a data: document has an opaque origin,
     * so a fetch() of a file on this site would be blocked by CORS.
     */
    function fcPluginUrl() {
        let url = (typeof flexyconsentData !== 'undefined' && flexyconsentData && flexyconsentData.pluginDirUri) || '';
        if (!url) {
            const own = document.querySelector('script[src*="/js/flexyconsent.js"]');
            if (own) url = own.src.replace(/js\/flexyconsent\.js.*$/, '');
        }
        if (url && url.slice(-1) !== '/') url += '/';
        return url;
    }

    function fcUpdateCoverageMap() {
        const frame = document.getElementById('fc_coverage_map_frame');
        if (!frame) return;
        const on = function (r) {
            // a Quebec box that still follows Canada (FC_FOLLOWS) reads as Canada's
            const box = function (prefix) {
                const el = prefix === 'advertising' ? fcTcfEl(r) : document.getElementById(prefix + '_' + r);
                const leader = fcFollowsFor(prefix)[r];
                return el && el.fcFollows && leader ? document.getElementById(prefix + '_' + leader) : el;
            };
            const a = box('advertising');
            const b = box('site_data_enable');
            return !!((a && a.checked) || (b && b.checked));
        };
        const R = {};
        ['eu', 'us', 'ca', 'qc', 'tr', 'br', 'za', 'jp', 'ch', 'au', 'kr', 'th', 'in', 'others'].forEach(function (r) { R[r] = on(r); });
        const CC = { qc: ["124"], eu: ["040", "056", "100", "191", "196", "203", "208", "233", "246", "250", "276", "300", "348", "352", "372", "380", "428", "440", "442", "470", "528", "616", "620", "642", "703", "705", "724", "752", "826", "578", "438"], us: ["840"], ca: ["124"], tr: ["792"], br: ["076"], za: ["710"], jp: ["392"], ch: ["756"], au: ["036"], kr: ["410"], th: ["764"], "in": ["356"] };
        const vendor = fcPluginUrl() + 'js/vendor/';
        const mapHtml = '<!DOCTYPE html><html><head><style>body{margin:0;padding:0;overflow:hidden;background:#a8c5e6}#map{width:100%;height:100vh}.country{fill:#cbd5e0;stroke:#fff;stroke-width:.5;transition:fill .3s}.selected{fill:#2563eb;opacity:.85}</style></head><body><div id="map"></div><script src="' + fcEscapeHtml(vendor + 'd3-7.8.5/d3.min.js') + '"><\/script><script src="' + fcEscapeHtml(vendor + 'topojson-3.0.2/topojson.min.js') + '"><\/script><script src="' + fcEscapeHtml(vendor + 'world-atlas-2.0.2/countries-110m.js') + '"><\/script><script>const w=window.innerWidth,h=window.innerHeight,svg=d3.select("#map").append("svg").attr("width",w).attr("height",h),proj=d3.geoEquirectangular().scale(w/6.5).translate([w/2,h/2]),path=d3.geoPath().projection(proj),R=' + JSON.stringify(R) + ',CC=' + JSON.stringify(CC) + ';(function(world){if(!world||typeof d3==="undefined"||typeof topojson==="undefined")return;const c=topojson.feature(world,world.objects.countries);svg.selectAll("path").data(c.features).enter().append("path").attr("d",path).attr("class",function(d){const code=String(d.id);let sel=false;for(const rk in CC){if(R[rk]&&CC[rk].indexOf(code)>-1){sel=true;break;}}if(!sel&&R.others){let known=false;for(const rk in CC){if(CC[rk].indexOf(code)>-1){known=true;break;}}if(!known)sel=true;}return sel?"country selected":"country";});})(window.fcWorld110m);<\/script></body></html>';
        frame.src = 'data:text/html;charset=utf-8,' + encodeURIComponent(mapHtml);
    }
    if (typeof window !== 'undefined') { window.fcUpdateCoverageMap = fcUpdateCoverageMap; }

    /**
     * Tick the region checkboxes for one section.
     *
     * @param {string} prefix   Element id prefix.
     * @param {object} values   Stored values keyed by region, may be undefined.
     * @param {function} unwrap Pulls the flag out of one stored entry.
     * @param {string[]} fallback Regions to tick when nothing is stored.
     */
    function fcLoadRegions(prefix, values, unwrap, fallback) {
        const hasStored = values && typeof values === 'object';
        const follows = fcFollowsFor(prefix);

        FC_REGIONS.forEach(function (region) {
            const el = fcRegionEl(prefix, region);
            if (!el) return;

            let raw = hasStored ? unwrap(values[region]) : undefined;

            if (follows[region]) {
                // nothing stored: follow the leader (fcSyncFollowers below, once every box is loaded)
                fcSetFollows(prefix, region, raw === undefined || raw === null);
                if (el.fcFollows) return;
            }
            el.checked = (raw === undefined || raw === null)
                ? fallback.indexOf(region) !== -1
                : Number(raw) === 1;
        });
        fcSyncFollowers(prefix);
    }

    function fcCollectRegions(prefix) {
        const out = {};
        const follows = fcFollowsFor(prefix);
        fcSyncFollowers(prefix);
        FC_REGIONS.forEach(function (region) {
            // IAB TCF: Switzerland is sent with the EU box's value (FC_TCF_SAME_AS)
            const el = prefix === 'advertising' ? fcTcfEl(region) : fcRegionEl(prefix, region);
            if (follows[region] && (!el || el.fcFollows)) {
                // Quebec is left out (the backend keeps following Canada); a country following "Other countries" is
                // sent as null, as the web panel does (J247: null = keep following)
                if (FC_TCF_FOLLOWS[region] && prefix === 'advertising') out[region] = null;
                return;
            }
            out[region] = (el && el.checked) ? 1 : 0;
        });
        return out;
    }

    function fcCollectSiteDataConsent() {
        const out = {};
        fcSyncFollowers('site_data_enable');
        FC_REGIONS.forEach(function (region) {
            const el = fcRegionEl('site_data_enable', region);
            if (FC_FOLLOWS[region] && (!el || el.fcFollows)) return;
            out[region] = { enabled: (el && el.checked) ? 1 : 0 };
        });
        return out;
    }

    // Before 2026-10-31 a save sent cmpConsentModeV2.enabled = "any browser-storage region is selected". Consent Mode has
    // its own switch now (#gcm_enabled, below); this is only the rule a page without the switch, or a backend that sends
    // no `enabled`, falls back to (it is also the backend's own rule for a project that never stored the flag).
    function fcIsAnySiteDataEnabled() {
        fcSyncFollowers('site_data_enable');
        return FC_REGIONS.some(function (region) {
            const el = fcRegionEl('site_data_enable', region);
            return el && el.checked;
        });
    }

    /*
     * A toast: a short notice at the top right of the admin page, below the admin bar, that blocks nothing (the panel's
     * showToast). Its × closes it, and so does the end of `duration` ms (8000 when not given, 0 = until closed); the
     * countdown holds while the pointer is on it or the focus is in it, so a long text can be read. type: 'warning' |
     * 'error' | 'success' | 'info' (the WordPress notice colours, css/flexyconsent.css .fc-toast). The message is set as
     * text, never as HTML. opts.action = { label, onClick }: a button between the text and the × (the Consent Mode
     * toast's "Show"); a click runs onClick, then closes the toast. Returns { close }.
     */
    const FC_TOAST_ICONS = { warning: 'fa-triangle-exclamation', error: 'fa-circle-exclamation', success: 'fa-circle-check', info: 'fa-circle-info' };

    function fcToast(message, type, opts) {
        opts = opts || {};
        type = FC_TOAST_ICONS[type] ? type : 'info';
        let host = document.getElementById('fc_toasts');
        if (!host) {
            host = document.createElement('div');
            host.setAttribute('id', 'fc_toasts');
            host.className = 'fc-toasts';
            document.body.appendChild(host);
        }
        const el = document.createElement('div');
        el.className = 'fc-toast fc-toast-' + type;
        el.setAttribute('role', type === 'warning' || type === 'error' ? 'alert' : 'status');
        const icon = document.createElement('i');
        icon.className = 'fc-toast-icon fa-solid ' + FC_TOAST_ICONS[type];
        icon.setAttribute('aria-hidden', 'true');
        el.appendChild(icon);
        const body = document.createElement('div');
        body.className = 'fc-toast-body';
        body.textContent = String(message);
        el.appendChild(body);
        const action = opts.action && opts.action.label ? opts.action : null;
        let actionButton = null;
        if (action) {
            actionButton = document.createElement('button');
            actionButton.setAttribute('type', 'button');
            actionButton.className = 'fc-toast-action';
            actionButton.textContent = String(action.label);
            el.appendChild(actionButton);
        }
        const closeButton = document.createElement('button');
        closeButton.setAttribute('type', 'button');
        closeButton.className = 'fc-toast-close';
        closeButton.setAttribute('aria-label', (typeof flexyconsentData !== 'undefined' && flexyconsentData && flexyconsentData.close) || 'Close');
        closeButton.textContent = '×';
        el.appendChild(closeButton);

        const duration = (opts.duration === undefined || opts.duration === null) ? 8000 : Number(opts.duration) || 0;
        let closed = false, timer = null, remaining = duration, startedAt = 0, hovered = false, focused = false;
        function close() {
            if (closed) return;
            closed = true;
            if (timer) clearTimeout(timer);
            timer = null;
            if (el.parentNode) el.parentNode.removeChild(el);
        }
        // The countdown runs only while the toast is neither under the pointer nor holding the focus.
        function follow() {
            if (closed || !duration) return;
            if (hovered || focused) {
                if (!timer) return;
                clearTimeout(timer);
                timer = null;
                remaining = Math.max(0, remaining - (Date.now() - startedAt));
            } else if (!timer) {
                startedAt = Date.now();
                timer = setTimeout(close, remaining);
            }
        }
        closeButton.addEventListener('click', close);
        // The action first (it may move the focus out of the toast), then the toast goes, even if the action fails.
        if (actionButton) actionButton.addEventListener('click', function () {
            try {
                if (typeof action.onClick === 'function') action.onClick();
            } finally {
                close();
            }
        });
        el.addEventListener('mouseenter', function () { hovered = true; follow(); });
        el.addEventListener('mouseleave', function () { hovered = false; follow(); });
        el.addEventListener('focusin', function () { focused = true; follow(); });
        el.addEventListener('focusout', function () { focused = false; follow(); });
        host.appendChild(el);
        follow();
        return { close: close };
    }

    /*
     * Google & Microsoft Consent Mode — its own, first section of the Consent & Privacy tab (owner 2026-10-30: "consent
     * mode should be a distinguishable section … checking it, also should set/update other page settings to comply to
     * google consent mode … if when saving settings, user enables consent mode, but doesnt enable 'Browser storage
     * consents', there should be a warning … any inconsistency in the consent mode settings, should show a warning when
     * page visited"), as the publisher panel's #consent_mode_section since 2026-10-31. One switch (#gcm_enabled) is
     * cmpConsentModeV2.enabled. The warnings are the panel's fcConsentModeWarnings and the server's
     * ConsentModeV2Config.warnings, computed from the form so they follow every click; tests/consent-mode-section.test.js
     * runs the cases all three share (tests/fixtures/consent-mode-warnings-cases.json).
     */
    const FC_CM_REGIONS = ['eu', 'ca', 'qc', 'tr', 'br', 'za', 'jp', 'ch', 'au', 'kr', 'th', 'in', 'us', 'others'];
    const FC_CM_CONSENT_REQUIRED_REGIONS = ['eu', 'qc', 'tr'];
    const FC_CM_MAX_WAIT_FOR_UPDATE_MS = 10000;

    // s = { enabled, cmpEnabled, waitForUpdate, siteData: {region: bool}, tcf: {region: bool} } (rows already followed).
    function fcConsentModeWarnings(s) {
        const out = [];
        if (!s || !s.enabled) return out;
        if (!s.cmpEnabled) out.push({ code: 'cmpOff' });
        if (!FC_CM_REGIONS.some(function (r) { return !!s.siteData[r]; })) out.push({ code: 'noCategories' });
        const notAsked = FC_CM_CONSENT_REQUIRED_REGIONS.filter(function (r) { return !s.siteData[r] && !s.tcf[r]; });
        if (notAsked.length) out.push({ code: 'requiredNotAsked', regions: notAsked });
        if (!fcWaitForUpdateOk(s.waitForUpdate)) out.push({ code: 'waitForUpdate' });
        return out;
    }

    // Empty = the default (1000 ms); otherwise a whole number of milliseconds from 0 to 10 s.
    function fcWaitForUpdateOk(v) {
        if (v === undefined || v === null || String(v).trim() === '') return true;
        const n = Number(String(v).trim());
        return isFinite(n) && n >= 0 && n <= FC_CM_MAX_WAIT_FOR_UPDATE_MS && Math.floor(n) === n;
    }

    // The value a save sends: empty or not a number = the default 1000; 0 is a value, sent as 0.
    function fcWaitForUpdateValue() {
        const el = document.getElementById('gcm_wait_for_update');
        const n = parseInt(el ? el.value : '', 10);
        return isNaN(n) ? 1000 : n;
    }

    // A stored flag as the backend may send it (true / 1 / "1" / "true"); anything else is off.
    function fcCmFlag(v) {
        return v === true || v === 1 || v === '1' || v === 'true';
    }

    // The switch; a page without it keeps the old rule.
    function fcConsentModeEnabled() {
        const el = document.getElementById('gcm_enabled');
        return el ? !!el.checked : fcIsAnySiteDataEnabled();
    }

    // The form as the rules read it: Quebec and the countries following "Other countries" resolved, Switzerland's IAB
    // TCF from the EU box (FC_TCF_SAME_AS), the consent switch at the top of the page.
    function fcConsentModeState() {
        fcSyncFollowers('site_data_enable');
        fcSyncFollowers('advertising');
        const siteData = {}, tcf = {};
        FC_CM_REGIONS.forEach(function (r) {
            const sd = fcRegionEl('site_data_enable', r), t = fcTcfEl(r);
            siteData[r] = !!(sd && sd.checked);
            tcf[r] = !!(t && t.checked);
        });
        const consent = document.getElementById('consent_enabled');
        const wait = document.getElementById('gcm_wait_for_update');
        return {
            enabled: fcConsentModeEnabled(),
            cmpEnabled: consent ? !!consent.checked : true,
            waitForUpdate: wait ? wait.value : '',
            siteData: siteData,
            tcf: tcf
        };
    }

    // A region as its tracker-category toggle names it ("European Union", "Quebec", …).
    function fcCmRegionName(r) {
        const el = fcRegionEl('site_data_enable', r);
        const label = el && el.closest ? el.closest('label') : null;
        const name = label && label.querySelector ? label.querySelector('.fc-region-toggle-name') : null;
        const text = name ? String(name.textContent || '').trim() : '';
        return text || r.toUpperCase();
    }

    function fcCmText(key, fallback, regions) {
        const t = (typeof flexyconsentData !== 'undefined' && flexyconsentData && flexyconsentData[key]) || fallback;
        if (!regions) return t;
        const names = regions.map(fcCmRegionName).join(', ');
        return t.replace('[regions]', function () { return names; });
    }

    // code -> [text key, English, the field its "Show" link goes to]
    const FC_CM_WARNING_TEXTS = {
        cmpOff: ['consentModeWarnCmpOff', 'The "Enable Consent Management" option at the top of this page is off, so no Consent Mode signal is sent.', 'consent_enabled'],
        noCategories: ['consentModeWarnNoCategories', 'Consent Mode is on, but Tracker categories (cookie consent) is off in every region: visitors are never asked about Analytics or Marketing, so Google gets an answer only where IAB TCF runs.', 'site_data_enable_eu'],
        requiredNotAsked: ['consentModeWarnRequiredNotAsked', '[regions]: the law requires consent there, but neither tracker categories nor IAB TCF ask the visitor, so Google never gets an answer.', 'site_data_enable_eu'],
        waitForUpdate: ['consentModeWarnWaitForUpdate', '"Wait for update" should be a whole number of milliseconds from 0 to 10000 (Google suggests 500).', 'gcm_wait_for_update']
    };

    // Opens the field's tab, the section the Configure dialog hid and a closed accordion, then scrolls to the field (or
    // to the block `viewId` names around it, as the note around its link) and gives the field the focus. After a scroll
    // to the block the focus may still scroll, only to bring a field the block's centring left outside the window in.
    function fcCmGoToField(id, viewId) {
        const el = document.getElementById(id);
        if (!el) return;
        const pane = el.closest('.tab-pane');
        if (pane && !pane.classList.contains('active')) {
            const tab = document.querySelector('[data-bs-target="#' + pane.id + '"]');
            if (tab && window.bootstrap && window.bootstrap.Tab) window.bootstrap.Tab.getOrCreateInstance(tab).show();
        }
        const wrap = el.closest('.fc-accordion-wrap');
        if (wrap && wrap.style && wrap.style.display === 'none') wrap.style.display = '';
        const body = el.closest('.fc-accordion-body');
        if (body && !body.classList.contains('show')) {
            if (window.jQuery && window.jQuery.fn && window.jQuery.fn.collapse) window.jQuery(body).collapse('show');
            else body.classList.add('show');
        }
        const view = (viewId && document.getElementById(viewId)) || el;
        if (view.scrollIntoView) view.scrollIntoView({ block: 'center' });
        try { el.focus({ preventScroll: view === el }); } catch (e) { /* an old browser */ }
    }

    // false while the account's plan has no Consent Mode (editorSettings.gcm2 === false): the switch is greyed out, and
    // the tracker-categories note and its toast stay away (fcCategoriesOffRegions). Set by the settings load only.
    let fcCmAllowed = true;

    function fcRenderConsentModeStatus() {
        const status = document.getElementById('gcm_status');
        const box = document.getElementById('gcm_warnings');
        if (!status || !box) return;
        const s = fcConsentModeState();
        // Before the change check: the note and the toast keep their own state (a stored conflict equal to what the page
        // showed before the load is still announced after it).
        fcRenderCategoriesHint(s);
        // Redraw only when something changed: the status and the warnings are live regions, re-announced on every rebuild.
        const sig = JSON.stringify([s, fcCmAllowed]);
        if (box.fcCmSig === sig) return;
        box.fcCmSig = sig;
        const sw = document.getElementById('gcm_enabled');
        if (sw) sw.disabled = !fcCmAllowed;
        // The options stay visible and keep their values; they only take effect while the switch is on.
        const options = document.getElementById('gcm_settings');
        if (options) options.querySelectorAll('input, select').forEach(function (c) { c.disabled = !s.enabled || !fcCmAllowed; });
        status.textContent = '';
        if (!s.enabled) {
            status.textContent = fcCmText('consentModeStatusOff', 'Off: FlexyConsent sends no Consent Mode commands to Google or Microsoft. (The FlexyConsent Google Tag Manager template can still read the visitor\'s answer.)');
        } else {
            const asked = FC_CM_REGIONS.filter(function (r) { return s.siteData[r] || s.tcf[r]; });
            const notAsked = FC_CM_REGIONS.filter(function (r) { return !s.siteData[r] && !s.tcf[r]; });
            if (asked.length) {
                const line = document.createElement('div');
                line.textContent = fcCmText('consentModeStatusAsked', 'Google and Microsoft get the visitor\'s answer from tracker categories or IAB TCF in: [regions].', asked);
                status.appendChild(line);
            }
            if (notAsked.length) {
                const line = document.createElement('div');
                line.textContent = fcCmText('consentModeStatusNotAsked', 'Neither tracker categories nor IAB TCF run in: [regions], so Google and Microsoft get no answer about them there.', notAsked);
                status.appendChild(line);
            }
        }
        const warnings = fcConsentModeWarnings(s);
        box.textContent = '';
        box.classList.toggle('d-none', !warnings.length);
        if (!warnings.length) return;
        const title = document.createElement('div');
        title.className = 'fw-semibold mb-1';
        title.textContent = fcCmText('consentModeWarningsTitle', 'Check these Consent Mode settings:');
        box.appendChild(title);
        const list = document.createElement('ul');
        list.className = 'mb-0 ps-3';
        warnings.forEach(function (w) {
            const def = FC_CM_WARNING_TEXTS[w.code];
            if (!def) return;
            const li = document.createElement('li');
            li.setAttribute('data-code', w.code);
            li.appendChild(document.createTextNode(fcCmText(def[0], def[1], w.regions) + ' '));
            const link = document.createElement('a');
            link.href = '#';
            link.className = 'alert-link';
            link.textContent = fcCmText('consentModeShowField', 'Show');
            link.addEventListener('click', function (e) {
                e.preventDefault();
                fcCmGoToField(w.code === 'requiredNotAsked' ? 'site_data_enable_' + w.regions[0] : def[2]);
            });
            li.appendChild(link);
            list.appendChild(li);
        });
        box.appendChild(list);
    }

    // Switching Consent Mode ON also switches on the tracker categories where the law requires consent and nothing asks
    // the visitor yet (EU / EEA / UK, Quebec, Türkiye with neither tracker categories nor IAB TCF). It changes the form
    // only; Save keeps it. Switching OFF again puts back each region the merchant has not changed since, Quebec's "same
    // as Canada" included, so the form returns to how it was.
    let fcCmAdded = [];

    // A script-made change event: the select-all box, the coverage map and the preview follow; never trusted, so the
    // row is not set apart (fcSetApartByClick) and the switch-off can still put it back.
    function fcCmChanged(el) {
        if (typeof Event === 'function' && el.dispatchEvent) el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function fcConsentModeSwitchedOff() {
        const added = fcCmAdded;
        fcCmAdded = [];
        added.forEach(function (a) {
            const el = fcRegionEl('site_data_enable', a.region);
            if (!el) return;
            el.checked = false;
            if (a.region === 'qc' && a.follows) {
                fcSetFollows('site_data_enable', 'qc', true);
                fcSyncFollowers('site_data_enable');
            }
            fcCmChanged(el);
        });
        const note = document.getElementById('gcm_changes');
        if (note) note.classList.add('d-none');
    }

    // Returns the regions it switched on.
    function fcConsentModeSwitchedOn() {
        const s = fcConsentModeState();
        const changed = [];
        fcCmAdded = [];
        FC_CM_CONSENT_REQUIRED_REGIONS.forEach(function (r) {
            if (s.siteData[r] || s.tcf[r]) return;
            const el = fcRegionEl('site_data_enable', r);
            if (!el) return;
            fcCmAdded.push({ region: r, follows: r === 'qc' ? !!el.fcFollows : null });
            if (r === 'qc') fcSetFollows('site_data_enable', 'qc', false);
            el.checked = true;
            changed.push(r);
        });
        changed.forEach(function (r) { fcCmChanged(fcRegionEl('site_data_enable', r)); });
        const note = document.getElementById('gcm_changes');
        if (note) {
            note.textContent = changed.length
                ? fcCmText('consentModeTurnedOn', 'Tracker categories were switched on for [regions], so visitors there are asked. Save to keep the change.', changed)
                : '';
            note.classList.toggle('d-none', !changed.length);
        }
        return changed;
    }

    /*
     * Consent Mode needs the tracker categories (owner 2026-11-01, the panel's #gcm_categories_hint: "enabling 'Send
     * Consent Mode signals to Google and Microsoft' doesnt automatically enable 'Tracker categories'. user should know it
     * is needed for consent mode, and any geo disabled will not work as expected. propose a non-invasive method, perhaps
     * we can show a non-blocking error on the top-right when enabled consent mode."). A region Consent Mode has NO answer
     * for: the switch is on, and there its tracker categories are off AND IAB TCF does not run — the values a save sends
     * (fcConsentModeState: Quebec following Canada, the eight countries following "Other countries", Switzerland's IAB TCF
     * from the EU box). Under IAB TCF the loader maps the TC string's purposes to the same signals, so a TCF-only region
     * is covered; where nothing asks, Google's and Microsoft's tags keep their page-load default for the whole visit
     * (everything denied, ad_storage granted where relaxed mode applies). Nothing here saves anything: the note and the
     * toast describe the form, the link changes the form, Save keeps it. A plan without Consent Mode (fcCmAllowed false:
     * editorSettings.gcm2 === false greys the switch out) has no conflict, so no note and no toast (owner 2026-11-02).
     */
    function fcCategoriesOffRegions(s) {
        if (!fcCmAllowed || !s || !s.enabled) return [];
        return FC_CM_REGIONS.filter(function (r) { return !s.siteData[r] && !s.tcf[r]; });
    }

    const FC_CM_CATEGORIES_TEXTS = {
        toast: ['consentModeNeedsCategoriesToast', 'Tracker categories are off in [regions], so Consent Mode has no visitor choice to send to Google and Microsoft there. Turn them on below, then Save.'],
        hint: ['consentModeNeedsCategoriesHint', 'In [regions] the tracker categories are off and IAB TCF does not run, so visitors there are never asked about Analytics or Marketing. Consent Mode sends Google and Microsoft the visitor\'s category choice (Analytics → analytics_storage; Marketing → ad_storage and ad_user_data; Marketing with Personalization → ad_personalization), and where no categories are asked there is no choice to send: Google\'s and Microsoft\'s tags keep their page-load default there — everything denied, except ad_storage where relaxed mode applies.']
    };

    let fcCmSettingsLoaded = false;   // the stored settings are on the form: a conflict they hold is announced once
    let fcCmPrevConflict = null;      // the conflict of the last render outside the Configure dialog (null = no baseline)
    const fcCmToasted = {};           // conflict signature (the sorted region codes) -> announced on this page already
    let fcCmToast = null;             // the conflict toast last shown; closed before the next one

    // The settings load calls this before the render that follows it, so that render announces a stored conflict.
    function fcConsentModeSettingsLoaded() {
        fcCmSettingsLoaded = true;
        fcCmPrevConflict = null;
    }

    // The note under the switch (shown while a conflict exists, the regions named as their tracker-category toggles name
    // them, in FC_CM_REGIONS order) and the toast, warning, 8 s: (a) the switch goes on with a conflict, after what
    // switching it on fills in; (b) a region joins the conflict while it is on (its categories go off, or its IAB TCF
    // with its categories off; Select all, Configure -> Apply); (c) once after the settings load when the stored settings
    // hold one, never for the page as it was before the load. Never twice for the same regions on one page, and one
    // conflict toast on screen. Not while the Configure dialog is open: the baseline stays the page as it was before the
    // dialog, so Apply is announced (its render runs once the dialog has closed) and Cancel, which changes nothing, is not.
    // The toast's "Show" goes to the note (fcCmShowCategoriesHint).
    function fcRenderCategoriesHint(s) {
        const regions = fcCategoriesOffRegions(s);
        const box = document.getElementById('gcm_categories_hint');
        if (box) {
            const text = document.getElementById('gcm_categories_hint_text');
            const msg = regions.length ? fcCmText(FC_CM_CATEGORIES_TEXTS.hint[0], FC_CM_CATEGORIES_TEXTS.hint[1], regions) : '';
            if (text && text.textContent !== msg) text.textContent = msg;   // a live region: rewritten only on a change
            box.classList.toggle('d-none', !regions.length);
        }
        const dialog = document.getElementById('fc_configure_modal');
        if (dialog && dialog.classList.contains('fc-open')) return;
        const prev = fcCmPrevConflict;
        fcCmPrevConflict = regions;
        if (!regions.length) return;
        const joined = prev === null ? fcCmSettingsLoaded : regions.some(function (r) { return prev.indexOf(r) < 0; });
        const sig = regions.slice().sort().join(',');
        if (!joined || fcCmToasted[sig]) return;
        fcCmToasted[sig] = true;
        if (fcCmToast) fcCmToast.close();
        fcCmToast = fcToast(fcCmText(FC_CM_CATEGORIES_TEXTS.toast[0], FC_CM_CATEGORIES_TEXTS.toast[1], regions), 'warning', {
            duration: 8000,
            action: { label: fcCmText('consentModeShowField', 'Show'), onClick: fcCmShowCategoriesHint }
        });
    }

    // The conflict toast's "Show" (owner 2026-11-02: it says "Turn them on below" but can come up on another tab, after
    // the load on General): the Consent & Privacy tab, the note in view, the focus on its link; the toast then closes.
    // It changes nothing and sends nothing. When the note has gone in the meantime (its regions were switched on), it
    // goes to the Consent Mode switch the note sat under.
    function fcCmShowCategoriesHint() {
        const note = document.getElementById('gcm_categories_hint');
        if (note && !note.classList.contains('d-none')) fcCmGoToField('gcm_categories_turn_on', 'gcm_categories_hint');
        else fcCmGoToField('gcm_enabled');
    }

    // True while the note's link sends its change events. The tracker-categories select-all wiring then asks for no banner
    // preview (flexyconsent_projectSettingsPage): the link changes the form only and sends nothing, as on the panel, whose
    // region boxes have no preview. A merchant's click on a box still asks for one.
    let fcCmFormOnly = false;

    // The note's link: the tracker categories go on for the regions the note names, on the page only, each with the change
    // event a click sends (the select-all box, the coverage map, the Geo Preview and the status follow) but without the
    // banner preview a click asks for (fcCmFormOnly): nothing is sent, Save keeps it. Quebec following Canada is on once
    // Canada is and keeps following; a Quebec set apart is switched on by itself. They are the merchant's own now:
    // switching Consent Mode off no longer puts them back. A tracker-categories section the Configure dialog hid is shown
    // again, so the dialog reads the group as on. Returns the regions it changed.
    function fcTurnOnCategoriesForConflicts() {
        const regions = fcCategoriesOffRegions(fcConsentModeState());
        const changed = [];
        function turnOn(r) {
            const el = fcRegionEl('site_data_enable', r);
            if (!el || el.checked) return;
            if (r === 'qc') fcSetFollows('site_data_enable', 'qc', false);
            el.checked = true;
            changed.push(r);
            fcCmChanged(el);
        }
        fcCmFormOnly = true;
        try {
            regions.filter(function (r) { return r !== 'qc'; }).forEach(turnOn);
            fcSyncFollowers('site_data_enable');
            if (regions.indexOf('qc') >= 0) turnOn('qc');
        } finally {
            fcCmFormOnly = false;
        }
        fcCmAdded = fcCmAdded.filter(function (a) { return changed.indexOf(a.region) < 0; });
        const section = document.getElementById('fc_acc_browser_storage');
        if (changed.length && section && section.style && section.style.display === 'none') section.style.display = '';
        fcRenderConsentModeStatus();
        return changed;
    }

    function fcBindConsentModeSection() {
        const sw = document.getElementById('gcm_enabled');
        if (!sw || sw.fcCmBound) return;
        sw.fcCmBound = true;
        sw.addEventListener('change', function () {
            if (sw.checked) fcConsentModeSwitchedOn();
            else fcConsentModeSwitchedOff();
            fcRenderConsentModeStatus();
        });
        // The note's link changes the form only (fcTurnOnCategoriesForConflicts); Save keeps it.
        const turnOn = document.getElementById('gcm_categories_turn_on');
        if (turnOn) turnOn.addEventListener('click', function (e) {
            e.preventDefault();
            fcTurnOnCategoriesForConflicts();
        });
        // A region the merchant changes by hand is theirs: switching off no longer puts it back.
        document.addEventListener('change', function (event) {
            const id = event.target && event.target.id;
            if (id && event.isTrusted && /^site_data_/.test(id)) {
                fcCmAdded = fcCmAdded.filter(function (a) { return id !== 'site_data_enable_' + a.region && id !== 'site_data_select_all'; });
            }
        }, true);
        // Any other control the rules read: the regions, IAB TCF, the select-all boxes, the Configure dialog, the consent
        // switch at the top of the page, "Wait for update".
        ['change', 'input', 'click'].forEach(function (type) {
            document.addEventListener(type, function (e) {
                const id = e.target && e.target.id;
                if (!id || id === 'gcm_enabled') return;
                if (/^(site_data_|advertising_|consent_enabled$|gcm_wait_for_update$|fc_apply_consent_config$)/.test(id)) {
                    setTimeout(fcRenderConsentModeStatus, 0);
                }
            });
        });
    }

    // The save warning: Consent Mode on and no tracker category in any region. Resolves true to save, false to save
    // nothing (Cancel, Escape, a click beside the dialog).
    function fcConsentModeSaveOk() {
        const w = fcConsentModeWarnings(fcConsentModeState());
        if (!w.some(function (x) { return x.code === 'noCategories'; })) return Promise.resolve(true);
        const modal = document.getElementById('fc_cm_confirm_modal');
        const ok = document.getElementById('fc_cm_confirm_ok');
        const cancel = document.getElementById('fc_cm_confirm_cancel');
        if (!modal || !ok || !cancel) {
            return Promise.resolve(window.confirm(fcCmText('consentModeSaveConfirm', 'Consent Mode is on, but Tracker categories (cookie consent) is off in every region: visitors are never asked about Analytics or Marketing, and Google gets an answer only where IAB TCF runs. Save anyway?')));
        }
        const before = document.activeElement;
        return new Promise(function (resolve) {
            function done(answer) {
                modal.classList.remove('fc-open');
                ok.removeEventListener('click', onOk);
                cancel.removeEventListener('click', onCancel);
                modal.removeEventListener('click', onBackdrop);
                document.removeEventListener('keydown', onKey, true);
                if (before && before.focus) { try { before.focus(); } catch (e) { /* gone */ } }
                resolve(answer);
            }
            function onOk() { done(true); }
            function onCancel() { done(false); }
            function onBackdrop(e) { if (e.target === modal) done(false); }
            function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); done(false); } }
            ok.addEventListener('click', onOk);
            cancel.addEventListener('click', onCancel);
            modal.addEventListener('click', onBackdrop);
            document.addEventListener('keydown', onKey, true);
            modal.classList.add('fc-open');
            ok.focus();
        });
    }

    // End Google & Microsoft Consent Mode section.

    /*
     * First-layer notes (the panel's, owner decision 2026-12-04 #4.1-4.2 as re-decided 2026-12-07).
     *
     * #4.1, an info note: the server shows the privacy button to every visitor IAB TCF applies to (answer q = 1), whatever
     * "Display privacy button" says. So while that box is off and IAB TCF runs in any region of the form as it stands
     * (fcConsentModeState: Switzerland = the EU box, Quebec and the eight countries as they follow), the note under the
     * box (#privacy_button_tcf_note, its text in the page) says the setting is ignored for those visitors. It follows
     * every change of the box and of the IAB TCF rows (their select-all box, the Configure dialog's Apply) and the
     * settings load. Info only: nothing is blocked or saved.
     */
    function fcPrivacyButtonTcfNoteShown() {
        const button = document.getElementById('privacy_button');
        if (!button || button.checked) return false;
        const s = fcConsentModeState();
        return FC_CM_REGIONS.some(function (r) { return !!s.tcf[r]; });
    }

    function fcRenderPrivacyButtonTcfNote() {
        const note = document.getElementById('privacy_button_tcf_note');
        if (note) note.classList.toggle('d-none', !fcPrivacyButtonTcfNoteShown());
    }

    function fcBindPrivacyButtonTcfNote() {
        const note = document.getElementById('privacy_button_tcf_note');
        if (!note || note.fcBound) return;
        note.fcBound = true;
        ['change', 'input', 'click'].forEach(function (type) {
            document.addEventListener(type, function (e) {
                const id = e.target && e.target.id;
                if (id && /^(privacy_button$|advertising_|fc_apply_consent_config$)/.test(id)) setTimeout(fcRenderPrivacyButtonTcfNote, 0);
            });
        });
    }

    /*
     * Compliance warnings (the panel's fcComplianceWarnings, cmp-flexyconsent-web script.js; the server's
     * ComplianceWarnings.warnings): settings that leave visitors without what the law asks for, computed from the form so
     * they follow every click. tests/compliance-warnings.test.js runs the cases all three share
     * (tests/fixtures/compliance-warnings-cases.json, the panel's src/test/resources file byte for byte).
     * (1) tcfNoCategories: IAB TCF runs in the EU / EEA / UK or Switzerland (its IAB TCF box is the EU one) but the region's
     *     tracker categories are off: the consent answer then carries no cookie section there, so the site's own trackers
     *     that are not IAB TCF vendors run before the visitor decides.
     * (2) usNoOptOutLink: US laws apply ("Enable United States regulations (GPP)"), IAB TCF does not run for the US and
     *     "Display privacy button" is off: the US opt-out rows open only from that button or the site's own link, which
     *     cannot be detected from here.
     * Nothing applies while "Enable Consent Management" is off. The list goes at the top of the Consent & Privacy tab
     * (#compliance_warnings, each with "Show"), the US one also under "Display privacy button" on the General tab
     * (#privacy_button_us_note). Describes the form only: nothing is saved, blocked or asked.
     */
    const FC_CW_TCF_PRIOR_CONSENT_REGIONS = ['eu', 'ch'];

    // s = { cmpEnabled, privacyButton, usRegulation, siteData: {region: bool}, tcf: {region: bool} } (tcf.ch = tcf.eu).
    function fcComplianceWarnings(s) {
        const out = [];
        if (!s || !s.cmpEnabled) return out;
        const siteData = s.siteData || {}, tcf = s.tcf || {};
        const notHeld = FC_CW_TCF_PRIOR_CONSENT_REGIONS.filter(function (r) { return !!tcf[r] && !siteData[r]; });
        if (notHeld.length) out.push({ code: 'tcfNoCategories', regions: notHeld });
        if (!s.privacyButton && s.usRegulation && !tcf.us) out.push({ code: 'usNoOptOutLink' });
        return out;
    }

    // The form as the rules read it: the regions as fcConsentModeState resolves them (Switzerland's IAB TCF = the EU box,
    // the rows that follow another), the consent switch at the top of the page, the two boxes.
    function fcComplianceState() {
        const cm = fcConsentModeState();
        const button = document.getElementById('privacy_button');
        const us = document.getElementById('regulation_enable_us');
        return {
            cmpEnabled: cm.cmpEnabled,
            privacyButton: !!(button && button.checked),
            usRegulation: us ? !!us.checked : true,
            siteData: cm.siteData,
            tcf: cm.tcf
        };
    }

    // code -> [text key, English]; [regions] = the tracker-category toggles' names.
    const FC_CW_WARNING_TEXTS = {
        tcfNoCategories: ['complianceWarnTcfNoCategories', '[regions]: IAB TCF runs there, but tracker categories (cookie consent) are off, so your site\'s own trackers that are not IAB TCF vendors (analytics, pixels, embeds) are not held and run before the visitor decides. Turn tracker categories on there.'],
        usNoOptOutLink: ['complianceWarnUsNoOptOutLink', 'US visitors: the privacy button is off (General tab), and the US opt-out choices open only from that button or a link on your page, so without such a link visitors cannot opt out of the sale or sharing of their personal information, as US privacy laws require. We cannot check your pages for that link: make sure your site has one, e.g. a "Your Privacy Choices" link with the class btn-fc-adjust-pref or one that calls __fcapi(\'showPreferences\').']
    };

    function fcRenderComplianceWarnings() {
        const box = document.getElementById('compliance_warnings');
        const note = document.getElementById('privacy_button_us_note');
        if (!box && !note) return;
        const warnings = fcComplianceWarnings(fcComplianceState());
        if (note) {
            const us = warnings.some(function (w) { return w.code === 'usNoOptOutLink'; });
            const msg = us ? fcCmText(FC_CW_WARNING_TEXTS.usNoOptOutLink[0], FC_CW_WARNING_TEXTS.usNoOptOutLink[1]) : '';
            if (note.textContent !== msg) note.textContent = msg;   // a live region: rewritten only on a change
            note.classList.toggle('d-none', !us);
        }
        if (!box) return;
        const sig = JSON.stringify(warnings);
        if (box.fcCwSig === sig) return;   // a live region: rebuilt only on a change
        box.fcCwSig = sig;
        box.textContent = '';
        box.classList.toggle('d-none', !warnings.length);
        if (!warnings.length) return;
        const title = document.createElement('div');
        title.className = 'fw-semibold mb-1';
        title.textContent = fcCmText('complianceWarningsTitle', 'Check these consent settings:');
        box.appendChild(title);
        const list = document.createElement('ul');
        list.className = 'mb-0 ps-3';
        warnings.forEach(function (w) {
            const def = FC_CW_WARNING_TEXTS[w.code];
            if (!def) return;
            const li = document.createElement('li');
            li.setAttribute('data-code', w.code);
            li.appendChild(document.createTextNode(fcCmText(def[0], def[1], w.regions) + ' '));
            const link = document.createElement('a');
            link.href = '#';
            link.className = 'alert-link';
            link.textContent = fcCmText('consentModeShowField', 'Show');
            link.addEventListener('click', function (e) {
                e.preventDefault();
                fcCmGoToField(w.code === 'tcfNoCategories' ? 'site_data_enable_' + w.regions[0] : 'privacy_button');
            });
            li.appendChild(link);
            list.appendChild(li);
        });
        box.appendChild(list);
    }

    // Any control the rules read: the two boxes, the regions and their select-all boxes, the consent switch at the top of
    // the page, the Configure dialog's Apply (and the Consent Mode note's link, whose change events come from the regions).
    function fcBindComplianceWarnings() {
        const box = document.getElementById('compliance_warnings');
        if (!box || box.fcBound) return;
        box.fcBound = true;
        ['change', 'input', 'click'].forEach(function (type) {
            document.addEventListener(type, function (e) {
                const id = e.target && e.target.id;
                if (id && /^(privacy_button$|regulation_enable_us$|site_data_|advertising_|consent_enabled$|fc_apply_consent_config$)/.test(id)) {
                    setTimeout(fcRenderComplianceWarnings, 0);
                }
            });
        });
    }

    /*
     * #4.2, the banner wording check after a Save: once the Save has stored the site's own first-layer wording
     * (cmpBannerText: the default fields and every language draft; cmpExperiment: the A/B arm B while it runs),
     * FcFirstLayerWording (js/fc-first-layer-wording.js, the panel's file byte for byte) checks it against
     * "Display privacy button" and "Show "Reject all" on the first layer" as the form stands (a box missing from the page
     * checks nothing). Each mismatch kind gets ONE warning toast naming the matched words ([Words], each once), with
     * "Show" to the box; it stays until it is closed or the next successful save, which closes it before it checks again.
     * Nothing is blocked or asked. Returns how many warnings it shows: the Save then keeps the page open (the dashboard
     * it goes to otherwise would take them away).
     */
    const FC_FIRST_LAYER_WORDING_TEXTS = {
        button: ['firstLayerWordingButtonWarning', 'Your banner wording mentions the privacy button ([Words]), but "Display privacy button" is off. Visitors to whom IAB TCF does not apply will not see that button: turn it on or change the wording.', 'privacy_button'],
        reject: ['firstLayerWordingRejectWarning', 'Your banner wording mentions rejecting ([Words]), but the "Reject all" button on the first layer is off. Visitors in the United States and in other countries whose law does not require it will not see that button: turn it on or change the wording.', 'cmp_show_reject_all_home']
    };
    let fcFirstLayerWordingToasts = [];

    function fcFirstLayerWordingAfterSave(bannerText, experiment) {
        fcFirstLayerWordingToasts.forEach(function (t) { if (t && t.close) t.close(); });
        fcFirstLayerWordingToasts = [];
        const check = typeof window !== 'undefined' ? window.FcFirstLayerWording : null;
        if (!check || typeof check.issues !== 'function') return 0;
        function boxOn(id) {
            const el = document.getElementById(id);
            return el ? !!el.checked : undefined;
        }
        const found = check.issues({ bannerText: bannerText, experiment: experiment,
            privacyButtonOn: boxOn('privacy_button'), rejectAllOn: boxOn('cmp_show_reject_all_home') });
        ['button', 'reject'].forEach(function (kind) {
            const words = [], seen = {};
            (found[kind] || []).forEach(function (issue) {
                (issue.words || []).forEach(function (word) {
                    const key = String(word).toLowerCase();
                    if (!seen[key]) { seen[key] = true; words.push(String(word)); }
                });
            });
            if (!words.length) return;
            const def = FC_FIRST_LAYER_WORDING_TEXTS[kind];
            const msg = fcCmText(def[0], def[1]).split('[Words]').join(words.join(', '));
            fcFirstLayerWordingToasts.push(fcToast(msg, 'warning', {
                duration: 0,
                action: { label: fcCmText('consentModeShowField', 'Show'), onClick: function () { fcCmGoToField(def[2]); } }
            }));
        });
        return fcFirstLayerWordingToasts.length;
    }

    /*
     * Relaxed mode: ads before consent (backend J244, as in the web panel): ONE switch (owner 2026-10-16:
     * "Relaxed mode should not be per country, it should be a single checkbox otherwise settings will be too
     * complicated"), ON by default. The backend stores it only when it is switched OFF
     * (cmpAdvertisingSettings.relaxed = 0), so an absent value -- and a backend from before the setting -- reads as
     * on. A save sends null for on (the backend then keeps no value and the project follows the recommendation) and
     * 0 for off. Where IAB TCF is on for a country, the visitor's TCF choices decide there (the backend's rule; the
     * switch is not greyed out).
     */
    function fcLoadRelaxedMode(advertising) {
        const el = document.getElementById('relaxed_mode');
        if (!el) return;
        const v = advertising ? advertising.relaxed : undefined;
        el.checked = !(v === 0 || v === false || v === '0');
    }

    // undefined when the page has no switch: JSON.stringify then drops the field and the backend, which
    // deep-merges cmpAdvertisingSettings, keeps what it has stored.
    function fcCollectRelaxedMode() {
        const el = document.getElementById('relaxed_mode');
        if (!el) return undefined;
        return el.checked ? null : 0;
    }

    /*
     * Three per-project settings of the FlexyConsent panel (cmp-flexyconsent-web template_settings.jsp), each loaded from
     * project/get and a field of the project/config save ONLY when the page shows its control: a payload without the
     * field keeps the stored value (the panel's fcMspaSignatoryField / fcRegateOnWithdrawalFields / fcButtonPlacementField).
     */

    // Owner decision 19 (law watch #5) -- "this website has signed the IAB Multi-State Privacy Agreement". Off, the default
    // and every project's value until a merchant says otherwise: the US GPP sections say "not an MSPA-covered transaction"
    // (2 / 2 / 2) and __uspapi LSPA "N". On: covered, Opt-Out Option Mode (1 / 1 / 0) and "Y". Only a stored true ticks it.
    function fcLoadMspaSignatory(config) {
        const el = document.getElementById('cmp_mspa_signatory');
        if (el) el.checked = !!config && config.cmpMspaSignatory === true;
    }
    function fcMspaSignatoryField() {
        const el = document.getElementById('cmp_mspa_signatory');
        return el ? { cmpMspaSignatory: !!el.checked } : {};
    }

    // "Collect visitor statistics" (owner 2026-12-14, the panel's; cmpCollectStatistics = CMP_POPUP_STATISTICS_OFF "0").
    // On by default. Off: the server records no page views, popup views or visitors and the consent bundle stores no
    // visitor ID before a choice; each choice is still recorded; A/B tests are paused. A backend from before the setting
    // does not send the field: the row stays hidden and the Save never sends it (the stored value is not touched). Only
    // a boolean false is "off".
    // The Save sends the field only when the box differs from what the load (or the last successful Save) said: the
    // dashboard's "Switch statistics back on" may have stored true since this page loaded (another tab), and a Save of
    // anything else must not post the stale false back.
    let fcCollectStatisticsKnown = false;
    let fcCollectStatisticsLoaded = null;
    function fcLoadCollectStatistics(config) {
        const el = document.getElementById('cmp_collect_statistics');
        const row = document.getElementById('cmp_collect_statistics_row');
        fcCollectStatisticsKnown = !!el && !!config && typeof config.cmpCollectStatistics === 'boolean';
        fcCollectStatisticsLoaded = fcCollectStatisticsKnown ? config.cmpCollectStatistics : null;
        if (el) el.checked = !(fcCollectStatisticsKnown && config.cmpCollectStatistics === false);
        if (row && row.classList) row.classList.toggle('d-none', !fcCollectStatisticsKnown);
        fcRenderStatisticsAbPaused();
    }
    function fcCollectStatisticsField() {
        const el = document.getElementById('cmp_collect_statistics');
        if (!el || !fcCollectStatisticsKnown || !!el.checked === fcCollectStatisticsLoaded) return {};
        return { cmpCollectStatistics: !!el.checked };
    }
    // After a successful Save: what it sent is the stored value now.
    function fcCollectStatisticsSaved(field) {
        if (field && typeof field.cmpCollectStatistics === 'boolean') fcCollectStatisticsLoaded = field.cmpCollectStatistics;
    }
    // The note at the A/B test (Banner content) while the box is off as the form stands.
    function fcRenderStatisticsAbPaused() {
        const note = document.getElementById('fc_experiment_statistics_paused');
        const el = document.getElementById('cmp_collect_statistics');
        if (note && note.classList) note.classList.toggle('d-none', !(fcCollectStatisticsKnown && el && !el.checked));
    }
    function fcBindCollectStatistics() {
        const el = document.getElementById('cmp_collect_statistics');
        if (el) el.addEventListener('change', fcRenderStatisticsAbPaused);
    }

    // Decision 20 (law watch #7) -- CMP_REGATE_ON_WITHDRAWAL as a select: "auto" (the default: on a withdrawal, re-hide the
    // embeds the visitor had allowed and delete the declared first-party storage of the trackers they now refuse, for
    // visitors in the EU / EEA, the UK and Switzerland), "on" (everywhere), "off" (never). It replaces the on/off switch
    // "Hide embeds again when a visitor withdraws consent", whose "off" stood for the automatic default. A backend before
    // decision 20 sends only the boolean cmpRegateOnWithdrawal: true reads "on", anything else "auto".
    function fcRegateOnWithdrawalMode(config) {
        const m = config && config.cmpRegateOnWithdrawalMode;
        if (m === 'auto' || m === 'on' || m === 'off') return m;
        return config && config.cmpRegateOnWithdrawal === true ? 'on' : 'auto';
    }
    function fcLoadRegateOnWithdrawal(config) {
        const el = document.getElementById('cmp_regate_on_withdrawal_mode');
        if (el) el.value = fcRegateOnWithdrawalMode(config);
    }
    // The mode decides on a decision-20 backend; the old boolean (true only for "on") is for a backend before it.
    function fcRegateOnWithdrawalFields() {
        const el = document.getElementById('cmp_regate_on_withdrawal_mode');
        if (!el) return {};
        const mode = el.value === 'on' || el.value === 'off' ? el.value : 'auto';
        return { cmpRegateOnWithdrawalMode: mode, cmpRegateOnWithdrawal: mode === 'on' };
    }

    // Owner decision 25 -- where the buttons (Allow all / Reject all / Save) of the consent popup's Preferences screen sit.
    // "auto" (the default; the backend answers "auto" when nothing is stored, and stores "" for it) keeps them at the
    // bottom and moves them right under the category list only when the bottom row would be off screen or in the phone's
    // own navigation bar; "bottom" never moves them; "under" always puts them under the list. Anything else reads "auto".
    function fcButtonPlacementMode(value) {
        return value === 'bottom' || value === 'under' ? value : 'auto';
    }
    function fcLoadButtonPlacement(config) {
        const el = document.getElementById('cmp_button_placement');
        if (el) el.value = fcButtonPlacementMode(config && config.cmpPopupButtonPlacement);
    }
    function fcButtonPlacementField() {
        const el = document.getElementById('cmp_button_placement');
        return el ? { cmpPopupButtonPlacement: fcButtonPlacementMode(el.value) } : {};
    }

    // J78 consent UI v2 (the panel's #cmp_popup_ui_version) -- "Consent popup design": "classic" or "new". Since the owner's
    // 2026-12-04 decision the new design is for every project and the default of every new one (the backend stores "2" for
    // a project it creates, user/create and project/create): every visitor who gets the popup sees it -- cookie categories,
    // a US privacy section, the IAB TCF or IAB TCF Canada -- and gets the classic popup when it cannot load in time. The
    // backend answers "classic" / "new" and stores "" / "2"; only the literal "new" is the new design (an older backend
    // sends nothing: classic). cmpPopupUiVersionAllowed is still answered, always true now (the ad-site rule is gone); only
    // a boolean false hides the row (#cmp_popup_ui_version_row), true or a missing field shows it, and a hidden row is not
    // offered -- the save carries no field (the stored value stays) and the preview reads classic.
    // Sent with project/config only when the page shows the select, the row is offered AND the select holds a known value:
    // the settings load carried "new" or "classic" (junk is no design), or the merchant picked one. The select is
    // rendered on Classic, so a save after a failed or older load would otherwise post "classic" for a project that never
    // chose and undo the backend's new-project default; a payload without the field keeps the stored value. It is NOT
    // part of a project/preview (the server never reads a popup setting from the preview blob): the preview frame carries
    // the UNSAVED choice as &fcui=2 / &fcui=1 on its URL instead (the panel's getPreviewUrl), and the tab's Save commits it.
    let fcPopupUiVersionKnown = false;
    function fcPopupUiVersionMode(value) {
        return value === 'new' ? 'new' : 'classic';
    }
    function fcLoadPopupUiVersion(config) {
        const el = document.getElementById('cmp_popup_ui_version');
        if (el) el.value = fcPopupUiVersionMode(config && config.cmpPopupUiVersion);
        fcPopupUiVersionKnown = !!config && (config.cmpPopupUiVersion === 'new' || config.cmpPopupUiVersion === 'classic');
        const row = document.getElementById('cmp_popup_ui_version_row');
        if (row && row.classList) row.classList.toggle('d-none', !!config && config.cmpPopupUiVersionAllowed === false);
    }
    // The merchant picked a design in the select: from now on the save carries it.
    function fcPopupUiVersionPicked() {
        fcPopupUiVersionKnown = true;
    }
    // Hidden = not offered (the panel's fcPopupUiVersionOffered; the server no longer answers false).
    function fcPopupUiVersionOffered() {
        const row = document.getElementById('cmp_popup_ui_version_row');
        return !(row && row.classList && row.classList.contains('d-none'));
    }
    function fcPopupUiVersionField() {
        const el = document.getElementById('cmp_popup_ui_version');
        return el && fcPopupUiVersionKnown && fcPopupUiVersionOffered() ? { cmpPopupUiVersion: fcPopupUiVersionMode(el.value) } : {};
    }
    // The preview's &fcui= for the select's CURRENT (unsaved) choice: "2" = the new design, "1" = classic (also without
    // the select, and while the row is not offered).
    function fcPopupUiVersionPreviewParam() {
        const el = document.getElementById('cmp_popup_ui_version');
        return el && fcPopupUiVersionOffered() && fcPopupUiVersionMode(el.value) === 'new' ? '2' : '1';
    }
    // A preview URL with &fcui= set to the select's current choice and a fresh rand (a plain reload would keep the old
    // parameter).
    function fcPreviewUrlWithDesign(src) {
        const fcui = fcPopupUiVersionPreviewParam();
        let out = /([?&])fcui=[^&]*/.test(src) ? src.replace(/([?&])fcui=[^&]*/, '$1fcui=' + fcui)
            : src + (src.indexOf('?') === -1 ? '?' : '&') + 'fcui=' + fcui;
        out = /([?&])rand=[^&]*/.test(out) ? out.replace(/([?&])rand=[^&]*/, '$1rand=' + Math.random())
            : out + '&rand=' + Math.random();
        return out;
    }

    // ── J78 v2 customization awareness (the panel's block of the same name, cmp-flexyconsent-web script.js; owner
    // 2026-11-02: "template customization should be aware of old/new interface selection"; the field table with its
    // evidence: the panel repo's docs/j78-host-contract.md §7). The page follows the UNSAVED "Consent popup design" select
    // (#cmp_popup_ui_version): with "New" picked, a setting the new design does not use is DISABLED -- never hidden: the
    // classic popup still serves every visitor the new design cannot load for, so the value stays, is saved as it is
    // (fcButtonPlacementField reads .value, disabled or not) and still applies there -- with a one-line note; a setting it
    // treats differently gets a note; custom CSS aimed at classic markup gets a warning. Nothing here posts or saves; the
    // preview keeps following the select through &fcui= (fcPreviewUrlWithDesign).

    // Settings the new design reads nothing of. The theme is NOT here: the new design's themes are treated as honoured (§7).
    const FC_V2_UNUSED_FIELDS = ['cmp_button_placement'];
    // The banner position (#home_modal_location) as the new design draws it: bottom centre for any bottom one, else centre.
    const FC_V2_POSITIONS = { 'center': 'center', 'bottom': 'bottom', 'bottom-left': 'bottom', 'bottom-right': 'bottom' };
    // The classic ids / classes the new design keeps: custom CSS on these still reaches it. Any other #rfCmp… / #rf_cmp_… /
    // .rf-cmp-… / .fc-theme-… in custom CSS styles the classic popup only.
    const FC_V2_KEPT_SELECTORS = ['#rf_cmp_container', '#rfCmpPreferencesModal', '#rfCmpPreferencesTitle',
        '#rfCmpPreferencesCloseButton', '#rfCmpPreferencesButtonsRow', '#rfCmpPreferencesAcceptAllButton',
        '#rfCmpPreferencesRejectAllButton', '#rfCmpPreferencesSaveButton', '#rfCmpPreferencesCookiePolicyButton',
        '#rfCmpPrefPrivacyPolicyButton', '.rf-cmp-switch', '.rf-cmp-purpose', '.rf-cmp-link', '.rf-cmp-lang-selector',
        '.rf-cmp-powered-by', '.rf-cmp-ready'];
    let fcV2AwareBound = false;

    // New is picked in a select the page offers (a hidden row is not offered: classic, as fcPopupUiVersionOffered).
    function fcPopupUiVersionIsNew() {
        const el = document.getElementById('cmp_popup_ui_version');
        return !!el && !el.disabled && fcPopupUiVersionOffered() && el.value === 'new';
    }

    /** The classic-only selectors a custom CSS text names (comments ignored), in order of first use, each once. */
    function fcClassicOnlySelectors(css) {
        const text = String(css || '').replace(/\/\*[\s\S]*?\*\//g, ' ');
        const re = /([#.])((?:rfCmp|rf_cmp_|rf-cmp-|fc-theme-)[A-Za-z0-9_-]*)/g;
        const found = [];
        let m;
        while ((m = re.exec(text)) !== null) {
            const token = m[1] + m[2];
            if (FC_V2_KEPT_SELECTORS.indexOf(token) < 0 && found.indexOf(token) < 0) found.push(token);
        }
        return found;
    }

    function fcV2Show(el, on) {
        if (el) el.classList.toggle('d-none', !on);
    }

    function fcApplyPopupUiVersionAwareness() {
        const isNew = fcPopupUiVersionIsNew();
        FC_V2_UNUSED_FIELDS.forEach(function (id) {
            const el = document.getElementById(id);
            const noteId = 'fc_v2_note_' + id;
            if (el) {
                // only what this switched off is switched on again (another rule of the page may disable the field too)
                if (isNew && !el.disabled) { el.disabled = true; el.setAttribute('data-fc-v2-off', '1'); }
                else if (!isNew && el.getAttribute('data-fc-v2-off')) { el.disabled = false; el.removeAttribute('data-fc-v2-off'); }
                if (isNew) el.setAttribute('aria-describedby', noteId);
                else if (el.getAttribute('aria-describedby') === noteId) el.removeAttribute('aria-describedby');
            }
            document.querySelectorAll('[data-fc-v2-note-for="' + id + '"]').forEach(function (note) {
                note.id = noteId;
                fcV2Show(note, isNew);
            });
        });
        fcV2Show(document.getElementById('v2_design_note'), isNew);
        const pos = document.getElementById('home_modal_location');
        const posValue = (pos && pos.value) || 'center';
        fcV2Show(document.getElementById('v2_position_note'), isNew && FC_V2_POSITIONS[posValue] !== posValue);
        const warning = document.getElementById('v2_custom_css_warning');
        if (warning) {
            const css = document.getElementById('custom_css');
            // the custom CSS is served (to either design) only while "Enable customization" is on
            const customizing = document.getElementById('layout_properties_enabled');
            const found = isNew && css && (!customizing || customizing.checked) ? fcClassicOnlySelectors(css.value) : [];
            if (found.length) {
                const list = found.slice(0, 4).join(', ') + (found.length > 4 ? ', …' : '');
                warning.textContent = ((typeof flexyconsentData !== 'undefined' && flexyconsentData && flexyconsentData.popupUiV2CustomCssWarning)
                    || 'Your custom CSS targets the classic popup ([Selectors]). The new design has different markup, so these rules only style the classic popup, which visitors who do not get the new design still see.')
                    .split('[Selectors]').join(list);
            }
            fcV2Show(warning, found.length > 0);
        }
    }

    /** Once per page: follow the design select, the position, the custom CSS and its switch; and apply now (after a load). */
    function fcWatchPopupUiVersionAwareness() {
        if (!fcV2AwareBound) {
            fcV2AwareBound = true;
            [['cmp_popup_ui_version', 'change'], ['home_modal_location', 'change'], ['custom_css', 'input'], ['layout_properties_enabled', 'change']].forEach(function (p) {
                const el = document.getElementById(p[0]);
                if (el) el.addEventListener(p[1], fcApplyPopupUiVersionAwareness);
            });
        }
        fcApplyPopupUiVersionAwareness();
    }
    // End J78 v2 customization awareness.

    /*
     * "Vendors used on this website" (owner 2026-11-03; the panel's #vendor_selection_section, cmp-flexyconsent-web
     * docs/vendor-selection.md): the IAB TCF vendors and Google's Additional Consent providers this website's visitors are
     * told about and can consent to. "All" (the default) is saved as {mode: 'all'}, "Only the vendors I choose" as
     * {mode: 'selected', iab, google}. project/get answers cmpVendorSelection; a backend before the setting does not, and
     * then the card shows "All" and no save carries the field (a save without it keeps the stored value). The two lists
     * load on first need (the "Only" view shown on the Consent & Privacy tab) through the plugin's proxy, which reads them
     * with a GET (FC_Api::get_list); a list that fails keeps the loaded selection, and a save sends it unchanged. GVL and
     * Google names are third-party data: textContent only. No plan check (every plan, Free included). The panel's fcVs*.
     */
    const fcVs = {
        loaded: false,                          // the settings' cmpVendorSelection was read: only then is it saved
        mode: 'all',
        iab: new Set(),
        google: new Set(),
        tab: 'iab',
        lists: { iab: null, google: null },     // [{id, name}] once loaded
        state: { iab: 'idle', google: 'idle' }, // idle / loading / ok / failed
        rows: { iab: null, google: null },      // the built rows: {id, key, ids, el, cb}
        searchTimer: 0
    };
    const FC_VS_LISTS = ['iab', 'google'];
    const FC_VS_MAX_ID = { iab: 65535, google: 1000000 };
    const FC_VS_GOOGLE_VENDOR = 755;

    function fcVsText(key, fallback) {
        return (typeof flexyconsentData !== 'undefined' && flexyconsentData && flexyconsentData[key]) || fallback;
    }

    function fcVsShow(id, on) {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('d-none', !on);
    }

    /** What the server stores: ints in the list's id range, unique, ascending, at most 5,000. */
    function fcVsIds(list, which) {
        const out = new Set();
        (Array.isArray(list) ? list : []).forEach(function (v) {
            const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN);
            if (Number.isInteger(n) && n >= 1 && n <= FC_VS_MAX_ID[which]) out.add(n);
        });
        return Array.from(out).sort(function (a, b) { return a - b; }).slice(0, 5000);
    }

    /** Case and diacritics folded, for the search. */
    function fcVsFold(s) {
        return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    }

    const fcVsCollator = typeof Intl !== 'undefined' ? new Intl.Collator('en', { sensitivity: 'base', numeric: true }) : null;
    function fcVsSortRows(rows) {
        return rows.sort(function (a, b) {
            const c = fcVsCollator ? fcVsCollator.compare(a.name, b.name) : (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
            return c || a.id - b.id;
        });
    }

    /** The GVL's vendors (content.vendors of cmp/vendorlist), deleted ones left out. */
    function fcVsIabRows(gvl) {
        const vendors = gvl && gvl.vendors;
        if (!vendors || typeof vendors !== 'object') return null;
        const rows = [];
        Object.keys(vendors).forEach(function (k) {
            const v = vendors[k];
            const id = v ? Number(v.id) : NaN;
            if (v && !v.deletedDate && Number.isInteger(id) && id >= 1 && id <= FC_VS_MAX_ID.iab) rows.push({ id: id, name: String(v.name || '') });
        });
        return fcVsSortRows(rows);
    }

    /** Google's providers (content of cmp/gacproviders: [{i, n}]). */
    function fcVsGoogleRows(list) {
        if (!Array.isArray(list)) return null;
        const rows = [];
        list.forEach(function (p) {
            const id = p ? Number(p.i) : NaN;
            if (p && Number.isInteger(id) && id >= 1 && id <= FC_VS_MAX_ID.google) rows.push({ id: id, name: String(p.n || '') });
        });
        return fcVsSortRows(rows);
    }

    /** The settings' cmpVendorSelection: {mode: 'all'} or {mode: 'selected', iab, google}. Anything else (a backend before
     *  the field) leaves the card unloaded, so no save carries it and the stored value stays. */
    function fcLoadVendorSelection(v) {
        fcVs.loaded = !!v && typeof v === 'object';
        fcVs.mode = fcVs.loaded && v.mode === 'selected' ? 'selected' : 'all';
        fcVs.iab = new Set(fcVs.mode === 'selected' ? fcVsIds(v.iab, 'iab') : []);
        fcVs.google = new Set(fcVs.mode === 'selected' ? fcVsIds(v.google, 'google') : []);
        FC_VS_LISTS.forEach(function (w) { if (fcVs.lists[w]) fcVsBuildList(w); });
        fcVsRender();
    }

    /** The card is hidden while IAB TCF is off in every region (Switzerland's box is the EU one): no vendor is disclosed. */
    function fcVsSyncShown() {
        const card = document.getElementById('vendor_selection_section');
        if (!card) return;
        const on = FC_REGIONS.some(function (r) { const el = fcTcfEl(r); return !!(el && el.checked); });
        card.classList.toggle('d-none', !on);
        if (on) fcVsEnsureLists(false);
    }

    /** First need: "Only" is chosen, the card is shown and its tab is open. A failed list is asked again only on a retry
     *  (the radio, the tab shown), not on every region click. */
    function fcVsEnsureLists(retry) {
        const card = document.getElementById('vendor_selection_section');
        if (!card || card.classList.contains('d-none') || fcVs.mode !== 'selected') return;
        const pane = card.closest('.tab-pane');
        if (pane && !pane.classList.contains('active')) return;
        FC_VS_LISTS.forEach(function (w) {
            if (fcVs.state[w] === 'idle' || (retry && fcVs.state[w] === 'failed')) fcVsFetchList(w);
        });
    }

    /** One list through the plugin's proxy: the answer, or null when it did not come. */
    function fcVsRequest(which) {
        const path = which === 'iab' ? 'cmp/vendorlist' : 'cmp/gacproviders';
        return new Promise(function (resolve) {
            $.ajax({
                url: flexyconsentData.endpoint + path,
                type: 'POST',
                data: '{}',
                contentType: 'application/json; charset=utf-8',
                success: function (response) { resolve(response); },
                error: function () { resolve(null); }
            });
        });
    }

    async function fcVsFetchList(which) {
        fcVs.state[which] = 'loading';
        fcVsRenderTab();
        let rows = null;
        try {
            const body = await fcVsRequest(which);
            if (body && body.statusCode === 0) rows = which === 'iab' ? fcVsIabRows(body.content) : fcVsGoogleRows(body.content);
        } catch (e) {
            console.error('Vendor selection: the ' + which + ' list did not load: ' + e);
        }
        if (rows && rows.length) {
            fcVs.lists[which] = rows;
            fcVs.state[which] = 'ok';
            fcVsBuildList(which);
        } else {
            fcVs.state[which] = 'failed';
        }
        fcVsRenderTab();
        fcVsRenderNotes();
    }

    /** One row per vendor, built once into a fragment; the search and "Show selected only" only toggle `hidden`. Stored ids
     *  no longer on the list (a vendor left the GVL, a provider Google's list) come first, marked, and stay unless unticked. */
    function fcVsBuildList(which) {
        const box = document.getElementById('vendor_selection_list_' + which);
        const list = fcVs.lists[which];
        if (!box || !list) return;
        const chosen = fcVs[which];
        const known = new Set(list.map(function (r) { return r.id; }));
        const gone = Array.from(chosen).filter(function (id) { return !known.has(id); }).sort(function (a, b) { return a - b; })
            .map(function (id) { return { id: id, name: '', gone: true }; });
        const notOnList = fcVsText('vendorSelectionNotOnList', 'No longer on the list');
        const frag = document.createDocumentFragment();
        fcVs.rows[which] = gone.concat(list).map(function (r) {
            const row = document.createElement('div');
            row.className = 'form-check fc-vendor-selection-row';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.className = 'form-check-input';
            cb.id = 'vendor_selection_' + which + '_' + r.id;
            cb.value = String(r.id);
            cb.checked = chosen.has(r.id);
            const label = document.createElement('label');
            label.className = 'form-check-label';
            label.htmlFor = cb.id;
            const name = document.createElement('span');
            name.textContent = r.gone ? notOnList : r.name;
            if (r.gone) name.className = 'fst-italic';
            const num = document.createElement('span');
            num.className = 'text-muted small ms-1';
            num.textContent = '#' + r.id;
            label.appendChild(name);
            label.appendChild(num);
            row.appendChild(cb);
            row.appendChild(label);
            frag.appendChild(row);
            return { id: r.id, key: fcVsFold(r.name), ids: String(r.id), el: row, cb: cb };
        });
        box.textContent = '';
        box.appendChild(frag);
        fcVsFilter(which);
    }

    /** The search matches a name (folded, anywhere) or an id (from its start, "#" optional). */
    function fcVsFilter(which) {
        const rows = fcVs.rows[which];
        if (!rows) return;
        const search = document.getElementById('vendor_selection_search');
        const q = fcVsFold(search ? search.value.trim() : '').replace(/^#/, '');
        const only = document.getElementById('vendor_selection_show_selected');
        const onlySelected = !!(only && only.checked);
        for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const show = (!q || r.key.indexOf(q) >= 0 || r.ids.indexOf(q) === 0) && (!onlySelected || r.cb.checked);
            if (r.el.hidden === show) r.el.hidden = !show;
        }
    }

    function fcVsRender() {
        const all = document.getElementById('vendor_selection_mode_all');
        const selected = document.getElementById('vendor_selection_mode_selected');
        if (all) all.checked = fcVs.mode !== 'selected';
        if (selected) selected.checked = fcVs.mode === 'selected';
        // Not loaded (a backend before the setting, or no settings yet): the card reads "All" and no save carries the
        // field, so a choice here would be dropped without a word. The radios stay greyed until a load brings it.
        [all, selected].forEach(function (r) { if (r) r.disabled = !fcVs.loaded; });
        fcVsShow('vendor_selection_body', fcVs.mode === 'selected');
        fcVsRenderTab();
        fcVsRenderNotes();
        fcVsSyncShown();
    }

    function fcVsRenderTab() {
        const which = fcVs.tab;
        FC_VS_LISTS.forEach(function (w) {
            const tab = document.getElementById('vendor_selection_tab_' + w);
            if (tab) {
                tab.classList.toggle('active', w === which);
                tab.setAttribute('aria-selected', String(w === which));
                tab.tabIndex = w === which ? 0 : -1;
            }
            const box = document.getElementById('vendor_selection_list_' + w);
            if (box) box.hidden = w !== which;
        });
        const panel = document.getElementById('vendor_selection_panel');
        if (panel) panel.setAttribute('aria-labelledby', 'vendor_selection_tab_' + which);
        fcVsShow('vendor_selection_google_note', which === 'google');
        const state = fcVs.state[which];
        const status = document.getElementById('vendor_selection_status');
        if (status) {
            const msg = state === 'loading' ? fcVsText('vendorSelectionLoading', 'Loading the vendor lists…')
                : state === 'failed' ? fcVsText('vendorSelectionLoadFailed', 'The vendor lists could not be loaded. Your saved selection is kept. Please try again later.')
                : '';
            if (status.textContent !== msg) status.textContent = msg;
            status.classList.toggle('d-none', !msg);
            status.classList.toggle('text-danger', state === 'failed');
            status.classList.toggle('text-muted', state !== 'failed');
        }
        // A list not (yet) on the page cannot be searched or changed: its selection stays as loaded.
        ['vendor_selection_search', 'vendor_selection_show_selected', 'vendor_selection_select_shown', 'vendor_selection_clear'].forEach(function (id) {
            const el = document.getElementById(id);
            if (el) el.disabled = state !== 'ok';
        });
        fcVsRenderCount();
    }

    function fcVsRenderCount() {
        const el = document.getElementById('vendor_selection_count');
        if (!el) return;
        const rows = fcVs.state[fcVs.tab] === 'ok' ? fcVs.rows[fcVs.tab] : null;
        const msg = rows ? fcVsText('vendorSelectionCount', '[selectedCount] of [totalCount] selected')
            .split('[selectedCount]').join(fcVs[fcVs.tab].size.toLocaleString())
            .split('[totalCount]').join(rows.length.toLocaleString()) : '';
        if (el.textContent !== msg) el.textContent = msg;
    }

    function fcVsRenderNotes() {
        fcVsShow('vendor_selection_google_missing', fcVs.mode === 'selected' && !fcVs.iab.has(FC_VS_GOOGLE_VENDOR));
        if (fcVs.mode !== 'selected' || fcVsHasIabVendor()) fcVsShow('vendor_selection_error', false);
    }

    /** "Only" needs one IAB vendor the consent answer can disclose. Once the IAB list is on the page, a stored id no
     *  longer on it (the vendor left the GVL) does not count; while it is not, the stored ids do. */
    function fcVsHasIabVendor() {
        if (fcVs.state.iab !== 'ok' || !fcVs.lists.iab) return fcVs.iab.size > 0;
        return fcVs.lists.iab.some(function (r) { return fcVs.iab.has(r.id); });
    }

    function fcVsShowTab(which) {
        fcVs.tab = which;
        fcVsRenderTab();
        fcVsFilter(which);
    }

    function fcVsRegionChanged(e) {
        if (e.target && /^advertising_/.test(e.target.id || '')) setTimeout(fcVsSyncShown, 0);
    }

    /** Once per page: the radios, the tabs, the search, the rows; the IAB TCF region boxes show / hide the card. */
    function fcBindVendorSelection() {
        const card = document.getElementById('vendor_selection_section');
        if (!card || card.getAttribute('data-vs-bound')) return;
        card.setAttribute('data-vs-bound', '1');
        // The card's controls are its own: the page's change handlers do not see them (1,700+ rows).
        card.addEventListener('change', function (e) {
            e.stopPropagation();
            const t = e.target;
            if (t.name === 'vendor_selection_mode') {
                if (!fcVs.loaded) { fcVsRender(); return; }   // greyed: nothing would be saved
                fcVs.mode = t.value === 'selected' ? 'selected' : 'all';
                fcVsRender();
                fcVsEnsureLists(true);
                return;
            }
            if (t.id === 'vendor_selection_show_selected') {
                fcVsFilter(fcVs.tab);
                return;
            }
            const m = /^vendor_selection_(iab|google)_(\d+)$/.exec(t.id || '');
            if (!m) return;
            if (t.checked) fcVs[m[1]].add(Number(m[2]));
            else fcVs[m[1]].delete(Number(m[2]));
            fcVsRenderCount();
            fcVsRenderNotes();
        });
        card.addEventListener('input', function (e) { e.stopPropagation(); });
        const search = document.getElementById('vendor_selection_search');
        if (search) {
            search.addEventListener('input', function () {
                clearTimeout(fcVs.searchTimer);
                fcVs.searchTimer = setTimeout(function () { fcVsFilter(fcVs.tab); }, 150);
            });
            // Enter in the search box must not submit the settings form.
            search.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    clearTimeout(fcVs.searchTimer);
                    fcVsFilter(fcVs.tab);
                }
            });
        }
        const selectShown = document.getElementById('vendor_selection_select_shown');
        if (selectShown) selectShown.addEventListener('click', function () {
            // A search typed within the debounce is applied first: only its matches are ticked.
            clearTimeout(fcVs.searchTimer);
            fcVsFilter(fcVs.tab);
            (fcVs.rows[fcVs.tab] || []).forEach(function (r) {
                if (!r.el.hidden && !r.cb.checked) {
                    r.cb.checked = true;
                    fcVs[fcVs.tab].add(r.id);
                }
            });
            fcVsRenderCount();
            fcVsRenderNotes();
        });
        const clear = document.getElementById('vendor_selection_clear');
        if (clear) clear.addEventListener('click', function () {
            (fcVs.rows[fcVs.tab] || []).forEach(function (r) { r.cb.checked = false; });
            fcVs[fcVs.tab].clear();
            fcVsFilter(fcVs.tab);
            fcVsRenderCount();
            fcVsRenderNotes();
        });
        const tabs = Array.from(card.querySelectorAll('[data-vs-list]'));
        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () { fcVsShowTab(tab.getAttribute('data-vs-list')); });
            tab.addEventListener('keydown', function (e) {
                const i = tabs.indexOf(tab);
                const next = e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length] : e.key === 'ArrowLeft' ? tabs[(i + tabs.length - 1) % tabs.length]
                    : e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : null;
                if (!next) return;
                e.preventDefault();
                fcVsShowTab(next.getAttribute('data-vs-list'));
                next.focus();
            });
        });
        // An IAB TCF box, its "Select all" (which ticks the boxes after this capture listener runs, and is also changed by
        // the Configure dialog with an event that does not bubble), the settings load: show or hide the card after them.
        document.addEventListener('change', fcVsRegionChanged, true);
        const pageTab = document.getElementById('fc-tab-consent');
        if (pageTab) pageTab.addEventListener('shown.bs.tab', function () { fcVsEnsureLists(true); });
        fcVsRender();
    }

    /** Save in "Only" mode with no IAB vendor (ids no longer on the list do not count) is refused here: TCF needs one
     *  disclosed vendor. The error is shown, nothing is sent. Not while the card is hidden (IAB TCF off everywhere). */
    function fcVendorSelectionSaveOk() {
        const card = document.getElementById('vendor_selection_section');
        const bad = !!card && fcVs.loaded && fcVs.mode === 'selected' && !fcVsHasIabVendor() && !card.classList.contains('d-none');
        fcVsShow('vendor_selection_error', bad);
        if (bad) {
            fcVsShowTab('iab');
            fcCmGoToField('vendor_selection_error');
        }
        return !bad;
    }

    /** The selection as a field of the project/config save: only when the card exists and its state was loaded. "Only"
     *  with no IAB vendor on the list (possible only while the card is hidden) is left out, so the stored value stays. */
    function fcVendorSelectionField() {
        if (!document.getElementById('vendor_selection_section') || !fcVs.loaded) return {};
        if (fcVs.mode !== 'selected') return { cmpVendorSelection: { mode: 'all' } };
        const iab = fcVsIds(Array.from(fcVs.iab), 'iab');
        if (!iab.length || !fcVsHasIabVendor()) return {};
        return { cmpVendorSelection: { mode: 'selected', iab: iab, google: fcVsIds(Array.from(fcVs.google), 'google') } };
    }
    // End vendor selection.

    /*
     * "Purpose restrictions" (owner decision S13, the panel's #purpose_restrictions_section and fcPr*, cmp-flexyconsent-web
     * docs/tcf-publisher-restrictions.md): per IAB TCF purpose 2-11 "No restriction", "Require consent" (purposes 2, 7-11,
     * where the TCF allows legitimate interest) or "Not allowed". project/get answers cmpTcfPurposeRestrictions
     * {"2":"requireConsent","7":"notAllowed"} ({} = none); the Save posts the whole map. A backend before the setting does
     * not answer it: the selects stay greyed and no save carries the field (a save without it keeps the stored value).
     * The rows are rendered by the page (pages/projectSettingsPage.php); the card is hidden while IAB TCF is off everywhere.
     */
    const FC_PR_PURPOSES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const FC_PR_LI_ALLOWED = [2, 7, 8, 9, 10, 11];
    const fcPr = { loaded: false, values: {} };

    /** The config's value read as the server stores it: purpose -> 'requireConsent' | 'notAllowed' (anything else dropped). */
    function fcPrParse(v) {
        const out = {};
        if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
        Object.keys(v).forEach(function (k) {
            const p = Number(k);
            if (FC_PR_PURPOSES.indexOf(p) < 0) return;
            if (v[k] === 'notAllowed') out[p] = 'notAllowed';
            else if (v[k] === 'requireConsent' && FC_PR_LI_ALLOWED.indexOf(p) >= 0) out[p] = 'requireConsent';
        });
        return out;
    }

    /** A config without the field (a server before it) leaves the card unloaded: greyed, and no save posts it. */
    function fcLoadPurposeRestrictions(v) {
        fcPr.loaded = !!v && typeof v === 'object' && !Array.isArray(v);
        fcPr.values = fcPr.loaded ? fcPrParse(v) : {};
        FC_PR_PURPOSES.forEach(function (p) {
            const sel = document.getElementById('purpose_restriction_' + p);
            if (!sel) return;
            sel.value = fcPr.values[p] || 'none';
            sel.disabled = !fcPr.loaded;
        });
        fcPrSyncShown();
    }

    /** Hidden while IAB TCF is off in every region (Switzerland's box is the EU one), as the vendor selection is. */
    function fcPrSyncShown() {
        const card = document.getElementById('purpose_restrictions_section');
        if (!card) return;
        const on = FC_REGIONS.some(function (r) { const el = fcTcfEl(r); return !!(el && el.checked); });
        card.classList.toggle('d-none', !on);
    }

    function fcPrRegionChanged(e) {
        if (e.target && /^advertising_/.test(e.target.id || '')) setTimeout(fcPrSyncShown, 0);
    }

    /** Once per page: the IAB TCF region boxes (their "Select all", the Configure dialog, the load) show or hide the card. */
    function fcBindPurposeRestrictions() {
        const card = document.getElementById('purpose_restrictions_section');
        if (!card || card.getAttribute('data-pr-bound')) return;
        card.setAttribute('data-pr-bound', '1');
        document.addEventListener('change', fcPrRegionChanged, true);
        fcPrSyncShown();
    }

    /** The restrictions as a field of the project/config save: only when the card exists and its state was loaded (the
     *  whole map; a purpose with no restriction is left out). Sent while the card is hidden too, unchanged. */
    function fcPurposeRestrictionsField() {
        if (!document.getElementById('purpose_restrictions_section') || !fcPr.loaded) return {};
        const out = {};
        FC_PR_PURPOSES.forEach(function (p) {
            const sel = document.getElementById('purpose_restriction_' + p);
            const v = sel ? sel.value : (fcPr.values[p] || 'none');
            if (v === 'notAllowed' || (v === 'requireConsent' && FC_PR_LI_ALLOWED.indexOf(p) >= 0)) out[String(p)] = v;
        });
        return { cmpTcfPurposeRestrictions: out };
    }
    // End purpose restrictions.

    /*
     * "Only show the banner on my listed websites" (J278, the panel's #cmp_listed_hosts_only and fcListedHosts*): on = the
     * banner works only on the accepted websites (their www twin and subdomains); any other host gets nothing and is not
     * added as pending. project/get answers cmpListedHostsOnly (true only for a stored "1") and listedHostsWebsites
     * [{name, accepted}], what turning it on would cost. A backend before the setting answers neither: the switch stays
     * hidden and no save carries the field (a save without it keeps the stored value). A save carries it only when the
     * box differs from the stored value (the loaded one, then the last one saved: fcListedHostsOnlySaved), as
     * fcCollectStatisticsField does: support, the panel or another tab may have switched it on since this page loaded, and a
     * Save of anything else must not post the stale value back.
     */
    const fcListedHosts = { loaded: false, websites: null, stored: null };

    function fcLoadListedHostsOnly(config) {
        const row = document.getElementById('cmp_listed_hosts_only_row');
        const el = document.getElementById('cmp_listed_hosts_only');
        fcListedHosts.loaded = !!config && typeof config.cmpListedHostsOnly === 'boolean';
        fcListedHosts.websites = config && Array.isArray(config.listedHostsWebsites) ? config.listedHostsWebsites : null;
        fcListedHosts.stored = fcListedHosts.loaded ? config.cmpListedHostsOnly : null;
        if (el) el.checked = fcListedHosts.loaded && config.cmpListedHostsOnly === true;
        if (row) row.classList.toggle('d-none', !fcListedHosts.loaded);
    }

    /** The question before the switch goes on, or null when it takes the banner off no website: it lists the websites
     *  the server does not accept (pending or rejected), or says the banner stops everywhere when none is accepted. No
     *  list (an older server) or every website accepted: no question. The panel's fcListedHostsOnlyConfirmText. */
    function fcListedHostsOnlyConfirmText(websites) {
        if (!Array.isArray(websites) || websites.length === 0) return null;
        const t = function (key, english) { return (typeof flexyconsentData !== 'undefined' && flexyconsentData && flexyconsentData[key]) || english; };
        const accepted = websites.filter(function (w) { return w && w.accepted === true; });
        if (accepted.length === 0) return t('listedHostsOnlyConfirmNone', 'Turn this on? None of your websites is accepted, so the banner will stop showing everywhere.');
        const others = websites.filter(function (w) { return w && w.accepted !== true; }).map(function (w) { return String(w.name || ''); }).filter(Boolean);
        if (others.length === 0) return null;
        return t('listedHostsOnlyConfirm', 'Turn this on? The banner will stop showing on these websites, which are not accepted: [websites]')
            .split('[websites]').join(others.join(', '));
    }

    /** Once per page: the switch going on asks first (window.confirm, the names as text); Cancel leaves it off. */
    function fcBindListedHostsOnly() {
        const el = document.getElementById('cmp_listed_hosts_only');
        if (!el || el.getAttribute('data-lh-bound')) return;
        el.setAttribute('data-lh-bound', '1');
        el.addEventListener('change', function () {
            if (!el.checked) return;
            const msg = fcListedHostsOnlyConfirmText(fcListedHosts.websites);
            if (msg && !window.confirm(msg)) el.checked = false;
        });
    }

    /** The switch as a field of the project/config save: only once a settings load has carried it, and only when the
     *  merchant changed it from the stored value. */
    function fcListedHostsOnlyField() {
        const el = document.getElementById('cmp_listed_hosts_only');
        if (!el || !fcListedHosts.loaded || !!el.checked === fcListedHosts.stored) return {};
        return { cmpListedHostsOnly: !!el.checked };
    }

    /** After a successful save: the field it carried (if any) is the stored value now. */
    function fcListedHostsOnlySaved(field) {
        if (field && typeof field.cmpListedHostsOnly === 'boolean') fcListedHosts.stored = field.cmpListedHostsOnly;
    }
    // End listed hosts only.

    // Keep every loaded field, including future sections and fields within the editable sections.
    let fcOtherUsSections = {};
    let fcNewUsDefaults = FC_US_DEFAULTS;
    let fcUsNationalValues = null;
    let fcUsTouched = new Set();
    function fcMarkUsField(id) { fcUsTouched.add(id); }
    function fcCloneUsJson(value) { return JSON.parse(JSON.stringify(value)); }

    // "Apply US National settings to all states" — a saved switch (cmpSectionPreferences.applyNationalToAll, the panel's
    // us_nat_apply_to_all_states since 2026-10-21; the backend copies US National into every state on each save while it
    // is on). While it is on every state shows US National's choices and its selects are disabled (not hidden).
    function fcSyncUsStatesWithNational() {
        const sw = document.getElementById('us_nat_apply_to_all_states');
        const on = !!(sw && sw.checked);
        if (on && !fcUsNationalValues) fcUsNationalValues = {};
        FC_US_SECTIONS.forEach(function (section) {
            if (section.key === 'usNat') return;
            ['personal_data', 'sensitive_data', 'targeted_ads'].forEach(function (field) {
                if (field === 'targeted_ads' && !section.ads) return;
                const el = document.getElementById(section.prefix + '_' + field);
                const nat = document.getElementById('us_nat_' + field);
                if (!el) return;
                if (on && !Object.prototype.hasOwnProperty.call(fcUsNationalValues, section.prefix + '_' + field)) fcUsNationalValues[section.prefix + '_' + field] = el.value;
                if (on && nat) el.value = nat.value;
                if (!on && fcUsNationalValues && Object.prototype.hasOwnProperty.call(fcUsNationalValues, section.prefix + '_' + field)) el.value = fcUsNationalValues[section.prefix + '_' + field];
                el.disabled = on;
            });
        });
        if (!on) fcUsNationalValues = null;
    }

    function fcLoadUsSections(stored, advertisingUs) {
        fcOtherUsSections = fcCloneUsJson(stored || {});
        fcUsNationalValues = null;
        fcUsTouched = new Set();
        fcNewUsDefaults = { simplificationPersonalData: 0, targetedAdvertising: Number(advertisingUs) === 1 ? 0 : 1, sensitiveData: Number(advertisingUs) === 1 ? 0 : 1 };
        const sw = document.getElementById('us_nat_apply_to_all_states');
        const apply = !!stored && [1, true, '1', 'true'].indexOf(stored.applyNationalToAll) >= 0;
        if (sw) sw.checked = apply;
        // US National phase 2, step A (the server's UsSectionPreferences.sectionFor, the panel's loadUsSectionPreferences):
        // while the switch is on, a state with no section of its own gets US National's stored choices. Its draft starts
        // there, marked as a choice, so unticking shows what visitors got and a Save posts it; a field US National lacks
        // keeps the mode default, as on the server.
        const nat = stored && stored.usNat && typeof stored.usNat === 'object' && !Array.isArray(stored.usNat) ? stored.usNat : null;
        FC_US_SECTIONS.forEach(function (section, index) {
            const defaults = fcNewUsDefaults;
            const saved = (stored && stored[section.key]) ? stored[section.key] : {};
            const fromNational = !!(apply && sw && nat && section.key !== 'usNat' && !Object.prototype.hasOwnProperty.call(stored, section.key));
            const fromNat = function (el, key) {
                if (!fromNational || !Object.prototype.hasOwnProperty.call(nat, key)) return;
                el.value = String(nat[key]);
                fcMarkUsField(el.id);
            };

            const pd = document.getElementById(section.prefix + '_personal_data');
            if (pd) {
                pd.value = String(saved.simplificationPersonalData !== undefined
                    ? saved.simplificationPersonalData
                    : defaults.simplificationPersonalData);
                fromNat(pd, 'simplificationPersonalData');
            }

            const sd = document.getElementById(section.prefix + '_sensitive_data');
            if (sd) {
                sd.value = String(saved.sensitiveData !== undefined
                    ? saved.sensitiveData
                    : defaults.sensitiveData);
                fromNat(sd, 'sensitiveData');
            }

            if (section.ads) {
                const ta = document.getElementById(section.prefix + '_targeted_ads');
                if (ta) {
                    ta.value = String(saved.targetedAdvertising !== undefined
                        ? saved.targetedAdvertising
                        : defaults.targetedAdvertising);
                    fromNat(ta, 'targetedAdvertising');
                }
            }
        });
    }

    function fcRefreshUsMode(advertisingUs) {
        const dual = Number(advertisingUs) === 1;
        const next = { simplificationPersonalData: 0, targetedAdvertising: dual ? 0 : 1, sensitiveData: dual ? 0 : 1 };
        FC_US_SECTIONS.forEach(function (section) {
            const saved = fcOtherUsSections[section.key] || {};
            const fields = { personal_data: 'simplificationPersonalData', sensitive_data: 'sensitiveData' };
            if (section.ads) fields.targeted_ads = 'targetedAdvertising';
            Object.keys(fields).forEach(function (suffix) {
                const id = section.prefix + '_' + suffix, key = fields[suffix];
                const el = document.getElementById(id);
                if (!el || Object.prototype.hasOwnProperty.call(saved, key) || fcUsTouched.has(id)) return;
                const mirrored = fcUsNationalValues && Object.prototype.hasOwnProperty.call(fcUsNationalValues, id);
                const value = mirrored ? fcUsNationalValues[id] : el.value;
                if (value === String(fcNewUsDefaults[key])) {
                    if (mirrored) fcUsNationalValues[id] = String(next[key]);
                    else el.value = String(next[key]);
                }
            });
        });
        fcNewUsDefaults = next;
        fcSyncUsStatesWithNational();
    }

    function fcCollectUsSections() {
        const out = fcCloneUsJson(fcOtherUsSections);
        const sw = document.getElementById('us_nat_apply_to_all_states');
        const apply = !!(sw && sw.checked);
        FC_US_SECTIONS.forEach(function (section, index) {
            const saved = fcOtherUsSections[section.key];
            const entry = fcCloneUsJson(saved && typeof saved === 'object' ? saved : {});
            const fields = { personal_data: 'simplificationPersonalData', sensitive_data: 'sensitiveData' };
            if (section.ads) fields.targeted_ads = 'targetedAdvertising';
            Object.keys(fields).forEach(function (field) {
                const el = document.getElementById(section.prefix + '_' + field);
                if (!el) return;
                const key = fields[field], value = Number(el.value);
                // An unrelated save must not turn an absent state/field into an explicit override.
                if (apply || fcUsTouched.has(section.prefix + '_' + field) || Object.prototype.hasOwnProperty.call(entry, key) || value !== fcNewUsDefaults[key]) entry[key] = value;
            });
            if (Object.keys(entry).length) out[section.key] = entry;
        });
        if (sw) out.applyNationalToAll = apply ? 1 : 0;
        return out;
    }

    /* ------------------------------------------------------------------
     * Geo Preview
     *
     * A preview-only tool: it renders the consent message as a visitor from a
     * chosen region would see it, based on the advertising and browser-storage
     * settings currently on the form. It persists nothing.
     *
     * The region groups are derived from which advertising_* and
     * site_data_enable_* checkboxes are ticked, mirroring the web panel so the
     * two stay in step.
     * ------------------------------------------------------------------ */
    const FC_GEO_LANGUAGES = [
        { code: 'en', name: 'English' }, { code: 'fr', name: 'Français' }, { code: 'de', name: 'Deutsch' },
        { code: 'es', name: 'Español' }, { code: 'it', name: 'Italiano' }, { code: 'pt', name: 'Português' },
        { code: 'nl', name: 'Nederlands' }, { code: 'pl', name: 'Polski' }, { code: 'cs', name: 'Čeština' },
        { code: 'da', name: 'Dansk' }, { code: 'sv', name: 'Svenska' }, { code: 'fi', name: 'Suomi' },
        { code: 'el', name: 'Ελληνικά' }, { code: 'hu', name: 'Magyar' }, { code: 'ro', name: 'Română' },
        { code: 'sk', name: 'Slovenčina' }, { code: 'sl', name: 'Slovenščina' }, { code: 'bg', name: 'Български' },
        { code: 'hr', name: 'Hrvatski' }, { code: 'et', name: 'Eesti' }, { code: 'lv', name: 'Latviešu' },
        { code: 'lt', name: 'Lietuvių' }, { code: 'mt', name: 'Malti' }, { code: 'ga', name: 'Gaeilge' },
        { code: 'tr', name: 'Türkçe' }, { code: 'ja', name: '日本語' }, { code: 'zh', name: '中文' },
        { code: 'ko', name: '한국어' }, { code: 'ar', name: 'العربية' }, { code: 'he', name: 'עברית' },
        { code: 'ru', name: 'Русский' }, { code: 'uk', name: 'Українська' }, { code: 'no', name: 'Norsk' }
    ];

    const FC_EU_COUNTRIES = {
        at: 'Austria', be: 'Belgium', bg: 'Bulgaria', hr: 'Croatia', cy: 'Cyprus',
        cz: 'Czechia', dk: 'Denmark', ee: 'Estonia', fi: 'Finland', fr: 'France',
        de: 'Germany', gr: 'Greece', hu: 'Hungary', ie: 'Ireland', it: 'Italy',
        lv: 'Latvia', lt: 'Lithuania', lu: 'Luxembourg', mt: 'Malta', nl: 'Netherlands',
        pl: 'Poland', pt: 'Portugal', ro: 'Romania', sk: 'Slovakia', si: 'Slovenia',
        es: 'Spain', se: 'Sweden', gb: 'United Kingdom', no: 'Norway', is: 'Iceland',
        li: 'Liechtenstein', ch: 'Switzerland'
    };

    // States with a dedicated server-side implementation. California is CCPA
    // (gppUsCa); the rest fall through to usnat (gppUsNat).
    const FC_US_STATES_IMPLEMENTED = {
        '': 'US National (usnat — MSPA catch-all)',
        ca: 'California (CCPA)', va: 'Virginia (VCDPA)', co: 'Colorado (CPA)',
        ut: 'Utah (UCPA)', ct: 'Connecticut (CTDPA)', tx: 'Texas (TDPSA)',
        or: 'Oregon (OCPA)', mt: 'Montana (MCDPA)', de: 'Delaware (DPDPA)',
        ia: 'Iowa (ICDPA)', nh: 'New Hampshire (SB255)', nj: 'New Jersey (NJDPA)',
        tn: 'Tennessee (TIPA)', mn: 'Minnesota (MCDPA)', ne: 'Nebraska (NDPA)',
        fl: 'Florida (FDBR)', other: 'Other US state (falls through to usnat)'
    };
    const FC_US_STATES_IMPLEMENTED_ORDER = ['', 'ca', 'va', 'co', 'ut', 'ct', 'tx', 'or', 'mt', 'de', 'ia', 'nh', 'nj', 'tn', 'mn', 'ne', 'fl', 'other'];

    // Regions producing identical TCF EU v2 encoding when advertising is on.
    // Canada and the US are state/section-aware and stay separate.
    const FC_TCF_REGION_COUNTRIES = {
        eu: FC_EU_COUNTRIES, br: { br: 'Brazil' }, za: { za: 'South Africa' },
        jp: { jp: 'Japan' }, ch: { ch: 'Switzerland' }, au: { au: 'Australia' },
        kr: { kr: 'South Korea' }, th: { th: 'Thailand' }, in: { in: 'India' }, tr: { tr: 'Turkey' }
    };
    const FC_TCF_REGION_LABELS = {
        eu: 'EU/EEA', br: 'Brazil', za: 'South Africa', jp: 'Japan', ch: 'Switzerland',
        au: 'Australia', kr: 'South Korea', th: 'Thailand', in: 'India', tr: 'Turkey'
    };
    const FC_OTHERS_SAMPLE_COUNTRIES = { mx: 'Mexico', sg: 'Singapore', ng: 'Nigeria', ar: 'Argentina', id: 'Indonesia' };

    function fcGeoText(key, fallback) {
        return (flexyconsentData && flexyconsentData[key]) || fallback;
    }

    /**
     * Build the geo-preview region groups from the current consent settings.
     *
     * Pure: it takes two predicates rather than reading the DOM, so the group
     * logic can be exercised without a page. This is the intricate part -- the
     * five TCF sub-groups, the state-aware US group, Canada, and the
     * site-data-only / no-consent catch-alls -- so it is unit tested directly.
     *
     * @param {function} advCheckedBox   (regionCode) => bool  that region's IAB TCF box ticked? (asked for "eu" on Switzerland's behalf)
     * @param {function} siteDataChecked (regionCode) => bool  browser storage on?
     * @return {object[]} Ordered groups: {id, label, countries, info, defaultCountry, defaultState?, states?, stateOrder?}
     */
    function fcBuildGeoGroups(advCheckedBox, siteDataChecked) {
        // Switzerland's IAB TCF state is the EU box's (FC_TCF_SAME_AS, backend J248).
        const advChecked = function (code) { return advCheckedBox(FC_TCF_SAME_AS[code] || code); };
        const t = fcGeoText;
        const advUs = advChecked('us');
        const advCa = advChecked('ca');
        const advQc = advChecked('qc');
        const advOthers = advChecked('others');
        const gcmCa = siteDataChecked('ca');
        const gcmQc = siteDataChecked('qc');
        const gcmOthers = siteDataChecked('others');
        // Quebec (J129): previewed as a visitor in Quebec (gs=qc), who also gets French first when the browser lists it
        const quebec = { qc: t('geoCountryQc', 'Quebec') };

        const groups = [];

        function tcfSubgroup(id, label, description, countries, defaultCountry) {
            if (!Object.keys(countries).length) return;
            groups.push({
                id: id, label: label, countries: countries,
                info: '<b>' + t('geoTcfHeader', 'TCF EU v2') + ' — ' + description + '</b><br>'
                    + t('geoTcfInfo', 'Blocking modal, explicit consent required.'),
                defaultCountry: countries[defaultCountry] ? defaultCountry : Object.keys(countries)[0],
                defaultState: ''
            });
        }

        // 1a. Europe/EEA, UK & Switzerland (one IAB TCF switch: FC_EU_COUNTRIES carries Switzerland)
        const euGroupCountries = {};
        if (advChecked('eu')) Object.assign(euGroupCountries, FC_EU_COUNTRIES);
        tcfSubgroup('tcf_eu', t('geoGroupEu', 'Europe / EEA, UK & Switzerland'), t('geoGroupEuDesc', 'GDPR / UK GDPR / FADP'), euGroupCountries, 'de');

        // 1b. Asia-Pacific
        const apacCountries = {};
        if (advChecked('jp')) apacCountries.jp = 'Japan';
        if (advChecked('kr')) apacCountries.kr = 'South Korea';
        if (advChecked('th')) apacCountries.th = 'Thailand';
        if (advChecked('in')) apacCountries.in = 'India';
        if (advChecked('au')) apacCountries.au = 'Australia';
        tcfSubgroup('tcf_apac', t('geoGroupApac', 'Asia-Pacific'), t('geoGroupApacDesc', 'APPI / PIPA / PDPA / DPDP / Privacy Act'), apacCountries, 'jp');

        // 1c. Americas
        const americasCountries = {};
        if (advChecked('br')) americasCountries.br = 'Brazil';
        if (advOthers) { americasCountries.mx = 'Mexico'; americasCountries.ar = 'Argentina'; }
        tcfSubgroup('tcf_americas', t('geoGroupAmericas', 'Americas'), t('geoGroupAmericasDesc', 'LGPD + publisher-enabled global TCF'), americasCountries, 'br');

        // 1d. Africa, Middle East & Turkey
        const meaCountries = {};
        if (advChecked('za')) meaCountries.za = 'South Africa';
        if (advChecked('tr')) meaCountries.tr = 'Turkey';
        if (advOthers) meaCountries.ng = 'Nigeria';
        tcfSubgroup('tcf_africa_me', t('geoGroupAfricaMe', 'Africa, Middle East & Turkey'), t('geoGroupAfricaMeDesc', 'POPIA / KVKK + publisher-enabled global TCF'), meaCountries, 'za');

        // 1e. Rest of World
        const rowCountries = {};
        if (advOthers) { rowCountries.sg = 'Singapore'; rowCountries.id = 'Indonesia'; }
        tcfSubgroup('tcf_row', t('geoGroupRow', 'Rest of World'), t('geoGroupRowDesc', 'Publisher-enabled global TCF'), rowCountries, 'sg');

        // 2. United States — state-aware, always present.
        groups.push({
            id: 'us',
            label: advUs ? t('geoGroupUsDual', 'United States (TCF + GPP)') : t('geoGroupUsGpp', 'United States (GPP opt-outs)'),
            countries: { us: t('geoCountryUs', 'United States') },
            states: FC_US_STATES_IMPLEMENTED,
            stateOrder: FC_US_STATES_IMPLEMENTED_ORDER,
            info: advUs
                ? '<b>' + t('geoUsDualHeader', 'TCF EU v2 + GPP US sections') + '</b> — ' + t('geoUsDualInfo', 'Blocking TCF modal plus GPP opt-outs.')
                : '<b>' + t('geoUsGppHeader', 'GPP US state opt-outs') + '</b> — ' + t('geoUsGppInfo', 'Non-blocking, opt-out model.'),
            defaultCountry: 'us', defaultState: ''
        });

        // 3. Canada — only when advertising_ca is on.
        if (advCa) {
            groups.push({
                id: 'ca_tcf', label: t('geoGroupCanada', 'Canada — TCF + GPP TCF-CA'),
                countries: { ca: t('geoCountryCa', 'Canada') },
                info: '<b>' + t('geoCanadaHeader', 'TCF EU v2 + GPP TCF-CA (Section 5)') + '</b> — ' + t('geoCanadaInfo', 'Blocking modal.'),
                defaultCountry: 'ca', defaultState: ''
            });
        }
        if (advQc) {
            groups.push({
                id: 'qc_tcf', label: t('geoGroupQuebec', 'Quebec — TCF + GPP TCF-CA'),
                countries: { ca: t('geoCountryCa', 'Canada') }, states: quebec,
                info: '<b>' + t('geoCanadaHeader', 'TCF EU v2 + GPP TCF-CA (Section 5)') + '</b> — ' + t('geoCanadaInfo', 'Blocking modal.'),
                defaultCountry: 'ca', defaultState: 'qc'
            });
        }

        // 4. Site-data-only regions (browser storage on, advertising off).
        const siteDataPrefix = t('geoSiteDataPrefix', 'Site data consent only — ');
        const siteDataInfo = '<b>' + t('geoSiteDataHeader', 'Site data consent') + '</b> — ' + t('geoSiteDataInfo', 'Cookie categories only, no IAB TCF/GPP.');
        Object.keys(FC_TCF_REGION_COUNTRIES).forEach(function (code) {
            if (!advChecked(code) && siteDataChecked(code)) {
                groups.push({
                    id: 'sitedata_only_' + code,
                    label: siteDataPrefix + t('geoRegion_' + code, FC_TCF_REGION_LABELS[code]),
                    countries: FC_TCF_REGION_COUNTRIES[code], info: siteDataInfo,
                    defaultCountry: Object.keys(FC_TCF_REGION_COUNTRIES[code])[0], defaultState: ''
                });
            }
        });
        if (!advCa && gcmCa) {
            groups.push({
                id: 'sitedata_only_ca', label: siteDataPrefix + t('geoCountryCa', 'Canada'),
                countries: { ca: t('geoCountryCa', 'Canada') }, info: siteDataInfo, defaultCountry: 'ca', defaultState: ''
            });
        }
        if (!advQc && gcmQc) {
            groups.push({
                id: 'sitedata_only_qc', label: siteDataPrefix + t('geoCountryQc', 'Quebec'),
                countries: { ca: t('geoCountryCa', 'Canada') }, states: quebec, info: siteDataInfo, defaultCountry: 'ca', defaultState: 'qc'
            });
        }
        if (!advOthers && gcmOthers) {
            groups.push({
                id: 'sitedata_only_others', label: siteDataPrefix + t('geoGroupRow', 'Rest of World'),
                countries: FC_OTHERS_SAMPLE_COUNTRIES, info: siteDataInfo,
                defaultCountry: Object.keys(FC_OTHERS_SAMPLE_COUNTRIES)[0], defaultState: ''
            });
        }

        // 5. No-consent catch-all (neither advertising nor browser storage).
        const noConsentPrefix = t('geoNoConsentPrefix', 'No consent popup — ');
        const noConsentInfo = '<b>' + t('geoNoConsentHeader', 'No consent required') + '</b> — ' + t('geoNoConsentInfo', 'No popup shown; only the privacy button, if enabled.');
        Object.keys(FC_TCF_REGION_COUNTRIES).forEach(function (code) {
            if (!advChecked(code) && !siteDataChecked(code)) {
                groups.push({
                    id: 'no_consent_' + code,
                    label: noConsentPrefix + t('geoRegion_' + code, FC_TCF_REGION_LABELS[code]),
                    countries: FC_TCF_REGION_COUNTRIES[code], info: noConsentInfo,
                    defaultCountry: Object.keys(FC_TCF_REGION_COUNTRIES[code])[0], defaultState: ''
                });
            }
        });
        if (!advCa && !gcmCa) {
            groups.push({
                id: 'no_consent_ca', label: noConsentPrefix + t('geoCountryCa', 'Canada'),
                countries: { ca: t('geoCountryCa', 'Canada') }, info: noConsentInfo, defaultCountry: 'ca', defaultState: ''
            });
        }
        if (!advQc && !gcmQc) {
            groups.push({
                id: 'no_consent_qc', label: noConsentPrefix + t('geoCountryQc', 'Quebec'),
                countries: { ca: t('geoCountryCa', 'Canada') }, states: quebec, info: noConsentInfo, defaultCountry: 'ca', defaultState: 'qc'
            });
        }
        if (!advOthers && !gcmOthers) {
            groups.push({
                id: 'no_consent_others', label: noConsentPrefix + t('geoGroupRow', 'Rest of World'),
                countries: FC_OTHERS_SAMPLE_COUNTRIES, info: noConsentInfo,
                defaultCountry: Object.keys(FC_OTHERS_SAMPLE_COUNTRIES)[0], defaultState: ''
            });
        }

        return groups;
    }

    /**
     * Wire up the Geo Preview section on the settings page.
     *
     * @param {string|number} projectId       Current project id.
     * @param {string} accessKey              config.accessKey from project/get.
     * @param {Array}  availableLanguages     Languages from project/get (may be empty).
     */
    function fcInitGeoPreview(projectId, accessKey, availableLanguages) {
        const section = document.getElementById('geo_preview_section');
        if (!section || !projectId) return;

        const groupSelect = document.getElementById('geo_preview_group');
        const countrySelect = document.getElementById('geo_preview_country');
        const stateSelect = document.getElementById('geo_preview_state');
        const langSelect = document.getElementById('geo_preview_lang');
        const countryContainer = document.getElementById('geo_preview_country_container');
        const stateContainer = document.getElementById('geo_preview_state_container');
        const infoCard = document.getElementById('geo_preview_info');
        const infoContent = document.getElementById('geo_preview_info_content');
        const frame = document.getElementById('geo_preview_frame');

        function populateLanguages() {
            const langs = (availableLanguages && availableLanguages.length) ? availableLanguages : FC_GEO_LANGUAGES;
            langSelect.innerHTML = '<option value="">' + fcGeoText('geoLangAuto', 'Auto (use browser default)') + '</option>';
            langs.forEach(function (l) {
                const code = l.code || l.shortCode || l;
                const name = l.name || code;
                const opt = document.createElement('option');
                opt.value = code;
                opt.textContent = name + ' (' + code + ')';
                langSelect.appendChild(opt);
            });
        }

        function populateGroups() {
            const groups = fcBuildGeoGroups(
                function (code) { const el = document.getElementById('advertising_' + code); return !!(el && el.checked); },
                function (code) { const el = document.getElementById('site_data_enable_' + code); return !!(el && el.checked); }
            );
            groupSelect.innerHTML = '<option value="" disabled selected>' + fcGeoText('geoSelectRegion', 'Select a region...') + '</option>';
            groups.forEach(function (g) {
                const opt = document.createElement('option');
                opt.value = g.id;
                opt.textContent = g.label;
                groupSelect.appendChild(opt);
            });
            groupSelect._groups = groups;
        }

        function selectedGroup() {
            return (groupSelect._groups || []).filter(function (g) { return g.id === groupSelect.value; })[0] || null;
        }

        function refresh() {
            const country = countrySelect.value || '';
            const state = stateSelect.value || '';
            const lang = langSelect.value || '';
            if (!country) return;

            // clear=1 wipes stored consent so every region switch renders as a
            // fresh visitor and the auto-popup shows.
            const src = 'https://panel.flexyconsent.com/consent/panel/views/consent_preview.jsp'
                + '?pid=' + encodeURIComponent(projectId)
                + '&key=' + encodeURIComponent(accessKey || '')
                + '&gc=' + encodeURIComponent(country)
                + '&gs=' + encodeURIComponent(state)
                + (lang ? '&gl=' + encodeURIComponent(lang) : '')
                + '&clear=1&rand=' + Math.random();
            frame.setAttribute('src', src);
        }

        groupSelect.addEventListener('change', function () {
            const group = selectedGroup();
            if (!group) return;

            const countries = group.countries || {};
            const keys = Object.keys(countries);
            if (keys.length > 1) {
                countryContainer.classList.remove('d-none');
                countrySelect.innerHTML = '';
                keys.sort(function (a, b) { return countries[a].localeCompare(countries[b]); });
                keys.forEach(function (code) {
                    const opt = document.createElement('option');
                    opt.value = code; opt.textContent = countries[code];
                    countrySelect.appendChild(opt);
                });
                countrySelect.value = Object.prototype.hasOwnProperty.call(countries, group.defaultCountry) ? group.defaultCountry : keys[0];
            } else {
                countryContainer.classList.add('d-none');
                countrySelect.innerHTML = '<option value="' + keys[0] + '">' + countries[keys[0]] + '</option>';
            }

            if (group.states && Object.keys(group.states).length) {
                stateContainer.classList.remove('d-none');
                stateSelect.innerHTML = '';
                let stateKeys;
                if (group.stateOrder && group.stateOrder.length) {
                    stateKeys = group.stateOrder.filter(function (k) { return Object.prototype.hasOwnProperty.call(group.states, k); });
                } else {
                    stateKeys = Object.keys(group.states);
                    stateKeys.sort(function (a, b) { return group.states[a].localeCompare(group.states[b]); });
                }
                stateKeys.forEach(function (code) {
                    const opt = document.createElement('option');
                    opt.value = code; opt.textContent = group.states[code];
                    stateSelect.appendChild(opt);
                });
                stateSelect.value = Object.prototype.hasOwnProperty.call(group.states, group.defaultState || '') ? (group.defaultState || '') : stateKeys[0];
            } else {
                stateContainer.classList.add('d-none');
                stateSelect.innerHTML = '';
            }

            infoCard.classList.remove('d-none');
            infoContent.innerHTML = group.info;
            refresh();
        });

        countrySelect.addEventListener('change', refresh);
        stateSelect.addEventListener('change', refresh);
        langSelect.addEventListener('change', refresh);

        // Rebuild groups whenever a consent region toggle changes.
        FC_REGIONS.forEach(function (code) {
            ['advertising_' + code, 'site_data_enable_' + code].forEach(function (id) {
                const el = document.getElementById(id);
                if (el) el.addEventListener('change', populateGroups);
            });
        });

        // Geo Preview lives in its own tab now, so it is always visible -- no
        // inner collapse to toggle.

        populateLanguages();
        populateGroups();
    }

    /**
     * Reload the settings preview iframe.
     *
     * The iframe is served from panel.flexyconsent.com, so it is cross-origin
     * to wp-admin. Reaching into contentWindow.location.reload() throws a
     * SecurityError there -- which is why the preview never refreshed on a live
     * site. Re-assigning src reloads it without touching the framed document.
     */
    function fcReloadPreviewFrame() {
        const frame = document.getElementById('preview_frame');
        if (!frame || !frame.getAttribute('src')) return;

        const src = frame.getAttribute('src');
        const base = src.replace(/([?&])rand=[^&]*/, '$1rand=' + Math.random());
        frame.setAttribute('src', base === src
            ? src + (src.indexOf('?') === -1 ? '?' : '&') + 'rand=' + Math.random()
            : base);
    }

    /* ------------------------------------------------------------------
     * Cookie storage types
     *
     * Mirrors the backend's numbering. Note there is deliberately no 4.
     * ------------------------------------------------------------------ */
    const FC_STORAGE_TYPES = [
        { id: 1, labelKey: 'storageTypeCookie' },
        { id: 2, labelKey: 'storageTypeLocal' },
        { id: 3, labelKey: 'storageTypeSession' },
        { id: 5, labelKey: 'storageTypePixel' }
    ];

    function fcStorageTypeLabel(value) {
        const match = FC_STORAGE_TYPES.filter(function (t) { return t.id === Number(value || 1); })[0];
        return match ? flexyconsentData[match.labelKey] : flexyconsentData.storageTypeCookie;
    }

    /* ------------------------------------------------------------------
     * Cookie import / export
     *
     * A Cookie Manager row uses the scanned rows' field names, which are
     * what the backend stores: category, vendorProduct (the product name),
     * scripts (a list of URL patterns), privacyUrl, vendor, retentionPeriod,
     * storageType, wildcardMatch, wildcardPattern. The list load still sends
     * the old names beside them (type, displayName, script) and an older
     * export file may carry only those; fcCanonicalCookieRow reads them once
     * and drops them, so a save never sends one field under two names (an
     * edit spread over the loaded row once posted the new category as "type"
     * beside the loaded "category", and the backend kept the old one).
     * ------------------------------------------------------------------ */
    const FC_COOKIE_EXPORT_FIELDS = [
        'name', 'vendorProduct', 'category', 'retentionPeriod', 'storageType',
        'custom', 'description', 'vendor', 'privacyUrl', 'scripts', 'id'
    ];

    /**
     * One list of URL patterns from every shape the field has had: a list,
     * the column's JSON text, or URLs one per line.
     *
     * @param {*} v
     * @return {string[]}
     */
    function fcCookieScriptList(v) {
        if (Array.isArray(v)) {
            return v.map(function (s) { return String(s == null ? '' : s).trim(); })
                .filter(function (s) { return s !== ''; });
        }
        if (v === undefined || v === null) return [];
        const text = String(v).trim();
        if (text.charAt(0) === '[') {
            try {
                const parsed = JSON.parse(text);
                if (Array.isArray(parsed)) return fcCookieScriptList(parsed);
            } catch (e) { /* read as text below */ }
        }
        return text.split('\n').map(function (s) { return s.trim(); })
            .filter(function (s) { return s !== ''; });
    }

    /**
     * A row in the canonical field names, with the old aliases dropped.
     * A display name that is just the cookie name was the old form's
     * default, so it means no product.
     *
     * @param {object} row Loaded, imported or edited row.
     * @return {object} A copy; the input is not changed.
     */
    function fcCanonicalCookieRow(row) {
        if (!row || typeof row !== 'object') return row;
        const out = Object.assign({}, row);
        if (out.category === undefined || out.category === null) out.category = out.type;
        if (out.vendorProduct === undefined || out.vendorProduct === null) {
            out.vendorProduct = (out.displayName && out.displayName !== out.name) ? out.displayName : '';
        }
        out.scripts = fcCookieScriptList(out.scripts !== undefined && out.scripts !== null ? out.scripts : out.script);
        delete out.type;
        delete out.typeKey;
        delete out.displayName;
        delete out.script;
        return out;
    }

    /** The entry's title in the list: its product name, else its cookie name. */
    function fcCookieLabel(cookie) {
        return (cookie && (cookie.vendorProduct || cookie.name)) || '';
    }

    /** The rows the list shows, in the canonical names. */
    function fcCookieListRows(resources) {
        return (Array.isArray(resources) ? resources : []).map(fcCanonicalCookieRow)
            .filter(function (row) { return row && typeof row === 'object' && (row.name || row.category); });
    }

    /**
     * Whether a freshly loaded row is the one on screen: the same id, or
     * (a row without one) the same cookie name and storage type.
     */
    function fcSameCookieRow(row, cookie) {
        if (!row || !cookie) return false;
        if (row.id !== undefined && row.id !== null && cookie.id !== undefined && cookie.id !== null) {
            return String(row.id) === String(cookie.id);
        }
        return row.name === cookie.name && Number(row.storageType || 1) === Number(cookie.storageType || 1);
    }

    function fcExportCookies(cookies) {
        if (!cookies || !cookies.length) {
            flexyconsentResponse('alert-warning', flexyconsentData['noCookiesToExport']);
            return;
        }

        const payload = cookies.map(fcCanonicalCookieRow).map(function (cookie) {
            const out = {};
            FC_COOKIE_EXPORT_FIELDS.forEach(function (field) {
                if (cookie[field] !== undefined) out[field] = cookie[field];
            });
            return out;
        });

        const stamp = new Date().toISOString().split('T')[0];
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = 'cookies-export-' + stamp + '.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    function fcGenerateCookieId() {
        return 'fc_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    }

    /**
     * Normalise one entry from an imported file into a cookie record in the
     * canonical field names. The file may use either set of names (an export
     * from this manager before 2026-10-17, the web panel or the Shopify app).
     *
     * @param {object} raw Parsed entry.
     * @return {object|null} Cookie record, or null when it has no name.
     */
    function fcNormaliseImportedCookie(raw) {
        if (!raw || typeof raw !== 'object') return null;

        const name = typeof raw.name === 'string' ? raw.name.trim() : '';
        if (!name) return null;

        const row = fcCanonicalCookieRow(Object.assign({}, raw, { name: name }));

        let description = {};
        if (row.description && typeof row.description === 'object') {
            description = row.description;
        } else if (typeof row.description === 'string' && row.description) {
            description = { en_uk: row.description };
        }

        return {
            name: name,
            vendorProduct: typeof row.vendorProduct === 'string' ? row.vendorProduct.trim() : '',
            category: row.category || 'Other',
            retentionPeriod: row.retentionPeriod || 'Session',
            storageType: Number(row.storageType) || 1,
            custom: true,
            description: description,
            vendor: row.vendor || '',
            privacyUrl: row.privacyUrl || '',
            scripts: row.scripts,
            id: row.id || fcGenerateCookieId()
        };
    }

    /**
     * Merge imported cookies into the existing list.
     *
     * @param {object[]} existing Current cookies (read into the canonical names).
     * @param {object[]} imported Normalised imported cookies.
     * @param {boolean} replace   Replace same-named cookies rather than keeping both.
     * @return {{resources: object[], added: number, replaced: number}}
     */
    function fcMergeImportedCookies(existing, imported, replace) {
        const importedNames = imported.map(function (c) { return c.name; });

        let kept = existing.map(fcCanonicalCookieRow);
        let replaced = 0;

        if (replace) {
            const before = kept.length;
            kept = kept.filter(function (c) { return importedNames.indexOf(c.name) === -1; });
            replaced = before - kept.length;
        }

        return {
            resources: kept.concat(imported),
            added: imported.length - replaced,
            replaced: replaced
        };
    }

    /* ------------------------------------------------------------------
     * Websites (project-domain records)
     *
     * Policy URLs belong to the domain, not the project, because a project
     * can serve several domains and each needs its own cookie and privacy
     * policy links. Rows carry their domainId so a save knows whether to
     * create or update, and removed ids are tracked for deletion.
     * ------------------------------------------------------------------ */
    const fcRemovedDomainIds = [];

    function fcAddDomainRow(domain) {
        const template = document.getElementById('domain_row_template');
        const body = document.getElementById('domains_body');
        if (!template || !body) return null;

        const row = template.content.firstElementChild.cloneNode(true);

        if (domain && domain.id) {
            row.dataset.domainId = String(domain.id);
        }

        const settings = (domain && domain.settings) ? domain.settings : {};

        row.querySelector('.domain-name').value = (domain && domain.domainName) ? domain.domainName : '';
        row.querySelector('.domain-cookie-policy').value = settings.cookiePolicyUrl || '';
        row.querySelector('.domain-privacy-policy').value = settings.privacyPolicyUrl || '';
        row.querySelector('.domain-privacy-policy').addEventListener('input', fcSyncPrivacyPolicyMissing);

        row.querySelector('.remove-domain').addEventListener('click', function () {
            const id = row.dataset.domainId;
            if (id) fcRemovedDomainIds.push(Number(id));
            row.remove();
            fcSyncDomainsEmptyState();
        });

        body.appendChild(row);
        fcSyncDomainsEmptyState();

        return row;
    }

    /**
     * The banner's privacy policy link is required in several regions (the note under the websites table names them):
     * a warning while a website's privacy policy URL is empty, as on the panel's Website Settings page. Run when rows
     * come and go and as the merchant types; it never blocks a save.
     */
    function fcSyncPrivacyPolicyMissing() {
        const warning = document.getElementById('privacy_policy_missing');
        if (!warning) return;
        const fields = document.querySelectorAll('#domains_body .flexyconsent-domain-row .domain-privacy-policy');
        const missing = Array.prototype.some.call(fields, function (f) { return String(f.value || '').trim() === ''; });
        warning.classList.toggle('d-none', !missing);
    }

    function fcSyncDomainsEmptyState() {
        fcSyncPrivacyPolicyMissing();
        const body = document.getElementById('domains_body');
        const empty = document.getElementById('domains_empty');
        if (!body || !empty) return;
        empty.classList.toggle('d-none', body.children.length > 0);
    }

    /** Read the website rows, skipping any with a blank domain. */
    function fcCollectDomains() {
        const rows = document.querySelectorAll('#domains_body .flexyconsent-domain-row');

        return Array.prototype.map.call(rows, function (row) {
            return {
                id: row.dataset.domainId ? Number(row.dataset.domainId) : null,
                domainName: row.querySelector('.domain-name').value.trim(),
                cookiePolicyUrl: row.querySelector('.domain-cookie-policy').value.trim(),
                privacyPolicyUrl: row.querySelector('.domain-privacy-policy').value.trim()
            };
        }).filter(function (d) { return d.domainName !== ''; });
    }

    /** Keep a "select all" box in sync with the boxes it controls. */
    function fcWireSelectAll(masterId, prefix, onChange) {
        const master = document.getElementById(masterId);
        if (!master) return;

        const boxes = FC_REGIONS.map(function (r) { return fcRegionEl(prefix, r); }).filter(Boolean);

        master.addEventListener('change', function () {
            boxes.forEach(function (b) { b.checked = master.checked; });
            if (onChange) onChange();
        });

        boxes.forEach(function (b) {
            b.addEventListener('change', function () {
                master.checked = boxes.every(function (x) { return x.checked; });
                if (onChange) onChange();
            });
        });

        master.checked = boxes.length > 0 && boxes.every(function (x) { return x.checked; });
    }

    // A row the merchant changed by hand (its box, or its card — see the card click handler) no longer follows its leader.
    function fcSetApartByClick(id) {
        ['advertising', 'site_data_enable'].forEach(function (prefix) {
            const follows = fcFollowsFor(prefix);
            Object.keys(follows).forEach(function (region) {
                if (id === prefix + '_' + region) fcSetFollows(prefix, region, false);
            });
        });
    }

    // Capture phase: a click on Quebec (or a country following "Other countries") sets it apart before any other change
    // handler reads (and re-syncs) the boxes; a change on Canada (on "Other countries") carries its following boxes.
    document.addEventListener('change', function (e) {
        const id = e.target && e.target.id;
        if (!id) return;
        ['advertising', 'site_data_enable'].forEach(function (prefix) {
            const follows = fcFollowsFor(prefix);
            Object.keys(follows).forEach(function (region) {
                if (id === prefix + '_' + region && e.isTrusted) fcSetFollows(prefix, region, false);
                else if (id === prefix + '_' + follows[region]) fcSyncFollowers(prefix);
            });
        });
    }, true);
    /**
     * Init Functions
     */
    function flexyconsent_init() {
        $('body').addClass('flexyconsent');
    }
    /**
     * Start Page
     */
    function flexyconsent_startPage() {
        $('#continue').click(function () {
            $.ajax({
                url: flexyconsentData.endpoint + 'users',
                type: 'POST',
                data: JSON.stringify(
                    {
                        url: window.location.href,
                        type: 'cmp',
                        projectTypeId: 2,
                        source: 'wordpress'
                    }
                ),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    response = response
                    if (response.statusCode == 0) {
                        var options = [];
                        options.push({ key: 'email', value: response.content.email });
                        options.push({ key: 'apiKey', value: response.content.apiKey });
                        options.push({ key: 'projectId', value: response.content.projectId });
                        // options.push({ key: 'script', value: response.content.pageCodeWithoutScript, decrypted: true });
                        options.push({ key: 'scriptSrc', value: response.content.pageCodeScriptUrl, decrypted: true });
                        options.push({ key: 'enabled', value: 'true' });
                        saveOptionsAndGoPage(options, "projectSettingsPage");
                    } else if (flexyconsentData.responseMessages[response.statusCode]) {
                        flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                    } else {
                        flexyconsentResponse('alert-danger', response.statusMessage);
                    }
                },
                error: function (error) {
                    console.log(error);
                    flexyconsentResponse('alert-danger', error.statusText);
                }
            });
        });
    }

    /**
     * User Settings Page
     */
    function flexyconsent_userSettingsPage() {

        var userSettingsPage = $('#flexyconsent_user_settings_page');
        if (userSettingsPage.length > 0) {

            if (!isRealEmail())
                $('#deleteAccount').hide();

            $.ajax({
                url: flexyconsentData.endpoint + 'user/get',
                type: 'POST',
                data: JSON.stringify(
                    {
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey
                    }
                ),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    response = response
                    if (response.statusCode === 0) {
                        $('#email').text(isRealEmail() ? flexyconsentData.email : '-');
                        $('#full_name').text(response.fullName || '-');
                        $('#company_name').text(response.companyName || '-');
                        if (response.invoiceInfo) {
                            $('#invoice_info_col').show();
                            var invoiceInfo = response.invoiceInfo;       
                            if (!invoiceInfo.nameOnInvoice)
                                return;
                            $('#invoice_name').text(invoiceInfo.nameOnInvoice);
                            $('#account_type').text(invoiceInfo.business ? flexyconsentData.businessAccount : flexyconsentData.personalAccount);
                            $('#address').text(invoiceInfo.addressLine1 + " " + invoiceInfo.addressLine2);
                            $('#city').text(invoiceInfo.city);
                            $('#post_code').text(invoiceInfo.postCode);
                            $('#vat_number').text(invoiceInfo.vatNumber);

                            $('#country').text(flexyconsentData.loading);
                             $.ajax({
                                url: flexyconsentData.endpoint + 'countries',
                                type: 'POST',
                                data: JSON.stringify(
                                    {
                                        email: flexyconsentData.email,
                                        apiKey: flexyconsentData.apiKey
                                    }
                                ),
                                contentType: "application/json; charset=utf-8",
                                success: function (response) {
                                    if (response.statusCode === 0) {
                                        //response.countries
                                        var country = response.countries.find(function (country) {
                                            return country.id === invoiceInfo.countryId;
                                        });
                                        if (country)
                                            $('#country').text(country.name);
                                    } else {
                                        flexyconsentResponse('alert-danger', response.statusMessage);
                                    }
                                },
                                error: function (error) {
                                    flexyconsentResponse('alert-danger', error);
                                }
                            });
                        }

                    } else if (flexyconsentData.responseMessages[response.statusCode]) {
                        flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                    } else {
                        flexyconsentResponse('alert-danger', response.statusMessage);
                    }
                },
                error: function (error) {
                    flexyconsentResponse('alert-danger', error);
                }
            });

        }
    }
    /**
     * Update User Settings Page
     */
    function flexyconsent_updateUserSettingsPage() {
        var updateUserSettingsPage = $('#updateUserSettingsPage');

        if (updateUserSettingsPage.length > 0) {
            var emailInput = updateUserSettingsPage.find('#email');
            emailInput.val(isRealEmail() ? flexyconsentData.email : '');
            emailInput.prop('disabled', isRealEmail());
            $.ajax({
                url: flexyconsentData.endpoint + 'user/get',
                type: 'POST',
                data: JSON.stringify(
                    {
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey
                    }
                ),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    response = response
                    if (response.statusCode === 0) {
                        var invoiceInfo = response.invoiceInfo;
                        if (invoiceInfo) {
                            updateUserSettingsPage.find('#company-name').val(response.companyName);
                            updateUserSettingsPage.find('#full-name').val(response.fullName);
                            $('#business').prop('checked', invoiceInfo.business);
                            updateUserSettingsPage.find('#name-on-invoice').val(invoiceInfo.nameOnInvoice);
                            updateUserSettingsPage.find('#address-line-1').val(invoiceInfo.addressLine1);
                            updateUserSettingsPage.find('#address-line-2').val(invoiceInfo.addressLine2);
                            updateUserSettingsPage.find('#city').val(invoiceInfo.city);
                            updateUserSettingsPage.find('#postcode').val(invoiceInfo.postCode);
                            updateUserSettingsPage.find('#vatnumber').val(invoiceInfo.vatNumber);
                            updateUserSettingsPage.find('#id').val(invoiceInfo.id);
                            updateUserSettingsPage.find('#userId').val(invoiceInfo.userId);

                            $.ajax({
                                url: flexyconsentData.endpoint + 'countries',
                                type: 'POST',
                                data: JSON.stringify(
                                    {
                                        email: flexyconsentData.email,
                                        apiKey: flexyconsentData.apiKey
                                    }
                                ),
                                contentType: "application/json; charset=utf-8",
                                success: function (response) {
                                    if (response.statusCode === 0) {
                                        // var countriesBoxOptions = $('#countries').prop('options');
                                        // var selectedOption = countriesBoxOptions[1];
                                        // debugger;
                                        // response.countries.forEach(country => {
                                        //     if (selectedOption === undefined || country.id != selectedOption.value)
                                        //         countriesBoxOptions.add(new Option(country.name, country.id));
                                        // });

                                        const countryPicker = $('#countries')[0];
                                        response.countries.forEach(async function (country) {
                                            countryPicker.add(new Option(country.name, country.id));
                                        });
                                        countryPicker.value = invoiceInfo.countryId;
                                        countryPicker[0].style.display = 'none';
                                    } else {
                                        flexyconsentResponse('alert-danger', response.statusMessage);
                                    }
                                },
                                error: function (error) {
                                    flexyconsentResponse('alert-danger', error);
                                }
                            });

                            if (!isRealEmail() || invoiceInfo.nameOnInvoice === "" || invoiceInfo.addressLine1 === "" || invoiceInfo.city === "" || invoiceInfo.countryId === undefined || invoiceInfo.countryId === 0) {
                                flexyconsentResponseTop('alert-danger', flexyconsentData.enterUserInfoMessage);
                            }
                        }
                    } else if (flexyconsentData.responseMessages[response.statusCode]) {
                        flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                    } else {
                        flexyconsentResponse('alert-danger', response.statusMessage);
                    }
                },
                error: function (error) {
                    flexyconsentResponse('alert-danger', error);
                }
            });

            /*$("#business").change(function() {  
                $('#company-name').prop('disabled', this.checked);
            });*/

            // $("#countries").focusin(function (e) {
            //     e.preventDefault();
            //     var countriesBoxOptions = $('#countries').prop('options');
            //     if (countriesBoxOptions.length > 2) return;
            //     $.ajax({
            //         url: flexyconsentData.endpoint + 'countries',
            //         type: 'POST',
            //         data: JSON.stringify(
            //             {
            //                 email: flexyconsentData.email,
            //                 apiKey: flexyconsentData.apiKey
            //             }
            //         ),
            //         contentType: "application/json; charset=utf-8",
            //         success: function (response) {
            //             if (response.statusCode === 0) {
            //                 var selectedOption = countriesBoxOptions[1];
            //                 // if (selectedOption !== undefined)
            //                 //countriesBoxOptions[0].style.display = 'none';
            //                 response.countries.forEach(country => {
            //                     if (selectedOption === undefined || country.id != selectedOption.value)
            //                         countriesBoxOptions.add(new Option(country.name, country.id));
            //                 });
            //             } else {
            //                 flexyconsentResponse('alert-danger', response.statusMessage);
            //             }
            //         },
            //         error: function (error) {
            //             flexyconsentResponse('alert-danger', error);
            //         }
            //     });
            // });

            updateUserSettingsPage.validate(
                {
                    rules: {
                        'email': {
                            required: true
                        },
                        'full-name': {
                            required: true
                        },
                        'name-on-invoice': {
                            required: true
                        },
                        'address-line-1': {
                            required: true
                        },
                        'city': {
                            required: true
                        },
                        'country': {
                            required: true
                        }
                    }
                });
            updateUserSettingsPage.on('submit', function (e) {
                if ($(this).valid()) {
                    e.preventDefault();

                    var updatedEmail = emailInput.val().trim();
                    var invoiceInfo = {
                        id: updateUserSettingsPage.find('#id').val(),
                        business: ($('#business').prop("checked")),
                        nameOnInvoice: updateUserSettingsPage.find('#name-on-invoice').val().trim(),
                        addressLine1: updateUserSettingsPage.find('#address-line-1').val().trim(),
                        addressLine2: updateUserSettingsPage.find('#address-line-2').val().trim(),
                        city: updateUserSettingsPage.find('#city').val().trim(),
                        country: { id: Number(updateUserSettingsPage.find('#countries').val()) },
                        postCode: updateUserSettingsPage.find('#postcode').val().trim(),
                        vatNumber: updateUserSettingsPage.find('#vatnumber').val().trim()
                    }

                    $.ajax({
                        url: flexyconsentData.endpoint + 'user/update',
                        type: 'POST',
                        data: JSON.stringify(
                            {
                                email: flexyconsentData.email,
                                apiKey: flexyconsentData.apiKey,
                                updatedEmail: isRealEmail() ? null : updatedEmail,
                                companyName: updateUserSettingsPage.find('#company-name').val().trim(),
                                fullName: updateUserSettingsPage.find('#full-name').val().trim(),
                                invoiceInfo: invoiceInfo,

                                domainName: window.location.hostname,
                                serviceId: 2
                            }
                        ),
                        contentType: "application/json; charset=utf-8",
                        success: function (response) {
                            response = response
                            if (response.statusCode === 0) {
                                if (isRealEmail()) {
                                    flexyconsentGoPage('userSettingsPage');
                                } else {
                                    var options = [];
                                    options.push({ key: 'email', value: updatedEmail });
                                    options.push({ key: 'apiKey', value: response.apiKey });
                                    saveOptionsAndGoPage(options, "userSettingsPage");
                                }
                            } else if (flexyconsentData.responseMessages[response.statusCode]) {
                                flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                            } else {
                                flexyconsentResponse('alert-danger', response.statusMessage);
                            }
                        },
                        error: function (error) {
                            flexyconsentResponse('alert-danger', error);
                        }
                    });
                }
            })
        }
    }
    /**
     * Update Email Page
     */
    function flexyconsent_updateEmailPage() {
        var updateEmailPage = $("#updateEmailPage");
        if (updateEmailPage.length > 0) {
            updateEmailPage.validate(
                {
                    rules: {
                        'new-email': {
                            required: true,
                            email: true
                        }
                    }
                });
            updateEmailPage.on('submit', function (e) {
                if ($(this).valid()) {
                    e.preventDefault();
                    var updatedEmail = $('#flexyconsent-new-mail-address').val();
                    $.ajax({
                        url: flexyconsentData.endpoint + 'user/updateemail',
                        type: 'POST',
                        data: JSON.stringify(
                            {
                                email: flexyconsentData.email,
                                apiKey: flexyconsentData.apiKey,
                                updatedEmail: updatedEmail,
                                projectType: 2
                            }
                        ),
                        contentType: "application/json; charset=utf-8",
                        success: function (response) {
                            response = response
                            // 0: the address was free and is this account's now, with a new key. The server no longer answers 7
                            // ("a key was mailed", the old validate-key page); an address another account has is code 1, whose
                            // message is in responseMessages.
                            if (response.statusCode === 0) {
                                var options = [];
                                var nextPage = 'userSettingsPage';
                                options.push({ key: 'email', value: updatedEmail });
                                options.push({ key: 'apiKey', value: response.apiKey });
                                $.ajax({
                                    url: flexyconsentData.resturl + 'flexyconsent/v1/option',
                                    type: 'POST',
                                    beforeSend: function (xhr) {
                                        xhr.setRequestHeader('X-WP-Nonce', flexyconsentData.nonce);
                                    },
                                    data: jQuery.param(
                                        {
                                            updates: options
                                        }
                                    ),
                                    contentType: 'application/x-www-form-urlencoded; charset=UTF-8',
                                    success: function (response) {
                                        // flexyconsentResponse('alert-success', response.statusMessage);
                                        flexyconsentGoPage(nextPage);
                                    },
                                    error: function (error) {
                                        console.log(error);
                                        if (error.responseText) {
                                            error = error.responseText;
                                        }
                                        flexyconsentResponse('alert-danger', error);
                                    }
                                });
                            } else if (flexyconsentData.responseMessages[response.statusCode]) {
                                flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                            } else {
                                flexyconsentResponse('alert-danger', response.statusMessage);
                            }
                        },
                        error: function (error) {
                            flexyconsentResponse('alert-danger', error);
                            console.log(error);
                        }
                    });
                }
            })
        }
    }
    /**
     * Delete Account Page
     */
    function flexyconsent_deleteAccountPage() {
        var deleteAccountPage = $("#deleteAccountPage");
        if (deleteAccountPage.length > 0) {
            deleteAccountPage.validate(
                {
                    rules: {
                        'email-address': {
                            required: true,
                            email: true,
                            equalTo: '#email-address-validate'
                        }
                    },
                    messages: {
                        'email-address': {
                            equalTo: flexyconsentData.wrongEmailAddress
                        }
                    }
                }
            );
        }
        deleteAccountPage.on('submit', function (e) {
            if ($(this).valid()) {
                e.preventDefault();
                var email = $('#email-address').val();
                $.ajax({
                    url: flexyconsentData.endpoint + 'user/delete',
                    type: 'POST',
                    data: JSON.stringify(
                        {
                            email: email,
                            apiKey: flexyconsentData.apiKey,
                            projectId: flexyconsentData.projectId,
                            serviceId: 2
                        }
                    ),
                    contentType: "application/json; charset=utf-8",
                    success: function (response) {
                        response = response
                        let userMessage = flexyconsentData.responseMessages[response.statusCode];

                        if (response.statusCode === 0 || response.statusCode === 25) {
                            var options = [];
                            options.push({ key: 'email', value: '' });
                            options.push({ key: 'apiKey', value: '' });
                            options.push({ key: 'projectId', value: '' });
                            options.push({ key: 'script', value: '' });
                            saveOptionsAndGoPage(options, 'startPage');
                        } else if (response.statusCode === 23) {
                            let url = flexyconsentReturnPage('subscriptionPage');
                            // flexyconsentData.subscription arrives esc_html'd; decoded here so it is escaped once, not twice.
                            flexyconsentResponse('alert-warning', fcFillResponseMessage(userMessage, response, url, fcUnescHtml(flexyconsentData.subscription)));
                        }
                        // else if (response.statusCode === 24 || response.statusCode === 25) {                                                      
                        //     //flexyconsentResponse('alert-warning', userMessage);
                        //     let url = flexyconsentData.endpoint.replace('/rest', '');
                        //     let hostName = flexyconsentData.endpoint.split('/')[2];
                        //     flexyconsentResponse('alert-warning', userMessage, url, hostName);
                        // } 
                        else if (response.statusCode === 24) {
                            // [URL] sends the merchant to the FlexyConsent panel to manage the other projects. It used to be
                            // built from the plugin's endpoint setting, which since 1.2.1 is this site's POST-only REST proxy
                            // (rest_url('flexyconsent/v1/proxy/')) — a link to a 404.
                            flexyconsentResponse('alert-warning', fcFillResponseMessage(userMessage, response, 'https://panel.flexyconsent.com', 'panel.flexyconsent.com'));
                        } else if (flexyconsentData.responseMessages[response.statusCode]) {
                            flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                        } else {
                            flexyconsentResponse('alert-danger', response.statusMessage);
                        }
                    },
                    error: function (error) {
                        flexyconsentResponse('alert-danger', error);
                        console.log(error);
                    }
                });
            }
            else {
                console.log('not valid!');
            }
        })
    }

    /**
     * Dashboard Page
     */
    function flexyconsent_dashboardPage() {
        var dashboardPage = $('#dashboardPage');
        if (dashboardPage.length === 0)
            return;

        const startDate = moment().subtract(29, 'days'), endDate = moment();
        // loadDataStats's request counter, declared before its first call.
        let fcDataStatsSeq = 0;
        // The range on screen, which "Export data" exports.
        let fcRangeOnScreen = { startDate: startDate.format('YYYY-MM-DD'), endDate: endDate.format('YYYY-MM-DD') };

        const dateRangeText = fcDateRangeLabels();
        const datePickerTxt = $('#date_range_picker span');
        const dataRangePicker = $('#date_range_picker');
        dataRangePicker.daterangepicker({
            opens: 'left',
            startDate: startDate,
            endDate: endDate,
            // The preset names are the ranges' keys, so they are looked up in the
            // admin language here; the buttons come from `locale`.
            ranges: fcDateRangePresets(dateRangeText),
            locale: {
                applyLabel: dateRangeText.apply,
                cancelLabel: dateRangeText.cancel,
                customRangeLabel: dateRangeText.custom
            }
        }, function (start, end, label) {
            // console.log(label + ": " + start.format('YYYY-MM-DD') + ' to ' + end.format('YYYY-MM-DD'));
            datePickerTxt.html(start.format('MMMM D, YYYY') + ' - ' + end.format('MMMM D, YYYY'));
            fcRangeOnScreen = { startDate: start.format('YYYY-MM-DD'), endDate: end.format('YYYY-MM-DD') };
            loadDataStats(start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD'));
            fcLoadRegionStats(start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD'));
            fcLoadSourceStats(start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD'));
            fcLoadTrend(start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD'));
        });

        datePickerTxt.html(startDate.format('MMMM D, YYYY') + ' - ' + endDate.format('MMMM D, YYYY'));
        loadDataStats(startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD'));
        fcLoadRegionStats(startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD'));
        fcLoadSourceStats(startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD'));
        fcLoadTrend(startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD'));
        fcLoadAdTech();   // not tied to the date range
        // "You have switched visitor statistics off", with "Switch statistics back on": once switched on, the figures of
        // the range on screen are read again.
        fcLoadStatisticsOffNotice(function () {
            loadDataStats(fcRangeOnScreen.startDate, fcRangeOnScreen.endDate);
            fcLoadRegionStats(fcRangeOnScreen.startDate, fcRangeOnScreen.endDate);
            fcLoadSourceStats(fcRangeOnScreen.startDate, fcRangeOnScreen.endDate);
            fcLoadTrend(fcRangeOnScreen.startDate, fcRangeOnScreen.endDate);
        });

        // "Export data", as on the FlexyConsent panel's dashboard: the server's own CSV (one row per visitor-day, with
        // its Source and GPC columns) for this website's project and the range on screen -- see fcExportDashboardData.
        $('#stats_export').prop('disabled', !Number(flexyconsentData.projectId)).on('click', function () {
            fcExportDashboardData(fcRangeOnScreen.startDate, fcRangeOnScreen.endDate, this, function (message) {
                flexyconsentResponseTop('alert-danger', message);
            });
        });

        function loadDataStats(startDate, endDate) {
            // A newer range supersedes an answer still in flight, as in
            // fcLoadSourceStats, so the rows and the export never show one
            // range's figures under another range's dates.
            const mine = ++fcDataStatsSeq;
            $.ajax({
                // The range's sums (see fcDashboardStats): cmp/data-stats's
                // .Total is the project's all-time figure.
                url: flexyconsentData.endpoint + 'cmp/data-stats-simple',
                type: 'POST',
                data: JSON.stringify(
                    {
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        projectId: Number(flexyconsentData.projectId),
                        startDate: startDate,
                        endDate: endDate
                    }
                ),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (mine !== fcDataStatsSeq) return;
                    response = response
                    if (response.userMessage) {
                        let responseUserMessage = flexyconsentData.userMessages[response.userMessage.messageId];
                        responseUserMessage = (responseUserMessage) ? responseUserMessage : response.userMessage.messageContent + '!';
                        flexyconsentResponseTop('alert-danger', responseUserMessage);
                    }
                    // var orderedStats = {};
                    if (response.statusCode === 0) {
                        const stats = fcDashboardStats(response, flexyconsentData.projectId);
                        if (stats) {
                            statsOutput = '';
                            // $.each(response.stats, function (groupKey, groupValue) {
                            //     $.each(groupValue, function (key, value) {
                            //         // debugger;
                            //         // const map = new Map(Object.entries(groupValue));
                            //         let count = Object.keys(groupValue).length;
                            //         var width = 12 / count;
                            //         var color = 'stat-box-color' + count;
                            //         var fontSizeStyle = '';
                            //         if (value > 10000 && count > 5)
                            //             fontSizeStyle = ' style="font-size:32px"';

                            //         statsOutput += `<div class="col-lg-${width} my-2">
                            //                             <div class="stat-box ${color} d-flex flex-column flex-wrap">
                            //                                 <span class="key">${flexyconsentData[key]}</span>
                            //                                 <span class="value"${fontSizeStyle}>${value}</span>
                            //                             </div>
                            //                         </div>`;
                            //     });
                            // });
                            // dashboardPage.find('.row').html(statsOutput);

                            $('#flexyconsent_stats').html('');
                            for (const groupKey in stats) {
                                const groupValue = stats[groupKey];
                                const div1 = document.createElement('div');
                                div1.classList.add('row');
                                $('#flexyconsent_stats').append(div1);
                                let count = Object.keys(groupValue).length;
                                // const width = 12 / count;
                                const widthPercent = 100 / count;
                                const borderColor = 'border-color' + count;

                                for (const key in groupValue) {
                                    let value = groupValue[key];

                                    const div2 = document.createElement('div');
                                    // div2.classList.add('col-lg-' + width, 'px-2', 'py-2');
                                    div2.classList.add('px-2', 'py-2');
                                    div2.style.width = widthPercent + '%';
                                    div1.appendChild(div2);

                                    const card = document.createElement('div');
                                    card.classList.add('card', 'dashboard-card', borderColor);
                                    div2.appendChild(card);

                                    const div3 = document.createElement('div');
                                    div3.classList.add('stat-box', 'd-flex', 'flex-column', 'flex-wrap');
                                    card.appendChild(div3);

                                    const spanTitle = document.createElement('span');
                                    spanTitle.classList.add('title');
                                    // spanTitle.innerText = keyToTitle(key);
                                    // if(flexyconsentData[key] == undefined)
                                    //     debugger;
                                    // else
                                    spanTitle.innerText = flexyconsentData[key];
                                    div3.appendChild(spanTitle);

                                    const div4 = document.createElement('div');
                                    div4.classList.add('d-flex', 'justify-content-center');
                                    div3.appendChild(div4);

                                    const [val, ending, color] = numberToText(value);

                                    const spanValue = document.createElement('span');
                                    spanValue.classList.add('value');
                                    spanValue.innerText = val;
                                    div4.appendChild(spanValue);

                                    const spanValue2 = document.createElement('span');
                                    spanValue2.classList.add('value');
                                    if (color.length > 0)
                                        spanValue2.classList.add(color);
                                    spanValue2.innerText = ending;

                                    div4.appendChild(spanValue2);
                                }
                            }
                        }
                    } else if (flexyconsentData.responseMessages[response.statusCode]) {
                        flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                    } else {
                        flexyconsentResponse('alert-danger', response.statusMessage);
                    }
                },
                error: function (error) {
                    flexyconsentResponse('alert-danger', error);
                    console.log(error);
                }
            });
        }


        const numberToText = num => {
            num = num.toString().replace(/[^0-9.]/g, '');
            if (num < 1000)
                return [num, "", ""];

            let si = [
                //		{ v: 1E3, s: "K", c: "text-success" },
                //		{ v: 1E6, s: "M", c: "text-warning" },
                //		{ v: 1E9, s: "B", c: "text-danger" },
                //		{ v: 1E12, s: "T", c: "text-danger" },
                //		{ v: 1E15, s: "P", c: "text-danger" },
                //		{ v: 1E18, s: "E", c: "text-danger" }
                { v: 1E3, s: "k", c: "text-success" },
                { v: 1E6, s: "m", c: "text-warning" },
                { v: 1E9, s: "b", c: "text-danger" },
                { v: 1E12, s: "T", c: "text-danger" },
                { v: 1E15, s: "P", c: "text-danger" },
                { v: 1E18, s: "E", c: "text-danger" }
            ];
            let index;
            for (index = si.length - 1; index > 0; index--) {
                if (num >= si[index].v) {
                    break;
                }
            }

            //	return (num / si[index].v).toFixed(2).replace(/\.0+$|(\.[0-9]*[1-9])0+$/, "$1") + si[index].s;

            const value = (num / si[index].v).toFixed(2).replace(/\.0+$|(\.[0-9]*[1-9])0+$/, "$1");
            const ending = si[index].s;
            const color = si[index].c;
            return [value, ending, color];
        };

        // visitsTotal -> Visits Total
        function keyToTitle(key) {
            let title = "";
            for (let i = 0; i < key.length; i++) {
                if (i === 0)
                    title = key[0].toUpperCase();
                else if (key[i] === key[i].toUpperCase())
                    title += " " + key[i];
                else
                    title += key[i];
            }
            return title;
        }
    }

    /**
     * Project Settings Page
     */
    function flexyconsent_projectSettingsPage() {
        var projectSettingsPage = $("#projectSettingsPage");
        // The dashboard's "Ad partners" card links here with #consent: open the Consent & Privacy tab.
        if (projectSettingsPage.length && window.location.hash === '#consent') {
            try { var fcConsentTab = document.getElementById('fc-tab-consent'); if (fcConsentTab && window.bootstrap) bootstrap.Tab.getOrCreateInstance(fcConsentTab).show(); } catch (e) { /* the default tab stays */ }
        }
        if (projectSettingsPage.length === 0)
            return;

        window.FlexyFormConsentsModule.setup(document.getElementById('fc_form_consents_admin'), {
            endpoint: flexyconsentData.endpoint,
            transport: 'json',
            nonce: flexyconsentData.nonce,
            projectId: Number(flexyconsentData.projectId),
            strings: flexyconsentData.formConsentsLabels,
            locale: flexyconsentData.formConsentsLocale,
            tab: '#fc-tab-forms',
            pane: '#fc_pane_forms',
            footer: '#fc_general_settings_actions',
            parentForm: '#projectSettingsPage'
        });
        const enabledCheckbox = document.getElementById('consent_enabled');

        // "Vendors used on this website" (IAB TCF section): its controls; it shows "All" until the settings load.
        fcBindVendorSelection();

        // "Purpose restrictions" (IAB TCF section): shown while IAB TCF is on somewhere, greyed until the settings load.
        fcBindPurposeRestrictions();

        // "Only show the banner on my listed websites" (status section): shown once the settings load carries it.
        fcBindListedHostsOnly();

        // "Collect visitor statistics": the A/B test's paused note follows the box (shown once the settings load).
        fcBindCollectStatistics();

        // The compliance warnings at the top of the Consent & Privacy tab and the US note under "Display privacy button"
        // (drawn again once the settings load).
        fcBindComplianceWarnings();
        fcRenderComplianceWarnings();

        // The note under "Display privacy button" while it is off and IAB TCF runs somewhere (drawn again once the settings load).
        fcBindPrivacyButtonTcfNote();

        // Google & Microsoft Consent Mode: the switch, its live status and warnings (drawn again once the settings load).
        fcBindConsentModeSection();
        fcRenderConsentModeStatus();

        //load project settings
        $.ajax({
            url: flexyconsentData.endpoint + 'project/get',
            type: 'POST',
            data: JSON.stringify(
                {
                    email: flexyconsentData.email,
                    apiKey: flexyconsentData.apiKey,
                    project: flexyconsentData.projectId
                }
            ),
            contentType: "application/json; charset=utf-8",
            success: function (response) {
                if (response.statusCode === 0) {
                    if (response.pageCodeScriptUrl) {
                        if (flexyconsentData.projectScriptSrc !== response.pageCodeScriptUrl) {
                            saveOption('scriptSrc', response.pageCodeScriptUrl);
                        }
                    } else {
                        console.log('No page code!!');
                    }

                    const config = response.config;
                    $('#consent_enabled').prop('checked', config.cmpEnabled);
                    // "Only show the banner on my listed websites" (J278): shown and saved only when the backend sends it.
                    fcLoadListedHostsOnly(config);
                    // $('#other_settings').collapse(response.config.cmpEnabled ? 'show' : 'hide');
                    // $('#other_settings').addClass(response.config.cmpEnabled ? 'show' : 'hide');
                    // if (!response.config.cmpEnabled) 
                    //     $('#other_settings').collapse('hide');
                    enabledCheckbox.dispatchEvent(new Event('change'));

                    // $('#name').val(response.project.projectName);
                    fcLoadDomains(config.whiteListDomains || []);

                    const langSelector = document.getElementById('select_language');
                    response.availableLanguages.forEach(lang => {
                        const option = document.createElement('option');
                        option.value = lang.shortCode;
                        option.text = lang.name;

                        if (lang.shortCode === config.primaryLanguage) {
                            option.selected = "selected";
                            option.checked = true;
                            langSelector.value = option.shortCode;
                        }
                        langSelector.appendChild(option);
                    });
                    $('#use_client_info_for_language').prop('checked', config.useClientLanguage);

                    const advertising = config.cmpAdvertisingSettings || {};

                    // Consent Mode / tracker categories (owner 2026-11-01): the render after this load announces a
                    // stored conflict once (fcRenderCategoriesHint).
                    fcConsentModeSettingsLoaded();

                    // IAB TCF: a region with no stored value defaults to on,
                    // matching the Shopify app.
                    fcLoadRegions('advertising', advertising, function (v) { return v; }, FC_REGIONS);
                    // "Vendors used on this website": the stored selection, shown while IAB TCF is on in a region. A
                    // backend without the field leaves it unloaded: the save then sends no cmpVendorSelection.
                    fcLoadVendorSelection(config.cmpVendorSelection);
                    // "Purpose restrictions": the stored map; a backend without the field leaves the card greyed and the
                    // save then sends no cmpTcfPurposeRestrictions.
                    fcLoadPurposeRestrictions(config.cmpTcfPurposeRestrictions);

                    // Browser storage: brand new to this plugin, so where the
                    // account has nothing stored we fall back to the regions
                    // that legally require consent.
                    fcLoadRegions(
                        'site_data_enable',
                        advertising.siteDataConsent,
                        function (v) { return (v && typeof v === 'object') ? v.enabled : v; },
                        advertising.siteDataConsent ? [] : FC_REGIONS_REQUIRED
                    );

                    // Relaxed mode (J244): one switch, on unless stored off (relaxed: 0).
                    fcLoadRelaxedMode(advertising);

                    const regulations = advertising.regulations || {};
                    $('#regulation_enable_us').prop('checked', regulations.us !== 0);

                    // "This website has signed the IAB MSPA" (decision 19), shown in the US section: off unless stored true.
                    fcLoadMspaSignatory(config);
                    fcLoadUsSections(config.cmpSectionPreferences, advertising.us);
                    fcSyncUsStatesWithNational();

                    $('#cmp_show_reject_all_home').prop('checked', config.cmpShowRejectAllHome !== false);
                    // Opt-IN (default off) — CMP_POPUP_HIDE_CLOSE_BUTTON defaults to "0", and a backend from
                    // before the setting does not send the field, so only a stored true ticks it: `=== true`,
                    // as the panel reads it. On = a visitor without a choice cannot close the popup with ×.
                    $('#cmp_hide_close_button').prop('checked', config.cmpHideCloseButton === true);
                    $('#cmp_hide_empty_cookie_categories').prop('checked', !!config.cmpHideEmptyCookieCategories);
                    // Opt-OUT (default on) — CMP_POPUP_SHOW_TRACKERS defaults to "1", and a
                    // backend from before the setting does not send the field at all, so
                    // absent must read as on: `!== false`, never `!!`. On = the consent popup
                    // lists the trackers one by one; off = it shows the cookie categories only.
                    $('#cmp_popup_show_trackers').prop('checked', config.cmpPopupShowTrackers !== false);
                    // "Buttons on the Preferences screen" (decision 25): "auto" when the backend sends nothing.
                    fcLoadButtonPlacement(config);
                    // "Consent popup design" (J78 consent UI v2): classic when the backend sends nothing or anything but "new";
                    // the save carries it only once a load has carried it (or the merchant picked one).
                    fcLoadPopupUiVersion(config);
                    // Opt-in (default off) — matches the CMP_MONTHLY_SCAN_REPORT backend default.
                    $('#cmp_monthly_scan_report').prop('checked', !!config.cmpMonthlyScanReport);
                    // Opt-OUT (default on) — CMP_EMBED_PLACEHOLDER defaults to "1", so a
                    // project that has never saved the setting must show it enabled. Hence
                    // `!== false` rather than `!!`, which would render the default as off.
                    $('#cmp_embed_placeholder').prop('checked', config.cmpEmbedPlaceholder !== false);
                    // Opt-IN (default off) — `!!`, not `!== false`: an absent value
                    // must read as off. Opposite polarity to the line above.
                    $('#cmp_accessibility_widget').prop('checked', !!config.cmpAccessibilityWidget);
                    // "Re-hide embeds and trackers when a visitor withdraws consent" (decision 20): the mode, else the old boolean.
                    fcLoadRegateOnWithdrawal(config);
                    // "Collect visitor statistics": shown (and saved) only when the backend sends the field.
                    fcLoadCollectStatistics(config);
                    fcLoadBannerText(config.cmpBannerText, response.availableLanguages);
                    fcLoadExperiment(config.cmpExperiment);
                    fcLoadExperimentReport();

                    // §9. Wired once, here, where the settings page has finished loading
                    // and the project id is known -- the tool needs it for every call.
                    fcBindPrivacyLookup();

                    // Older projects, and ones created outside this plugin, may
                    // have no cmpConsentModeV2 block at all; treat a missing one
                    // as empty rather than letting it throw and abort init.
                    const gcm = config.cmpConsentModeV2 || {};
                    $('#gcm_url_passthrough').prop('checked', gcm.urlPassthrough);
                    $('#gcm_ads_data_redaction').prop('checked', gcm.adsDataRedaction);
                    $('#gcm_google_signals').prop('checked', gcm.googleSignals);
                    $('#gcm_ad_personalization_signals').prop('checked', gcm.adPersonalizationSignals);
                    $('#gcm_restricted_data_processing').prop('checked', gcm.restrictedDataProcessing);
                    $('#gcm_send_page_view').val((gcm.sendPageView === undefined ? 'true' : gcm.sendPageView).toString());
                    // The panel treats 1000ms as the working default; an unset
                    // value used to fall through as an empty field.
                    $('#gcm_wait_for_update').val(
                        (gcm.waitForUpdate === undefined || gcm.waitForUpdate === null || gcm.waitForUpdate === '')
                            ? '1000'
                            : gcm.waitForUpdate
                    );

                    // The switch: the backend sends the flag the generated script uses. A backend (or project
                    // answer) without it falls back to the old rule, which is also the backend's own for a project
                    // that never stored the flag: on while any tracker-category region is selected.
                    $('#gcm_enabled').prop('checked', (gcm.enabled === undefined || gcm.enabled === null)
                        ? fcIsAnySiteDataEnabled()
                        : fcCmFlag(gcm.enabled));

                    // An account without a readable subscription must not abort
                    // the rest of init -- doing so would leave the select-all
                    // boxes and collapsibles unwired, so those controls would
                    // then appear unresponsive. Default to "nothing gated".
                    const editorSettings =
                        (response.subscriptions && response.subscriptions[0] && response.subscriptions[0].editorSettings)
                            ? response.subscriptions[0].editorSettings
                            : {};
                    if (editorSettings['ml'] === false) {
                        langSelector.disabled = true;
                        $('#use_client_info_for_language').prop('disabled', true);
                        langSelector.previousElementSibling.style.color = 'gray';
                    }
                    /*
                     * Google & Microsoft Consent Mode has its own switch (2026-10-31, as the panel). A plan without
                     * it (editorSettings.gcm2 === false) greys out the switch and its options; the tracker
                     * categories are not Consent Mode and stay editable.
                     */
                    fcCmAllowed = editorSettings['gcm2'] !== false;

                    // The banner preview follows a click on a tracker-categories box, not the Consent Mode note's link,
                    // which changes the form only and sends nothing (fcCmFormOnly).
                    fcWireSelectAll('site_data_select_all', 'site_data_enable', function () {
                        if (!fcCmFormOnly) schedulePreview();
                    });
                    fcWireSelectAll('advertising_select_all', 'advertising', schedulePreview);

                    // The status and any inconsistency in the loaded settings, shown when the page opens.
                    fcRenderConsentModeStatus();
                    if (window.fcUpdateCoverageMap) window.fcUpdateCoverageMap();
                    if (editorSettings['ab'] === false) {
                        $('#auto_blocker').prop('disabled', true);
                    }

                    $('#auto_blocker').prop('checked', config.cmpAutoBlockerEnabled === "1");
                    $('#privacy_button').prop('checked', config.cmpDisplayConsentButton);
                    // IAB TCF and the privacy button are on the form: the note under the box follows them.
                    fcRenderPrivacyButtonTcfNote();
                    // ...and the compliance warnings (the regions, the US switch and the consent switch are set by now).
                    fcRenderComplianceWarnings();
                    // Opt-IN (default off) — CMP_POPUP_SHIELD_ON_SCROLL defaults to "0", and a
                    // backend from before the setting does not send the field, so only a stored
                    // true ticks it: `=== true`, as the panel reads it. On = the privacy button
                    // stays hidden while visitors read and comes in near the bottom of the page.
                    $('#cmp_shield_on_scroll').prop('checked', config.cmpShieldOnScroll === true);

                    const customCss = config.customCss || {};
                    layoutPropertiesEnabled.checked = !!customCss.enabled;
                    $('#font_family').val(customCss.fontFamily || "");
                    $('#font_size').val(customCss.fontSize || "");
                    $('#custom_css').val(customCss.css || "");
                    $('#custom_logo').val(customCss.customLogo || "");
                    $('#custom_icon').val(customCss.customIcon || "");
                    $('#home_modal_theme').val(customCss.homeModalTheme || "");
                    // homeModalPlace is the legacy name for the same setting.
                    $('#home_modal_location').val(customCss.homeModalLocation || customCss.homeModalPlace || "center");
                    $('#page_interaction').prop('checked', !!customCss.allowPageInteraction);
                    // J78 v2: the notes and the greyed-out fields follow the popup design shown (set above, with the General tab).
                    fcWatchPopupUiVersionAwareness();

                    // &fcui= carries the popup design the select shows (classic / new), as on the panel.
                    const src = 'https://panel.flexyconsent.com/consent/panel/views/consent_preview.jsp?pid=' + flexyconsentData.projectId + '&key=' + config.accessKey + '&rand=' + Math.random()
                        + '&fcui=' + fcPopupUiVersionPreviewParam();
                    $('#preview_frame').attr('src', src);

                    fcInitGeoPreview(flexyconsentData.projectId, config.accessKey, response.availableLanguages);
                } else if (flexyconsentData.responseMessages[response.statusCode]) {
                    flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                } else {
                    flexyconsentResponse('alert-danger', response.statusMessage);
                }
            },
            error: function (error) {
                flexyconsentResponse('alert-danger', error);
                console.log(error);
            }
        });

        enabledCheckbox.addEventListener('change', function () {
            const statusElement = document.getElementById('status_text');
            if (enabledCheckbox.checked) {
                statusElement.classList.remove('text-danger');
                statusElement.classList.add('text-success');
                statusElement.innerText = flexyconsentData.enabledText;
                $('#other_settings').collapse('show');
            } else {
                statusElement.classList.remove('text-success');
                statusElement.classList.add('text-danger');
                statusElement.innerText = flexyconsentData.disabledText;
                // Form consents have their own enabled flag and remain configurable.
                $('#other_settings').collapse('show');
            }
        });

        $('#trigger_customization').on('click', async function (event) {
            event.preventDefault();
            const collapseElement = this.nextElementSibling;
            var chevronRight = $('#trigger_customization').find('.fa-angle-right')[0];
            if (collapseElement.classList.contains('show')) {
                $(collapseElement).collapse('hide');
                chevronRight.style.transform = 'rotate(0deg)';
            } else {
                $(collapseElement).collapse('show');
                chevronRight.style.transform = 'rotate(90deg)';
            }
        });


        const layoutPropertiesEnabled = document.getElementById('layout_properties_enabled');
        layoutPropertiesEnabled.addEventListener('change', function () {
            const expandableContainer = document.getElementById('layout_properties_expandable');
            for (const layoutPropertyContainer of expandableContainer.children) {
                for (const layoutPropertyElement of layoutPropertyContainer.children) {
                    layoutPropertyElement.disabled = !layoutPropertiesEnabled.checked;
                    if (layoutPropertiesEnabled.checked)
                        layoutPropertyElement.classList.remove("text-muted");
                    else
                        layoutPropertyElement.classList.add("text-muted");
                }
            }
        });

        /**
         * Populate the website rows from project-domain/list.
         *
         * The project's whiteListDomains is used only as a fallback, for an
         * account whose domains predate having their own records -- those rows
         * get created on the next save.
         *
         * @param {string[]} whiteListDomains Domains known to the project.
         */
        function fcLoadDomains(whiteListDomains) {
            $.ajax({
                url: flexyconsentData.endpoint + 'project-domain/list',
                type: 'POST',
                data: JSON.stringify({
                    projectTypeId: 2,
                    projectId: Number(flexyconsentData.projectId)
                }),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    const domains = (response && response.statusCode === 0 && Array.isArray(response.domains))
                        ? response.domains.filter(function (d) { return !d.deleted; })
                        : [];

                    if (domains.length) {
                        domains.forEach(fcAddDomainRow);
                    } else {
                        whiteListDomains.forEach(function (name) {
                            fcAddDomainRow({ domainName: name });
                        });
                    }

                    fcSyncDomainsEmptyState();
                },
                error: function (error) {
                    console.log(error);
                    // Fall back to whatever the project knows so the page is
                    // still usable when the domain list cannot be fetched.
                    whiteListDomains.forEach(function (name) {
                        fcAddDomainRow({ domainName: name });
                    });
                    fcSyncDomainsEmptyState();
                }
            });
        }

        $('#add_domain').on('click', function () {
            fcAddDomainRow(null);
        });

        /**
         * Persist every website row, then delete the ones removed in the UI.
         *
         * @return {Promise} Resolves once all domain writes have settled.
         */
        function fcSaveDomains() {
            const domains = fcCollectDomains();

            const writes = domains.map(function (domain) {
                const isUpdate = !!domain.id;

                const payload = {
                    domainName: domain.domainName,
                    cookiePolicyUrl: domain.cookiePolicyUrl,
                    privacyPolicyUrl: domain.privacyPolicyUrl,
                    projectId: Number(flexyconsentData.projectId),
                    projectTypeId: 2
                };

                if (isUpdate) payload.domainId = domain.id;

                return $.ajax({
                    url: flexyconsentData.endpoint + 'project-domain/' + (isUpdate ? 'update' : 'create'),
                    type: 'POST',
                    data: JSON.stringify(payload),
                    contentType: "application/json; charset=utf-8"
                });
            });

            const deletes = fcRemovedDomainIds.map(function (id) {
                return $.ajax({
                    url: flexyconsentData.endpoint + 'project-domain/delete',
                    type: 'POST',
                    data: JSON.stringify({ domainId: id, projectTypeId: 2 }),
                    contentType: "application/json; charset=utf-8"
                });
            });

            // What went wrong, one message per website record (empty = all saved). A refusal comes back as a normal answer
            // with a statusCode (2 = the website already exists): it used to count as saved and only a transport failure
            // reached the console, so a duplicate or a refused website was dropped without a word (capability audit
            // 2026-10-22).
            const names = domains.map(function (d) { return d.domainName; }).concat(fcRemovedDomainIds.map(function () { return ''; }));
            return Promise.allSettled(writes.concat(deletes)).then(function (results) {
                fcRemovedDomainIds.length = 0;

                const failures = [];
                results.forEach(function (r, i) {
                    let msg = null;
                    if (r.status === 'rejected') {
                        msg = (r.reason && (r.reason.statusText || r.reason.responseText)) || 'error';
                    } else if (r.value && typeof r.value.statusCode === 'number' && r.value.statusCode !== 0) {
                        msg = flexyconsentData.responseMessages && flexyconsentData.responseMessages[r.value.statusCode]
                            ? fcFillResponseMessage(flexyconsentData.responseMessages[r.value.statusCode], r.value)
                            : (r.value.statusMessage || ('statusCode ' + r.value.statusCode));
                    }
                    if (msg !== null) failures.push((names[i] ? names[i] + ': ' : '') + msg);
                });
                if (failures.length) console.log('FlexyConsent: ' + failures.length + ' website record(s) failed to save', failures);
                return failures;
            });
        }

        /*
         * Toggling "select all" flips thirteen checkboxes at once, and each one
         * would otherwise trigger its own preview request. Coalesce them.
         */
        let previewTimer = null;
        function schedulePreview() {
            if (previewTimer) clearTimeout(previewTimer);
            previewTimer = setTimeout(function () {
                previewTimer = null;
                previewChanged();
            }, 400);
        }

        async function previewChanged(event) {
            const cmpDisplayPrivacyButton = document.getElementById('privacy_button').checked;

            // Note the customCss keys are flat here, not nested, which is what
            // /project/preview expects.
            const previewSettings = {
                useClientLanguage: document.getElementById('use_client_info_for_language').checked,
                primaryLanguage: document.getElementById('select_language').value,
                cmpConsentModeV2: {
                    enabled: fcConsentModeEnabled(),
                    urlPassthrough: document.getElementById('gcm_url_passthrough').checked,
                    adsDataRedaction: document.getElementById('gcm_ads_data_redaction').checked,
                    googleSignals: document.getElementById('gcm_google_signals').checked,
                    adPersonalizationSignals: document.getElementById('gcm_ad_personalization_signals').checked,
                    restrictedDataProcessing: document.getElementById('gcm_restricted_data_processing').checked,
                    sendPageView: document.getElementById('gcm_send_page_view').value !== 'false',
                    waitForUpdate: fcWaitForUpdateValue()
                },
                cmpAutoBlockerEnabled: document.getElementById('auto_blocker').checked,
                cmpDisplayConsentButton: cmpDisplayPrivacyButton,
                cmpShieldOnScroll: document.getElementById('cmp_shield_on_scroll').checked,
                cmpShowRejectAllHome: document.getElementById('cmp_show_reject_all_home').checked,
                cmpHideCloseButton: document.getElementById('cmp_hide_close_button').checked,
                cmpHideEmptyCookieCategories: document.getElementById('cmp_hide_empty_cookie_categories').checked,
                cmpPopupShowTrackers: document.getElementById('cmp_popup_show_trackers').checked,
                ...fcButtonPlacementField(),
                ...fcMspaSignatoryField(),

                enabled: document.getElementById('layout_properties_enabled').checked,
                fontFamily: document.getElementById('font_family').value,
                fontSize: document.getElementById('font_size').value,
                css: document.getElementById('custom_css').value,
                customLogo: document.getElementById('custom_logo').value,
                customIcon: document.getElementById('custom_icon').value,
                homeModalTheme: document.getElementById('home_modal_theme').value,
                homeModalLocation: document.getElementById('home_modal_location').value,
                allowPageInteraction: document.getElementById('page_interaction').checked
            };

            $.ajax({
                url: flexyconsentData.endpoint + 'project/preview',
                type: 'POST',
                data: JSON.stringify(
                    {
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        project: Number(flexyconsentData.projectId),
                        previewSettings: previewSettings
                    }
                ),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (response.statusCode === 0) {
                        fcReloadPreviewFrame();
                    }
                },
                error: function (error) {
                    flexyconsentResponse('alert-danger', error);
                    console.log(error);
                }
            });
        }

        layoutPropertiesEnabled.addEventListener('change', previewChanged);
        $('#font_family').on('change', previewChanged);
        $('#font_size').on('change', previewChanged);
        $('#custom_css').on('change', previewChanged);
        $('#custom_logo').on('change', previewChanged);
        $('#custom_icon').on('change', previewChanged);
        $('#home_modal_theme').on('change', previewChanged);
        $('#home_modal_location').on('change', previewChanged);
        $('#page_interaction').on('change', previewChanged);
        $('#cmp_show_reject_all_home').on('change', previewChanged);
        $('#cmp_hide_close_button').on('change', previewChanged);
        $('#cmp_hide_empty_cookie_categories').on('change', previewChanged);
        $('#cmp_popup_show_trackers').on('change', previewChanged);
        $('#cmp_button_placement').on('change', previewChanged);
        // The popup design is shown through the preview frame's own URL (&fcui=), not a project/preview: reload the frame
        // with the new choice; nothing is posted, the Save commits it.
        $('#cmp_popup_ui_version').on('change', function () {
            fcPopupUiVersionPicked();
            const frame = document.getElementById('preview_frame');
            if (frame && frame.getAttribute('src')) frame.setAttribute('src', fcPreviewUrlWithDesign(frame.getAttribute('src')));
        });
        $('#cmp_shield_on_scroll').on('change', previewChanged);
        // J78 v2: follow the popup design select, the banner position and the custom CSS from now on (again after the load).
        fcWatchPopupUiVersionAwareness();

        /* ---- Consent & Privacy tab: Magento-parity interactions ---- */

        // Accordions. The header carries data-fc-target="#<bodyId>"; the body is
        // a Bootstrap .collapse. fc-open on the header drives the chevron rotation.
        $('#fc_pane_consent').on('click', '.fc-accordion-header', function () {
            const target = $(this).data('fc-target');
            if (target) $(target).collapse('toggle');
        });
        $('#fc_pane_consent .fc-accordion-body')
            .on('show.bs.collapse', function () {
                $('.fc-accordion-header[data-fc-target="#' + this.id + '"]').addClass('fc-open');
            })
            .on('hide.bs.collapse', function () {
                $('.fc-accordion-header[data-fc-target="#' + this.id + '"]').removeClass('fc-open');
            });

        // Region cards: clicking anywhere on the card toggles its checkbox.
        // Clicks on the input or its <label> already toggle natively, so skip those.
        // A real change event, not jQuery's .trigger('change'): that reached only jQuery handlers, never the
        // addEventListener ones (the select-all sync, the capture listener that sets a following row apart), and a
        // script-made event is never trusted — so a card click on Quebec or a country following "Other countries" was
        // sent back as "follows" on Save (capability audit 2026-10-22). The card click is the merchant's own: set the row
        // apart here, as a click on its box would.
        $('#fc_pane_consent').on('click', '.fc-region-card', function (e) {
            if ($(e.target).is('input, label')) return;
            const cb = $(this).find('input[type="checkbox"]')[0];
            if (!cb || cb.disabled) return;
            if (e.originalEvent && e.originalEvent.isTrusted) fcSetApartByClick(cb.id);
            cb.checked = !cb.checked;
            cb.dispatchEvent(new Event('change', { bubbles: true }));
        });

        // US Section Preferences chips open one editor at a time; an open chip closes it.
        document.getElementById('fc_pane_consent').addEventListener('click', function (event) {
            const chip = event.target.closest('.fc-us-tab');
            const scope = chip && chip.closest('#fc_body_us_prefs');
            if (!scope) return;
            const open = chip.getAttribute('aria-expanded') !== 'true';
            const panel = document.getElementById(chip.getAttribute('aria-controls'));
            scope.querySelectorAll('.fc-us-tab').forEach(function (button) { button.setAttribute('aria-expanded', 'false'); });
            scope.querySelectorAll('.fc-us-pane').forEach(function (editor) { editor.hidden = true; });
            if (open && panel && scope.contains(panel)) {
                chip.setAttribute('aria-expanded', 'true');
                panel.hidden = false;
            }
        });

        // End US Section Preferences chip disclosure.

        // Coverage map refresh on any region change and when the tab is shown.
        $('#fc_pane_consent').on('change', '.flexyconsent-region', function () {
            if (window.fcUpdateCoverageMap) window.fcUpdateCoverageMap();
        });
        $('#fc-tab-consent').on('shown.bs.tab', function () {
            if (window.fcUpdateCoverageMap) window.fcUpdateCoverageMap();
        });

        // Configure modal: master on/off toggles for the three feature groups.
        // US regulation state comes from its real checkbox; its preference chips stay visible
        // even when disabled. The other feature groups retain their existing visibility toggles.
        $('#fc_open_configure_modal').on('click', function () {
            $('#fc_enable_iab_tcf').prop('checked', $('#fc_acc_iab_tcf').is(':visible'));
            $('#fc_enable_us_gpp').prop('checked', $('#regulation_enable_us').is(':checked'));
            $('#fc_enable_browser_storage').prop('checked', $('#fc_acc_browser_storage').is(':visible'));
            $('#fc_configure_modal').addClass('fc-open');
        });
        $('#fc_close_configure_modal, #fc_cancel_configure_modal').on('click', function () {
            $('#fc_configure_modal').removeClass('fc-open');
        });
        $('#fc_configure_modal').on('click', function (e) {
            if (e.target === this) $(this).removeClass('fc-open');
        });
        $('#fc_clear_all_consent_config').on('click', function () {
            $('#fc_enable_iab_tcf, #fc_enable_us_gpp, #fc_enable_browser_storage').prop('checked', false);
        });
        $('#fc_apply_consent_config').on('click', function () {
            const iab = $('#fc_enable_iab_tcf').is(':checked');
            const gpp = $('#fc_enable_us_gpp').is(':checked');
            const bs = $('#fc_enable_browser_storage').is(':checked');

            $('#fc_acc_iab_tcf').toggle(iab);
            $('#fc_acc_browser_storage').toggle(bs);

            // Clear a disabled group's regions via its select-all. The select-all
            // is wired with a native addEventListener, which jQuery .trigger() does
            // not invoke, so dispatch a native change event.
            const clearViaSelectAll = function (id) {
                const master = document.getElementById(id);
                if (!master) return;
                master.checked = false;
                master.dispatchEvent(new Event('change'));
            };
            if (!iab) clearViaSelectAll('advertising_select_all');
            if (!bs) clearViaSelectAll('site_data_select_all');
            $('#regulation_enable_us').prop('checked', gpp);

            if (window.fcUpdateCoverageMap) window.fcUpdateCoverageMap();
            $('#fc_configure_modal').removeClass('fc-open');
        });

        $(document).on('change', '.fc-us-pane select', function () { fcMarkUsField(this.id); });
        $(document).on('change', '#advertising_us, #advertising_select_all', function () {
            const us = document.getElementById('advertising_us');
            fcRefreshUsMode(us && us.checked ? 1 : 0);
        });

        // The saved "Apply US National settings to all states" switch: re-sync the states when it or a US National
        // choice changes (it was a one-time copy button until 2026-10-22).
        $('#us_nat_apply_to_all_states').on('change', fcSyncUsStatesWithNational);
        $('#us_nat_personal_data, #us_nat_targeted_ads, #us_nat_sensitive_data').on('change', function () {
            const sw = document.getElementById('us_nat_apply_to_all_states');
            if (sw && sw.checked) fcSyncUsStatesWithNational();
        });


        projectSettingsPage.on('submit', async function (e) {
            if ($(this).valid()) {
                e.preventDefault();

                // Consent Mode on with no tracker category anywhere: ask first. Cancel saves nothing.
                if (!await fcConsentModeSaveOk()) return;
                // "Only the vendors I choose" with no IAB vendor: the error in the form, nothing is sent.
                if (!fcVendorSelectionSaveOk()) return;

                /*
                 * Website records carry the policy URLs, so they are written
                 * first. The project config that follows only needs the domain
                 * names for its whitelist.
                 */
                const domainFailures = await fcSaveDomains();

                // const name = $('#name').val().trim();
                const domains = fcCollectDomains().map(function (d) { return d.domainName; });
                const cmpEnabled = ($('#consent_enabled').prop("checked"));
                const selectedLanguage = $('#select_language').val();
                const useClientLanguage = $('#use_client_info_for_language').prop('checked');
                // The site's own first-layer wording as this Save sends it: checked once it is saved (owner decision
                // 2026-12-04 #4.2, fcFirstLayerWordingAfterSave).
                const bannerText = fcCollectBannerText();
                const experiment = fcCollectExperiment();
                // "Collect visitor statistics": only when the merchant changed the box (fcCollectStatisticsField).
                const statisticsField = fcCollectStatisticsField();
                // "Only show the banner on my listed websites": only when the merchant changed it (fcListedHostsOnlyField).
                const listedHostsField = fcListedHostsOnlyField();

                $.ajax({
                    url: flexyconsentData.endpoint + 'project/config',
                    type: 'POST',
                    data: JSON.stringify(
                        {
                            email: flexyconsentData.email,
                            apiKey: flexyconsentData.apiKey,
                            project: Number(flexyconsentData.projectId),
                            source: 'wordpress',

                            // projectName: name,
                            whiteListDomains: domains,
                            // cookiePolicyUrl / privacyPolicyUrl deliberately
                            // omitted: they live on the domain record now.
                            cmpEnabled: cmpEnabled,
                            primaryLanguage: selectedLanguage,
                            useClientLanguage: useClientLanguage,
                            cmpShowRejectAllHome: $('#cmp_show_reject_all_home').prop('checked'),
                            cmpHideCloseButton: $('#cmp_hide_close_button').prop('checked'),
                            cmpHideEmptyCookieCategories: $('#cmp_hide_empty_cookie_categories').prop('checked'),
                            cmpPopupShowTrackers: $('#cmp_popup_show_trackers').prop('checked'),
                            // These eight only when the page shows their controls (a payload without them keeps the
                            // stored values): cmpPopupButtonPlacement, cmpPopupUiVersion, cmpRegateOnWithdrawalMode +
                            // cmpRegateOnWithdrawal, cmpMspaSignatory, cmpCollectStatistics, cmpVendorSelection,
                            // cmpTcfPurposeRestrictions, cmpListedHostsOnly (the last four also only once the settings
                            // load has read them).
                            ...fcButtonPlacementField(),
                            ...fcPopupUiVersionField(),
                            cmpMonthlyScanReport: $('#cmp_monthly_scan_report').prop('checked'),
                            cmpEmbedPlaceholder: $('#cmp_embed_placeholder').prop('checked'),
                            cmpAccessibilityWidget: $('#cmp_accessibility_widget').prop('checked'),
                            ...fcRegateOnWithdrawalFields(),
                            ...fcMspaSignatoryField(),
                            ...statisticsField,
                            ...fcVendorSelectionField(),
                            ...fcPurposeRestrictionsField(),
                            ...listedHostsField,
                            cmpBannerText: bannerText,
                            cmpExperiment: experiment,
                            cmpAdvertisingSettings: Object.assign(
                                fcCollectRegions('advertising'),
                                {
                                    regulations: {
                                        us: $('#regulation_enable_us').prop('checked') ? 1 : 0,
                                        ca: 1,
                                        tr: 1
                                    },
                                    siteDataConsent: fcCollectSiteDataConsent(),
                                    relaxed: fcCollectRelaxedMode()
                                }
                            ),
                            cmpSectionPreferences: fcCollectUsSections(),
                            // The switch, not "any tracker-category region on"; "wait for update" 0 is sent as 0,
                            // empty or not a number as the default 1000.
                            cmpConsentModeV2: {
                                enabled: fcConsentModeEnabled(),
                                urlPassthrough: $('#gcm_url_passthrough').prop('checked'),
                                adsDataRedaction: $('#gcm_ads_data_redaction').prop('checked'),
                                googleSignals: $('#gcm_google_signals').prop('checked'),
                                adPersonalizationSignals: $('#gcm_ad_personalization_signals').prop('checked'),
                                restrictedDataProcessing: $('#gcm_restricted_data_processing').prop('checked'),
                                sendPageView: $('#gcm_send_page_view').val() !== 'false',
                                waitForUpdate: fcWaitForUpdateValue(),
                            },
                            cmpAutoBlockerEnabled: $('#auto_blocker').prop('checked'),
                            cmpDisplayConsentButton: $('#privacy_button').prop('checked'),
                            cmpShieldOnScroll: $('#cmp_shield_on_scroll').prop('checked'),
                            customCss: {
                                enabled: $('#layout_properties_enabled').prop('checked'),
                                fontFamily: $('#font_family').val(),
                                fontSize: $('#font_size').val(),
                                css: $('#custom_css').val(),
                                customLogo: $('#custom_logo').val(),
                                customIcon: $('#custom_icon').val(),
                                homeModalTheme: $('#home_modal_theme').val(),
                                homeModalLocation: $('#home_modal_location').val(),
                                allowPageInteraction: $('#page_interaction').prop('checked')
                            }
                        }
                    ),
                    contentType: "application/json; charset=utf-8",
                    success: function (response) {
                        if (response.statusCode == 0) {
                            fcCollectStatisticsSaved(statisticsField);
                            fcListedHostsOnlySaved(listedHostsField);
                            const options = [
                                { key: 'enabled', value: cmpEnabled },
                            ];
                            // The wording just saved against the two boxes as the form stands (#4.2): a warning toast per
                            // mismatch, and the page stays so that the merchant reads it (nothing is blocked).
                            const wordingWarnings = fcFirstLayerWordingAfterSave(bannerText, experiment);
                            // The settings are saved; a website the backend refused is said here and the page stays, so
                            // the merchant can correct it (the message carries a domain name: escaped).
                            if (domainFailures && domainFailures.length) {
                                flexyconsentResponse('alert-danger', domainFailures.map(fcEscapeHtml).join('<br>'));
                                saveOptionsAndGoPage(options, null);
                            } else if (wordingWarnings) {
                                // The page stays for the warnings, so the dashboard (a Save's only success sign) does not
                                // come: say that the settings were saved, where the Save's messages appear.
                                flexyconsentResponse('alert-success', fcCmText('settingsSaved', 'Settings saved.'));
                                saveOptionsAndGoPage(options, null);
                            } else
                                saveOptionsAndGoPage(options, 'dashboardPage');
                        } else if (flexyconsentData.responseMessages[response.statusCode]) {
                            flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                        } else {
                            flexyconsentResponse('alert-danger', response.statusMessage);
                        }
                    },
                    error: function (error) {
                        console.log(error);
                        flexyconsentResponse('alert-danger', error);
                    }
                });
            }
        })
    }

    /**
     * Dashboard: the notice "You have switched visitor statistics off" (owner 2026-12-14, the panel's) above the charts
     * while this website's project has statistics off, with "Switch statistics back on". Read from project/get; a backend
     * from before the setting does not send cmpCollectStatistics, and only a boolean false shows the notice. The button
     * posts project/config with that one field (a post without the others keeps every stored value), then says so, takes
     * the notice away and calls onTurnedOn (the dashboard reloads its figures); a failure says the backend's message and
     * keeps the notice.
     */
    function fcLoadStatisticsOffNotice(onTurnedOn) {
        const box = document.getElementById('fc_statistics_off_notice');
        if (!box || !Number(flexyconsentData.projectId)) return;
        $.ajax({
            url: flexyconsentData.endpoint + 'project/get',
            type: 'POST',
            data: JSON.stringify({
                email: flexyconsentData.email,
                apiKey: flexyconsentData.apiKey,
                project: flexyconsentData.projectId
            }),
            contentType: "application/json; charset=utf-8",
            success: function (response) {
                const config = response && response.statusCode === 0 && response.config;
                if (config && config.cmpCollectStatistics === false) fcRenderStatisticsOffNotice(box, onTurnedOn);
            }
        });
    }

    function fcRenderStatisticsOffNotice(box, onTurnedOn) {
        box.textContent = '';
        const notice = document.createElement('div');
        notice.className = 'alert alert-info d-flex flex-wrap align-items-center justify-content-between gap-2 mx-1 my-2';
        notice.setAttribute('role', 'status');
        const text = document.createElement('span');
        text.textContent = flexyconsentData.statisticsOffNotice || 'You have switched visitor statistics off. Page views, consent popup views and visitors are not counted; each consent choice is still recorded.';
        notice.appendChild(text);
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'fc_statistics_turn_on';
        button.className = 'button button-primary';
        button.textContent = flexyconsentData.statisticsTurnOn || 'Switch statistics back on';
        button.addEventListener('click', function () { fcTurnStatisticsOn(box, button, onTurnedOn); });
        notice.appendChild(button);
        box.appendChild(notice);
    }

    function fcTurnStatisticsOn(box, button, onTurnedOn) {
        const say = function (cls, message) {
            $('#flexyconsent-result-top').removeClass('alert-success alert-danger');
            flexyconsentResponseTop(cls, message);
        };
        button.disabled = true;
        $.ajax({
            url: flexyconsentData.endpoint + 'project/config',
            type: 'POST',
            data: JSON.stringify({
                email: flexyconsentData.email,
                apiKey: flexyconsentData.apiKey,
                project: Number(flexyconsentData.projectId),
                cmpCollectStatistics: true
            }),
            contentType: "application/json; charset=utf-8",
            success: function (response) {
                if (response && response.statusCode === 0) {
                    box.textContent = '';
                    say('alert-success', fcEscapeHtml(flexyconsentData.statisticsTurnedOn || 'Visitor statistics are on again. New page views are counted from now on.'));
                    if (onTurnedOn) onTurnedOn();
                    return;
                }
                button.disabled = false;
                if (response && flexyconsentData.responseMessages[response.statusCode]) {
                    say('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                } else {
                    say('alert-danger', fcEscapeHtml((response && response.statusMessage) || 'Error'));
                }
            },
            error: function (error) {
                console.error('Error switching visitor statistics on:', error);
                button.disabled = false;
                const message = error && error.responseJSON && error.responseJSON.message;
                say('alert-danger', fcEscapeHtml(message || 'Error'));
            }
        });
    }

    /**
     * Subscription Page
     */

    function flexyconsent_subscriptionPage() {
        var subscriptionPage = $("#subscriptionPage");
        if (subscriptionPage.length === 0)
            return;

        const paymentState = getParameterByName('state');
        if (paymentState !== null) {
            if (paymentState === "1") {
                flexyconsentResponseTop('alert-success', 'Payment successful');
            } else if (paymentState === "0") {
                flexyconsentResponseTop('alert-danger', 'Payment failed');
            } else if (paymentState === "2") {
                flexyconsentResponseTop('alert-warning', 'Payment expired');
            }
        }

        var pageViewExceededObj = JSON.parse(localStorage.getItem('spve'));
        if (!pageViewExceededObj || new Date() - new Date(pageViewExceededObj.dt) > 60 * 60 * 1000) {//1 hour
            $.ajax({
                url: flexyconsentData.endpoint + 'package/get-exceeded-subscriptions',
                type: 'POST',
                data: JSON.stringify(
                    {
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey
                    }
                ),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (response.statusCode === 0) {
                        pageViewExceededObj = { dt: new Date(), s: response.content };
                        localStorage.setItem('spve', JSON.stringify(pageViewExceededObj));
                    } else if (flexyconsentData.responseMessages[response.statusCode]) {
                        flexyconsentResponseTop('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                    } else {
                        flexyconsentResponseTop('alert-danger', response.statusMessage);
                    }
                },
                error: function (error) {
                    console.log(error);
                    flexyconsentResponseTop('alert-danger', error);
                }
            });
        }
        const modal = document.getElementById('modal_cancel_subscription');
        const subscriptionsElement = document.getElementById('flexyconsent-subscriptions');

        $.ajax({
            url: flexyconsentData.endpoint + 'package/list',
            type: 'POST',
            data: JSON.stringify(
                {
                    email: flexyconsentData.email,
                    apiKey: flexyconsentData.apiKey,
                    project: Number(flexyconsentData.projectId),
                    projectTypeId: 2
                }
            ),
            contentType: "application/json; charset=utf-8",
            success: function (response) {
                if (response.statusCode === 0) {
                    const subscriptionsContainer = subscriptionsElement.parentElement;
                    subscriptionsContainer.classList.remove('d-none');

                    if (!response.subscriptions) {
                        subscriptionsElement.innerHTML = '<div class="alert alert-info">No subscriptions available.</div>';
                    }

                    const subscriptions = response.subscriptions;
                    const packages = response.packages;
                    const domains = response.domains;

                    const trialSubscription = subscriptions.find(s => s.type === "Trial" && s.state === "1");
                    if (trialSubscription) {
                        subscriptions.splice(subscriptions.indexOf(trialSubscription), 1);
                        subscriptions.unshift(trialSubscription);
                    }

                    const freeSubscription = subscriptions.find(s => s.type === "Free" && s.state === "1");
                    if (freeSubscription) {
                        subscriptions.splice(subscriptions.indexOf(freeSubscription), 1);
                        subscriptions.unshift(freeSubscription);
                    }

                    subscriptions?.forEach(subscription => {
                        if (subscription.state === "0")
                            return;

                        const plan = packages.find(p => p.id === subscription.typeId);
                        if (plan.price > 0 && new Date(subscription.end) < new Date())
                            return;
                        if (subscription.type === "Trial" && new Date(subscription.end) < new Date())
                            return;

                        if (subscriptionsElement.children.length > 0) {
                            const lineDivider = document.createElement('hr');
                            lineDivider.classList.add('my-3');
                            subscriptionsElement.appendChild(lineDivider);
                        }
                        addSubscriptionElement(subscriptionsElement, subscription, packages, subscriptions.length, domains);
                    });

                    const btnSave = document.getElementById('btn_save');
                    btnSave.addEventListener('click', async (event) => {
                        event.preventDefault();
                        const selectedWebsites = {};
                        domains.forEach(domain => {
                            selectedWebsites[domain.id] = 0;
                        });
                        const websiteSelectors = subscriptionsElement.querySelectorAll('select[id^="websites_"]');
                        const websiteSelectorsKeys = Object.keys(websiteSelectors);
                        for (let i = 0; i < websiteSelectorsKeys.length; i++) {
                            const websiteSelector = websiteSelectors[websiteSelectorsKeys[i]];
                            const subscriptionId = parseInt(websiteSelector.id.split('_')[1]);
                            const selectedWebsiteId = parseInt(websiteSelector.value);
                            if (selectedWebsiteId > 0) {
                                if (selectedWebsites[selectedWebsiteId] > 0) {
                                    alert(flexyconsentData['websiteAlreadySelected']);
                                    return;
                                } else
                                    selectedWebsites[selectedWebsiteId] = subscriptionId;
                            }
                        }

                        $.ajax({
                            url: flexyconsentData.endpoint + 'package/update',
                            type: 'POST',
                            data: JSON.stringify({
                                email: flexyconsentData.email,
                                apiKey: flexyconsentData.apiKey,
                                domains: selectedWebsites,
                                projectTypeId: 2
                            }),
                            contentType: "application/json; charset=utf-8",
                            success: function (response) {
                                if (response.statusCode === 0) {
                                    flexyconsentResponseTop('alert-success', 'Updated successfully');
                                    // window.location.reload();
                                } else {
                                    flexyconsentResponseTop('alert-danger', 'Failed to update! ' + response.statusMessage);
                                    // alert("Error: " + response.statusMessage);
                                }
                            },
                            error: function (xhr, status, error) {
                                console.error("Error updating websites:", error);
                                alert("Failed to update websites. Please try again later.");
                            }
                        });
                    });

                    btnSave.disabled = false;

                    const packagesContainer = document.getElementById('plans_container'); //class="collapse"
                    const subscription = { id: 0, typeId: -1 };
                    showBuyPackages(subscription, packages, packagesContainer);

                    const buyNewPlanBtn = document.getElementById('btn_buy_new_plan');
                    const chevronRight = buyNewPlanBtn.querySelector('i.fa-chevron-right');
                    buyNewPlanBtn.addEventListener('click', function () {
                        if ($(packagesContainer).hasClass('show')) {
                            $(packagesContainer).collapse('hide');
                            chevronRight.style.transform = 'rotate(0deg)';
                        } else {
                            $(packagesContainer).collapse('show');
                            chevronRight.style.transform = 'rotate(90deg)';
                        }
                    });
                } else {
                    alert("Failed to load subscriptions. Please try again later.");
                }
            },
            error: function (xhr, status, error) {
                console.error("Error fetching subscription data:", error);
                subscriptionsElement.innerHTML = '<div class="alert alert-danger">Failed to load subscriptions. Please try again later.</div>';
            }
        });


        function addSubscriptionElement(subscriptionsElement, subscription, packages, numSubscriptions, domains) {
            const subscriptionElement = document.createElement('div');
            subscriptionElement.setAttribute('id', 'subscription_' + subscription.id);
            subscriptionElement.classList.add('p-2');
            subscriptionsElement.appendChild(subscriptionElement);

            const plan = packages.find(p => p.id === subscription.typeId);
            const duration = "(" + (plan.durationMonth === 1 ? flexyconsentData['monthly'] : flexyconsentData['annual']) + ")";

            const titleRow = document.createElement('div');
            titleRow.classList.add('d-flex', 'justify-content-between', 'align-items-center');
            subscriptionElement.appendChild(titleRow);

            const title = document.createElement('h6');
            title.classList.add('fw-bold');
            title.textContent = subscription.type + " " + duration;
            titleRow.appendChild(title);

            const websiteContainer = document.createElement('div');
            websiteContainer.classList.add('d-flex', 'align-items-center', 'mb-2');
            subscriptionElement.appendChild(websiteContainer);

            const websiteIcon = document.createElement('i');
            websiteIcon.classList.add('fa-solid', 'fa-globe', 'me-2');
            websiteContainer.appendChild(websiteIcon);

            const websiteLabel = document.createElement('span');
            websiteLabel.classList.add('card-text');
            websiteLabel.textContent = flexyconsentData['website'];
            websiteContainer.appendChild(websiteLabel);

            const websiteSelector = document.createElement('select');
            websiteSelector.classList.add('form-select', 'form-select-sm', 'w-auto', 'ms-3');
            websiteSelector.style.minWidth = '200px';
            websiteSelector.setAttribute('aria-label', 'Websites');
            websiteSelector.setAttribute('id', 'websites_' + subscription.id);
            websiteContainer.appendChild(websiteSelector);

            const option = document.createElement('option');
            option.value = "0";
            option.textContent = flexyconsentData['select'];
            // websiteSelector.insertBefore(option, websiteSelector.firstChild);
            websiteSelector.appendChild(option);

            const domain = domains.find(d => d.subscriptionId === subscription.id);
            if (domain) {
                for (let i = 0; i < domains.length; i++) {
                    const option = document.createElement('option');
                    option.value = domains[i].id;
                    option.textContent = domains[i].domainName;
                    websiteSelector.appendChild(option);
                }
                websiteSelector.value = domain.id;

                if (subscription.type === 'Trial')
                    option.remove();
            } else {
                let isSelected = false;
                for (let i = 0; i < domains.length; i++) {
                    const option = document.createElement('option');
                    option.value = domains[i].id;
                    option.textContent = domains[i].domainName;

                    if (!isSelected && !domains[i].isSelected && domains[i].st === subscription.typeId) {
                        option.selected = true;
                        isSelected = true;
                        domains[i].isSelected = true;
                    }
                    websiteSelector.appendChild(option);
                }

                if (isSelected && subscription.type === 'Trial')
                    option.remove();
            }

            if (pageViewExceededObj && pageViewExceededObj.s && pageViewExceededObj.s.includes(subscription.id)) {
                const domainLink = document.createElement('a');
                domainLink.href = "#" + subscriptionElement.getAttribute('id');
                domainLink.textContent = domain ? domain.domainName : (subscription.type || '');
                domainLink.classList.add('alert-link');

                const planLink = document.createElement('a');
                planLink.href = "#" + subscriptionElement.getAttribute('id');
                planLink.textContent = subscription.type;
                planLink.classList.add('alert-link');

                let msg = flexyconsentData['pageviewLimitMsgForDomain'];
                msg = msg.replace('[domain]', domainLink.outerHTML).replace('[planName]', planLink.outerHTML);
                flexyconsentResponseTop('alert-danger', msg);
            }

            const periodContainer = document.createElement('div');
            periodContainer.classList.add('d-flex', 'align-items-center', 'mb-2');
            subscriptionElement.appendChild(periodContainer);

            const periodIcon = document.createElement('i');
            periodIcon.classList.add('fa-regular', 'fa-calendar', 'me-2');
            periodContainer.appendChild(periodIcon);

            const periodLabel = document.createElement('span');
            periodLabel.classList.add('card-text');
            periodLabel.textContent = flexyconsentData['subscriptionPeriod'] + ":";
            periodContainer.appendChild(periodLabel);

            const periodText = document.createElement('span');
            periodText.classList.add('card-text', 'ms-2');
            periodText.textContent = subscription.start + " - " + subscription.end;
            periodContainer.appendChild(periodText);


            const remainingContainer = document.createElement('div');
            remainingContainer.classList.add('d-flex', 'align-items-center', 'mb-2');
            subscriptionElement.appendChild(remainingContainer);

            const remainingIcon = document.createElement('i');
            remainingIcon.classList.add('fa-regular', 'fa-clock', 'me-2');
            remainingContainer.appendChild(remainingIcon);

            let remainTime = new Date(subscription.end) - new Date(), remainStr;
            if (remainTime < 0)
                remainTime = 0;
            const remainDays = Math.floor(remainTime / (1000 * 60 * 60 * 24));
            if (remainDays > 30) {
                const remainMonths = Math.floor(remainDays / 30);
                remainStr = flexyconsentData[remainMonths > 1 ? 'remainMonthsCount' : 'remainMonthCount'];
                remainStr = remainStr.replace('[monthCount]', remainMonths.toString());
            } else {
                remainStr = flexyconsentData[remainDays > 1 ? 'remainDaysCount' : 'remainDayCount'];
                remainStr = remainStr.replace('[dayCount]', remainDays.toString());
            }

            const text2 = document.createElement('span');
            text2.classList.add('card-text');
            if (subscription.nextTypeId === 0) {
                text2.textContent = flexyconsentData['subscriptionCancelMessage'];
                text2.classList.add('text-danger');
            } else if (subscription.nextTypeId === subscription.typeId) {
                text2.textContent = flexyconsentData['subscriptionRenewMessage'];
                text2.classList.add('text-muted');
            }
            text2.textContent += " " + remainStr;
            remainingContainer.appendChild(text2);


            const descriptionContainer = document.createElement('div');
            subscriptionElement.appendChild(descriptionContainer);

            const descriptionTitle = document.createElement('div');
            descriptionTitle.textContent = flexyconsentData['planFeatures'];
            descriptionTitle.role = 'button';
            descriptionTitle.classList.add('mt-2');
            descriptionContainer.appendChild(descriptionTitle);

            const chevronParent = document.createElement('span');
            chevronParent.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
            chevronParent.classList.add('ms-1');
            descriptionTitle.appendChild(chevronParent);

            const descriptionTextContainer = document.createElement('div');
            descriptionTextContainer.classList.add('collapse');
            descriptionContainer.appendChild(descriptionTextContainer);

            const descriptionText = document.createElement('div');
            descriptionText.classList.add('card-text', 'bg-light', 'p-2', 'rounded-3', 'text-muted');
            descriptionText.style.fontSize = '14px';
            let planName = (plan.name.split(' ')[0]).toLowerCase();
            planName = planName.replace('trial', 'plus');
            descriptionText.innerHTML = flexyconsentData[planName + 'PlanDescription'] || plan.description;
            descriptionTextContainer.appendChild(descriptionText);

            descriptionTitle.onclick = function () {
                const chevronRight = chevronParent.querySelector('i.fa-chevron-right');
                if ($(descriptionTextContainer).hasClass('show')) {
                    $(descriptionTextContainer).collapse('hide');
                    chevronRight.style.transform = 'rotate(0deg)';
                } else {
                    $(descriptionTextContainer).collapse('show');
                    chevronRight.style.transform = 'rotate(90deg)';
                }
            }

            const isFreePlan = Math.floor(plan.price) === 0;
            if (isFreePlan)
                return;

            if (subscription.id > 0 && subscription.nextTypeId > 0) {
                const btnCancel = document.createElement('a');
                btnCancel.classList.add('danger-cancel-link');
                btnCancel.textContent = flexyconsentData['cancelSubscription'];
                btnCancel.setAttribute('data-bs-toggle', 'modal');
                btnCancel.setAttribute('data-bs-target', '#modal_cancel_subscription');
                // btnCancelContainer.appendChild(btnCancel);
                titleRow.appendChild(btnCancel);
                btnCancel.addEventListener('click', event => {
                    event.preventDefault();

                    const subscriptionInfo = document.getElementById('modal_subscription_info');
                    subscriptionInfo.textContent = flexyconsentData['subscription'] + ": " + subscription.type + ' (' + subscription.start + ' - ' + subscription.end + ')';

                    const btnConfirm = document.getElementById('btn_cancel_subscription');
                    btnConfirm.onclick = async function () {
                        event.preventDefault();

                        btnConfirm.disabled = true;
                        btnConfirm.textContent = flexyconsentData['cancelling'];
                        const spinner = generateSpinner();
                        btnConfirm.appendChild(spinner);

                        $.ajax({
                            url: flexyconsentData.endpoint + 'payment/unsubscribe',
                            type: 'POST',
                            data: JSON.stringify({
                                email: flexyconsentData.email,
                                apiKey: flexyconsentData.apiKey,
                                subscriptionId: subscription.id
                            }),
                            contentType: "application/json; charset=utf-8",
                            success: function (response) {
                                const modalElement = document.getElementById('modal_cancel_subscription');
                                const modal2 = bootstrap.Modal.getOrCreateInstance(modalElement);
                                if (response.statusCode === 0) {
                                    text2.textContent = flexyconsentData['subscriptionCancelMessage'];
                                    text2.classList.remove('text-muted');
                                    text2.classList.add('text-danger');

                                    window.location.reload();
                                } else {
                                    removeSpinner(spinner);
                                    modal2.hide();
                                    flexyconsentResponseTop('alert-danger', response.statusMessage);
                                    console.error(response.statusMessage);
                                }
                            },
                            error: function (error) {
                                flexyconsentResponseTop('alert-danger', error);
                                console.log(error);
                                removeSpinner(spinner);
                            }
                        });
                    };
                });
            }
        }

        function showBuyPackages(subscription, packages, packagesContainer) {
            const tabHeader = document.createElement('ul');
            tabHeader.classList.add('nav', 'nav-tabs', 'nav-fill', 'px-3');
            packagesContainer.appendChild(tabHeader);

            const annualTabHeader = document.createElement('li');
            annualTabHeader.classList.add('nav-item');
            tabHeader.appendChild(annualTabHeader);

            const annualTabLink = document.createElement('a');
            annualTabLink.classList.add('nav-link', 'text-black', 'active', 'pe-auto');
            annualTabLink.textContent = flexyconsentData['annual'];

            annualTabHeader.appendChild(annualTabLink);


            const monthlyTabHeader = document.createElement('li');
            monthlyTabHeader.classList.add('nav-item');
            tabHeader.appendChild(monthlyTabHeader);

            const monthlyTabLink = document.createElement('a');
            monthlyTabLink.classList.add('nav-link', 'text-black');
            monthlyTabLink.textContent = flexyconsentData['monthly'];

            monthlyTabHeader.appendChild(monthlyTabLink);


            const tabContentContainer = document.createElement('div');
            tabContentContainer.classList.add('tab-content');
            packagesContainer.appendChild(tabContentContainer);

            const annualTabContent = document.createElement('div');
            annualTabContent.classList.add('tab-pane', 'fade', 'show', 'active');
            annualTabContent.id = 'annual';
            tabContentContainer.appendChild(annualTabContent);

            const subAnnualTabContent = document.createElement('div');
            subAnnualTabContent.classList.add('d-flex', 'row', 'justify-content-center', 'py-3');
            annualTabContent.appendChild(subAnnualTabContent);

            const monthlyTabContent = document.createElement('div');
            monthlyTabContent.classList.add('tab-pane', 'fade');
            monthlyTabContent.id = 'monthly';
            tabContentContainer.appendChild(monthlyTabContent);

            const subMonthlyTabContent = document.createElement('div');
            subMonthlyTabContent.classList.add('d-flex', 'row', 'justify-content-center', 'py-3');
            monthlyTabContent.appendChild(subMonthlyTabContent);

            annualTabLink.addEventListener('click', event => {
                event.preventDefault();
                annualTabLink.classList.add('active');
                monthlyTabLink.classList.remove('active');
                annualTabContent.classList.add('show', 'active');
                monthlyTabContent.classList.remove('show', 'active');
            });

            monthlyTabLink.addEventListener('click', event => {
                event.preventDefault();
                monthlyTabLink.classList.add('active');
                annualTabLink.classList.remove('active');
                monthlyTabContent.classList.add('show', 'active');
                annualTabContent.classList.remove('show', 'active');
            });

            const groups = {};
            // // packages = packages.sort((a, b) => a.duration - b.duration);
            packages.forEach(plan => {
                if (!plan.enabled)
                    return;

                if (parseFloat(plan.price) === 0)
                    return;

                plan.name = plan.name.split(' (')[0];
                plan.externalInfoLink = plan.externalInfoLink.trim();

                const tabPanelContent = plan.duration === 12 ? subAnnualTabContent : subMonthlyTabContent;

                const cardCol = document.createElement('div');
                cardCol.classList.add('col', 'card-col');
                tabPanelContent.appendChild(cardCol);

                const planCard = document.createElement('div');
                planCard.classList.add('plan-card');
                cardCol.appendChild(planCard);

                const planCardBody = document.createElement('div');
                planCardBody.classList.add('plan-card-body');
                planCard.appendChild(planCardBody);

                const headerText = document.createElement('span');
                headerText.classList.add('header-text');
                headerText.textContent = plan.name;
                planCardBody.appendChild(headerText);

                const priceContainer = document.createElement('div');
                priceContainer.classList.add('price-container');

                const priceElement = document.createElement('div');
                priceElement.classList.add('paid');

                let oldPriceContainer = null;
                if (plan.price > 0) {
                    let price = parseFloat(plan.price);
                    let oldPrice = 0;
                    let discountPercentage = 0;

                    if (plan.discountRate) {
                        price = Math.round(plan.price * (1 - plan.discountRate) * 100) / 100;
                        oldPrice = parseFloat(plan.price);
                        discountPercentage = Math.floor(plan.discountRate * 100);
                    }

                    if (plan.durationMonth === 12 && plan.otherGroupMemberId) {
                        const monthlyPlan = packages.find(p => p.id === plan.otherGroupMemberId);
                        if (monthlyPlan) {
                            if (oldPrice > 0) {
                                const twelveMonthsPrice = Math.round(monthlyPlan.price * 12 * 100) / 100;
                                oldPrice = Math.max(oldPrice, twelveMonthsPrice);
                            } else {
                                oldPrice = Math.round(monthlyPlan.price * 12 * 100) / 100;
                            }
                            discountPercentage = Math.floor((1 - price / oldPrice) * 100);
                        }
                    }
                    plan.price = price;

                    const priceParts = price.toFixed(2).split('.');
                    const currency = currencyMap[plan.currency] || plan.currency;
                    priceElement.innerHTML = `<span class="currency">${currency}</span>${priceParts[0]}<span class="cent">.${priceParts[1]}</span>`;

                    if (oldPrice > 0) {
                        const oldPriceElement = document.createElement('span');
                        oldPriceElement.classList.add('old-price');
                        oldPriceElement.innerHTML = `${currency}${oldPrice.toFixed(2)}`;

                        const discountSvg = `<svg width="20" height="35" viewBox="0 0 21 39" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill="#FF8300" clip-rule="evenodd" fill-rule="evenodd" d="M18.0808 0C16.5161 0 15.0277 0.67567 13.9977 1.8535L1.34101 16.3268C-0.480869 18.4102 -0.442043 21.5311 1.4311 23.5685L14.0068 37.247C15.034 38.3642 16.4822 39 17.9998 39H20.2725V0L18.0808 0ZM11.361 23.4843C13.5614 23.2888 15.1868 21.3465 14.9912 19.146C14.7957 16.9455 12.8534 15.3202 10.6529 15.5157C8.45245 15.7113 6.82711 17.6536 7.02263 19.8541C7.21815 22.0545 9.16049 23.6799 11.361 23.4843Z"></path></svg>`;
                        const discountElement = document.createElement('div');
                        let discountText = flexyconsentData['discountText'] || "[Number]% off";
                        discountText = discountText.replace('[Number]', discountPercentage.toString());
                        discountElement.innerHTML =
                            `<div class="discount-container">
                                <span class="d-flex">${discountSvg}</span>
                                <span class="discount-text t-body-2">${discountText}</span>
                            </div>`;

                        oldPriceContainer = document.createElement('div');
                        oldPriceContainer.classList.add('d-flex');
                        oldPriceContainer.appendChild(oldPriceElement);
                        oldPriceContainer.appendChild(discountElement);
                        priceContainer.appendChild(oldPriceContainer);
                    }

                } else if (plan.externalInfoLink) {
                    priceElement.innerHTML = `<span class="custom-price">Custom Price</span>`;
                } else {
                    priceElement.innerHTML = `<span class="free">Free</span>`;
                    plan.price = 0;
                }

                priceContainer.appendChild(priceElement);
                planCardBody.appendChild(priceContainer);

                const cardText = document.createElement('div');
                cardText.classList.add('card-text', 'mb-5', 'text-center', 'align-middle');
                let planName = (plan.name.split(' ')[0]).toLowerCase();
                plan.description = flexyconsentData[planName + 'PlanDescription'] || plan.description;
                cardText.innerHTML = plan.description;
                planCardBody.appendChild(cardText);

                const button = document.createElement('button');
                button.id = `btn_${plan.id}`;
                button.classList.add('btn', 'btn-subscribe');
                if (plan.id !== subscription.nextTypeId) {
                    button.classList.add('btn-success');
                    // setTextContentTranslationByElement(button, plan.externalInfoLink ? 'contactUs' : 'buy');
                    button.innerText = flexyconsentData[plan.externalInfoLink ? 'contactUs' : 'buy'] || (plan.externalInfoLink ? 'Contact Us' : 'Buy');
                } else {
                    button.classList.add('btn-secondary');
                    button.innerText = flexyconsentData['subscribed'];
                    button.disabled = true;
                }
                planCardBody.appendChild(button);
                button.addEventListener('click', event => {
                    event.preventDefault();

                    plan.subscriptionId = subscription.id;
                    const packageJson = JSON.stringify(plan);
                    if (plan.externalInfoLink) {
                        window.open(plan.externalInfoLink, "_blank");
                    } else {
                        localStorage.setItem("buying_package", packageJson);
                        flexyconsentGoPage('paymentPage');
                    }
                });
            });

            if (subAnnualTabContent.children.length === 0) {
                monthlyTabLink.click();
                annualTabHeader.style.display = 'none';
                monthlyTabHeader.style.display = 'none';
            } else if (subMonthlyTabContent.children.length === 0) {
                annualTabLink.click();
                monthlyTabHeader.style.display = 'none';
                annualTabHeader.style.display = 'none';
            }
        }
    }


    /**
     * Payment Page
     */
    function flexyconsent_paymentPage() {
        var paymentPage = $("#paymentPage");
        if (paymentPage.length === 0)
            return;

        if (!isRealEmail()) {
            flexyconsentGoPage('updateUserSettingsPage');
        }

        const plan = JSON.parse(localStorage.getItem("buying_package"));
        // const project = JSON.parse(localStorage.getItem("project"));

        if (!plan) {
            flexyconsentResponse('alert-danger', 'Invalid request');
            flexyconsentGoPage('subscriptionPage');
            return;
        }

        // if (plan.price === 0)
        //     $('#flexyconsent_title').text(flexyconsentData.paymentPageNewPlanTitle.replace('[PlanName]', plan.name));

        $('#flexyconsent_package_name').text(plan.name);
        // const planName = (plan.name.split(' ')[0]).toLowerCase();
        // const description = flexyconsentData[planName + 'PlanDescriptionn'] || plan.description;
        // $('#flexyconsent_description').html(description);
        $('#flexyconsent_description').html(plan.description);
        $('#flexyconsent_price').text(plan.price.toFixed(2));
        $('#flexyconsent_currency').text(plan.currency);

        if (plan.price > 0) {
            const btnPaypal = document.getElementById("flexyconsent_paypal");
            btnPaypal.classList.remove('d-none');
            btnPaypal.addEventListener('click', subscribe);

            const btnCreditCard = document.getElementById("flexyconsent_credit_card");
            btnCreditCard.classList.remove('d-none');
            btnCreditCard.addEventListener('click', subscribe);
        } else {
            // $('#flexyconsent_title').text(flexyconsentData.paymentPageNewPlanTitle.replace('[PlanName]', plan.name));
            // const btnFree = document.getElementById("flexyconsent_btn_free");
            // btnFree.classList.remove('d-none');
            // btnFree.addEventListener('click', subscribe);
            alert('Free plan selected! You will be redirected to the subscription page.');
            flexyconsentGoPage('subscriptionPage');
            return;
        }

        function subscribe() {
            if (document.getElementById('btn_spinner'))
                return;

            const spinner = generateSpinner();
            const button = this;
            // button.disabled = true;
            button.appendChild(spinner);
            $.ajax({
                url: flexyconsentData.endpoint + 'payment/pay',
                type: 'POST',
                data: JSON.stringify(
                    {
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        projectId: Number(flexyconsentData.projectId),
                        subscriptionTypeId: plan.id,
                        subscriptionId: plan.subscriptionId,
                        approveUrl: flexyconsentReturnPage('subscriptionPage'),
                        cancelUrl: flexyconsentReturnPage('subscriptionPage')
                    }
                ),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (response.statusCode === 0) {
                        // flexyconsentResponse('alert-success', 'Subscription successful', flexyconsentData.redirectRoot + 'subscriptionPage', 'Go to subscription page');

                        if (plan.price > 0) {
                            window.location.href = response.content;
                        } else if (response.content) {
                            alert(response.content);
                        } else {
                            flexyconsentGoPage('subscriptionPage');
                        }
                    } else if (response.statusCode === 26) {
                        flexyconsentResponseTop('alert-warning', response.statusMessage);
                        flexyconsentGoPage('updateUserSettingsPage');
                    } else if (flexyconsentData.responseMessages[response.statusCode]) {
                        flexyconsentResponse('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                    } else {
                        flexyconsentResponse('alert-danger', response.statusMessage);
                    }

                    // button.disabled = false;
                    spinner.remove();
                },
                error: function (error) {
                    flexyconsentResponseTop('alert-danger', error);
                    console.log(error);
                    button.disabled = false;
                    spinner.remove();
                }
            });
        }

    }

    function generateSpinner() {
        const spinner = document.createElement('span');
        spinner.id = 'btn_spinner';
        spinner.setAttribute('role', 'status');
        spinner.setAttribute('aria-hidden', 'true');
        spinner.classList.add('spinner-border', 'spinner-border-sm', 'ms-2', 'text-light');
        spinner.started = new Date();
        return spinner;
    }

    function removeSpinner(spinner, ff) {
        var endDate = new Date();
        var msecs = endDate.getTime() - spinner.started.getTime();
        console.debug("msecs=" + msecs);
        if (msecs >= 2000) {
            spinner.remove();
            if (ff)
                ff();
        }
        else
            setTimeout(function () { removeSpinner(spinner, ff); }, 2001 - msecs);
    }



    /* ------------------------------------------------------------------
     * Consent Logs
     * ------------------------------------------------------------------ */

    function fcDownloadCsv(filename, csv) {
        // The BOM keeps Excel from mangling non-ASCII values.
        const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    /** Sort a copy of the rows by one field, ascending or descending. */
    function fcSortLogs(logs, field, ascending) {
        const dir = ascending ? 1 : -1;

        return logs.slice().sort(function (a, b) {
            let x = a[field];
            let y = b[field];

            if (field === 'pageViews' || field === 'id') {
                x = Number(x) || 0;
                y = Number(y) || 0;
            } else if (field === 'date') {
                x = Date.parse(x) || 0;
                y = Date.parse(y) || 0;
            } else {
                x = String(x === undefined || x === null ? '' : x).toLowerCase();
                y = String(y === undefined || y === null ? '' : y).toLowerCase();
            }

            if (x < y) return -1 * dir;
            if (x > y) return 1 * dir;
            return 0;
        });
    }

    /**
     * CSV cell for an export a spreadsheet will open: always quoted, and a value
     * starting with = + - @ gets a leading quote so it stays text instead of
     * running as a formula (client ids and domains come from visitors' browsers).
     * Same rule as the publisher panel's consent-log export.
     */
    function fcCsvCellSafe(value) {
        const s = (value === undefined || value === null) ? '' : String(value);
        const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
        return '"' + safe.replace(/"/g, '""') + '"';
    }

    function fcToCsvSafe(headers, rows) {
        const lines = [headers.map(fcCsvCellSafe).join(',')];
        rows.forEach(function (row) {
            lines.push(row.map(fcCsvCellSafe).join(','));
        });
        return lines.join('\r\n');
    }

    /** Bootstrap badge class for a consent state (client_consent_state names). */
    function fcConsentStateClass(state) {
        switch (String(state || '').toUpperCase()) {
            case 'ALL_ACCEPTED':
                return 'bg-success';
            case 'ALL_REJECTED':
                return 'bg-danger';
            case 'PARTIALLY_ACCEPTED':
                return 'bg-warning text-dark';
            default:
                return 'bg-secondary';
        }
    }

    function fcLogT(key, fallback) {
        return (typeof flexyconsentData !== 'undefined' && flexyconsentData && flexyconsentData[key]) || fallback;
    }

    /**
     * The dashboard's stat rows (and so its CSV) from a cmp/data-stats-simple
     * answer: the sums over the chosen range, as plain numbers under
     * Projects["<projectId>"], as the panel and the Shopify app read them. null
     * when the answer has no entry for the project. "0" is never used: it is a
     * summary, and with a project id it is all zeros.
     *
     * cmp/data-stats, read until now, puts the project's all-time total in each
     * field's .Total and the range only in .Days, so every row and the CSV showed
     * lifetime figures under the picked dates.
     */
    function fcDashboardStats(response, projectId) {
        const id = Number(projectId);
        const projectStats = id > 0 && response && response.Projects ? response.Projects[String(id)] : null;
        if (!projectStats) return null;
        const n = key => Number(projectStats[key]) || 0;
        return {
            visitsTotal: {
                visitsTotal: n('visitsTotal')
            },
            visitorVisits: {
                visitsNewClient: n('visitsNewClient'),
                visitsExistingClient: n('visitsExistingClient'),
            },
            visitorConsentState: {
                visitsWithConsent: n('visitsWithConsent'),
                visitsWithoutConsent: n('visitsWithoutConsent'),
                visitsNoPreference: n('visitsNoPreference'),
            },
            pageViews: {
                pageViewsWithNoPreference: n('pageViewsWithNoPreference'),
                pageViewsWithConsent: n('pageViewsWithConsent'),
                pageViewsWithoutConsent: n('pageViewsWithoutConsent'),
                pageViewsTotal: n('pageViewsTotal'),
            },
            visitorPreferences: {
                consentNotRequired: n('notRequired'),
                consentRequests: n('consentRequests'),
                consentAccepts: n('consentAccepts'),
                consentRejects: n('consentRejects'),
                consentPartiallyAccepts: n('consentPartiallyAccepts'),
                // cancels: n('consentCancels'),
            },
        };
    }

    /** The dashboard date picker's preset names and buttons, in the admin language. */
    function fcDateRangeLabels() {
        return {
            today: fcLogT('rangeToday', 'Today'),
            yesterday: fcLogT('rangeYesterday', 'Yesterday'),
            thisWeek: fcLogT('rangeThisWeek', 'This Week'),
            last7: fcLogT('rangeLast7Days', 'Last 7 Days'),
            thisMonth: fcLogT('rangeThisMonth', 'This Month'),
            lastMonth: fcLogT('rangeLastMonth', 'Last Month'),
            last30: fcLogT('rangeLast30Days', 'Last 30 Days'),
            thisYear: fcLogT('rangeThisYear', 'This Year'),
            lastYear: fcLogT('rangeLastYear', 'Last Year'),
            last365: fcLogT('rangeLast365Days', 'Last 365 Days'),
            apply: fcLogT('rangeApply', 'Apply'),
            cancel: fcLogT('rangeCancel', 'Cancel'),
            custom: fcLogT('rangeCustomRange', 'Custom Range')
        };
    }

    /** daterangepicker `ranges`: label -> [start, end], in the order they are listed. */
    function fcDateRangePresets(t) {
        const r = {};
        r[t.today] = [moment(), moment()];
        r[t.yesterday] = [moment().subtract(1, 'days'), moment().subtract(1, 'days')];
        r[t.thisWeek] = [moment().startOf('week'), moment()];
        r[t.last7] = [moment().subtract(6, 'days'), moment()];
        r[t.thisMonth] = [moment().startOf('month'), moment()];
        r[t.lastMonth] = [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')];
        r[t.last30] = [moment().subtract(29, 'days'), moment()];
        r[t.thisYear] = [moment().startOf('year'), moment()];
        r[t.lastYear] = [moment().subtract(1, 'year').startOf('year'), moment().subtract(1, 'year').endOf('year')];
        r[t.last365] = [moment().subtract(364, 'days'), moment()];
        return r;
    }

    /** The visitor-facing name of a consent state; an unknown state is shown as sent. */
    function fcConsentStateLabel(state) {
        switch (state) {
            case 'ALL_ACCEPTED': return fcLogT('consentStateAllAccepted', 'All Accepted');
            case 'ALL_REJECTED': return fcLogT('consentStateAllRejected', 'All Rejected');
            case 'PARTIALLY_ACCEPTED': return fcLogT('consentStatePartiallyAccepted', 'Partially Accepted');
            case 'NOT_REQUIRED': return fcLogT('consentStateNotRequired', 'Not Required');
            case 'PENDING': return fcLogT('consentStatePending', 'Pending');
            default: return state ? String(state) : '-';
        }
    }

    /**
     * Where a decision came from (J86 `source`). "" is a decision recorded before
     * 24 Sep 2026 or by an older cached banner -- "Not recorded", never a guess.
     * The automatic GPC opt-out is not the visitor's own click, and says so.
     */
    function fcConsentSourceLabel(source) {
        // One label table for the log and the dashboard card: fcSourceLabel, below the wrapper.
        return fcSourceLabel(source, fcLogT);
    }

    /**
     * J110: whether the US Global Privacy Control opt-out was in force for the
     * decision (the log's gpcApplied). null or absent -- every row before
     * 25 Sep 2026, older banners, an older backend -- is "Not recorded".
     * The publisher panel's consentGpcLabel.
     */
    function fcConsentGpcLabel(gpc) {
        if (gpc === true) return fcLogT('gpcApplied', 'Applied');
        if (gpc === false) return fcLogT('gpcNotApplied', 'Not applied');
        return fcLogT('sourceNotRecorded', 'Not recorded');
    }

    /**
     * A log row's day for display. The API sends the report DATE ("2026-07-20");
     * new Date() would read that as UTC midnight and show the day before anywhere
     * west of UTC, so a bare date is built from its local parts.
     */
    function fcConsentLogDate(value, locale) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
        const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
        if (value === undefined || value === null || value === '' || isNaN(d.getTime())) {
            return (value === undefined || value === null) ? '' : String(value);
        }
        return d.toLocaleDateString(locale || undefined, { year: 'numeric', month: 'short', day: '2-digit' });
    }

    /** The seven columns of a consent-log row as shown (the CSV writes the raw ISO day instead). */
    function fcConsentLogCells(log, locale) {
        return [
            fcConsentLogDate(log.date, locale),
            log.domain || '',
            log.clientId || '',
            fcConsentStateLabel(log.consentState),
            fcConsentSourceLabel(log.source),
            fcConsentGpcLabel(log.gpcApplied),
            String(log.pageViews || 0)
        ];
    }

    function flexyconsent_consentLogsPage() {
        const page = document.getElementById('consentLogsPage');
        if (!page) return;

        const PAGE_SIZE = 20;
        // The API's page: the newest 40 rows, then 40 older than the smallest id
        // loaded so far (idLimit). Same paging as the publisher panel.
        const FETCH_SIZE = 40;
        const locale = document.documentElement.lang || undefined;

        let logs = [];
        let sortField = 'date';
        let sortAsc = false;
        let pageIndex = 0;
        let lastId = 0;
        // Whether the rows in memory have an older page behind them -- set only by
        // a successful answer, so a failed refresh restores Load more from the
        // rows it puts back, not from the button (which an earlier refresh still
        // in flight has already hidden).
        let hasMore = false;
        let seq = 0;

        const statusEl = document.getElementById('consent_logs_status');
        const wrapperEl = document.getElementById('consent_logs_wrapper');
        const emptyEl = document.getElementById('consent_logs_empty');
        const bodyEl = document.getElementById('consent_logs_body');
        const exportBtn = document.getElementById('consent_logs_export');
        const moreBtn = document.getElementById('consent_logs_more');

        function totalPages() {
            return Math.max(1, Math.ceil(logs.length / PAGE_SIZE));
        }

        function render() {
            const sorted = fcSortLogs(logs, sortField, sortAsc);
            const slice = sorted.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE);

            bodyEl.textContent = '';

            slice.forEach(function (log) {
                const tr = document.createElement('tr');
                const cells = fcConsentLogCells(log, locale);

                cells.forEach(function (text, i) {
                    const td = document.createElement('td');
                    if (i === 3) {
                        const badge = document.createElement('span');
                        badge.className = 'badge ' + fcConsentStateClass(log.consentState);
                        badge.textContent = text;
                        td.appendChild(badge);
                    } else {
                        td.textContent = text;
                    }
                    if (i === 2) td.className = 'text-break small';
                    if (i === cells.length - 1) td.className = 'text-end';
                    tr.appendChild(td);
                });
                // J258: the row's visitor key into the privacy-request tool above the log, looked up at once.
                tr.appendChild(fcPrivacyLookupCell(log.clientId));

                bodyEl.appendChild(tr);
            });

            document.getElementById('consent_logs_count').textContent =
                flexyconsentData['logsTotal'].replace('[count]', logs.length);
            document.getElementById('consent_logs_page').textContent =
                flexyconsentData['logsPageOf']
                    .replace('[page]', pageIndex + 1)
                    .replace('[total]', totalPages());

            document.getElementById('consent_logs_prev').disabled = pageIndex === 0;
            document.getElementById('consent_logs_next').disabled = pageIndex >= totalPages() - 1;
        }

        function show(state) {
            statusEl.classList.toggle('d-none', state !== 'loading');
            wrapperEl.classList.toggle('d-none', state !== 'ready');
            emptyEl.classList.toggle('d-none', state !== 'empty');
        }

        /** reset: the newest page, replacing what is shown. Otherwise the next older page, appended. */
        function load(reset) {
            if (!reset && !lastId) return;
            const mine = ++seq;
            const body = { projectId: Number(flexyconsentData.projectId), limit: FETCH_SIZE };
            if (reset) {
                // Nothing that belongs to the previous answer while this one loads:
                // no Load more, no export, no empty text.
                show('loading');
                exportBtn.disabled = true;
                moreBtn.classList.add('d-none');
            } else {
                body.idLimit = lastId;
            }
            moreBtn.disabled = true;

            // A failed request -- a transport error, a body that is not the API's
            // JSON, or a non-zero statusCode (an expired API key, say) -- is not an
            // empty page: it says so and keeps what was on screen. A failed "Load
            // more" keeps the rows and the button; a failed refresh brings back the
            // rows (and Load more) it was about to replace. Same as the panel.
            // The rows stay in memory until a new page replaces them; hasMore is
            // theirs, whatever the button showed when this request started.
            function failed() {
                moreBtn.disabled = false;
                if (reset) {
                    moreBtn.classList.toggle('d-none', !hasMore);
                    exportBtn.disabled = !logs.length;
                    show(logs.length ? 'ready' : 'none');
                    if (logs.length) render();
                }
                flexyconsentResponse('alert-danger', flexyconsentData['logsLoadFailed']);
            }

            $.ajax({
                url: flexyconsentData.endpoint + 'cmp/consent-logs',
                type: 'POST',
                data: JSON.stringify(body),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (mine !== seq) return;
                    if (!response || typeof response !== 'object' || response.statusCode !== 0) {
                        failed();
                        return;
                    }
                    moreBtn.disabled = false;
                    const fresh = Array.isArray(response.logs) ? response.logs : [];

                    if (reset) {
                        logs = [];
                        lastId = 0;
                        pageIndex = 0;
                    }
                    logs = logs.concat(fresh);
                    fresh.forEach(function (l) {
                        const id = Number(l.id) || 0;
                        if (id > 0 && (!lastId || id < lastId)) lastId = id;
                    });
                    hasMore = fresh.length >= FETCH_SIZE && !!lastId;
                    moreBtn.classList.toggle('d-none', !hasMore);

                    if (!logs.length) {
                        show('empty');
                        return;
                    }

                    // After "Load more", open the page where the new rows begin
                    // in the current sort order.
                    if (!reset && fresh.length) {
                        const sorted = fcSortLogs(logs, sortField, sortAsc);
                        let first = -1;
                        for (let i = 0; i < sorted.length && first < 0; i++) {
                            if (fresh.indexOf(sorted[i]) >= 0) first = i;
                        }
                        if (first >= 0) pageIndex = Math.floor(first / PAGE_SIZE);
                    }

                    exportBtn.disabled = false;
                    show('ready');
                    render();
                },
                error: function (error) {
                    if (mine !== seq) return;
                    console.log(error);
                    failed();
                }
            });
        }

        page.querySelectorAll('th[data-sort]').forEach(function (th) {
            th.addEventListener('click', function () {
                const field = th.dataset.sort;
                if (field === sortField) {
                    sortAsc = !sortAsc;
                } else {
                    sortField = field;
                    sortAsc = true;
                }
                pageIndex = 0;
                render();
            });
        });

        document.getElementById('consent_logs_prev').addEventListener('click', function () {
            if (pageIndex > 0) { pageIndex--; render(); }
        });

        document.getElementById('consent_logs_next').addEventListener('click', function () {
            if (pageIndex < totalPages() - 1) { pageIndex++; render(); }
        });

        document.getElementById('consent_logs_refresh').addEventListener('click', function () { load(true); });
        // J258: the privacy-request tool above the log; after an erase the visitor's rows leave the list.
        fcBindPrivacyLookup();
        fcPrivacyAfterErase = function () { load(true); };
        moreBtn.addEventListener('click', function () { load(false); });

        // The rows loaded so far, in the order shown, with the table's seven
        // columns and translated headings -- the panel's export. The internal
        // log id is not exported: the panel does not show it, and the old
        // header row (raw field names) is gone anyway, so nothing that parsed
        // the previous layout would keep working by keeping it.
        exportBtn.addEventListener('click', function () {
            const sorted = fcSortLogs(logs, sortField, sortAsc);
            const csv = fcToCsvSafe(
                [
                    fcLogT('logDate', 'Date'), fcLogT('logDomain', 'Domain'), fcLogT('logClientId', 'Client ID'),
                    fcLogT('logConsentState', 'Consent State'), fcLogT('source', 'Source'),
                    fcLogT('gpcOptOutColumn', 'GPC opt-out'), fcLogT('logPageViews', 'Page Views')
                ],
                // The raw ISO day ("2026-07-20") in the file, as the panel writes it:
                // unambiguous for any spreadsheet, whatever its locale.
                sorted.map(function (l) {
                    const cells = fcConsentLogCells(l, locale);
                    cells[0] = (l.date === undefined || l.date === null) ? '' : String(l.date);
                    return cells;
                })
            );
            const stamp = new Date().toISOString().split('T')[0].replace(/-/g, '');
            fcDownloadCsv('flexyconsent-logs-' + stamp + '.csv', csv);
        });

        load(true);
    }

    async function flexyconsent_cookieManagerPage() {
        var cookieManagerPage = $("#cookieManagerPage");
        // The Cookie Scanner page (pages/cookieScannerPage.php) reuses the scanner code below.
        if (document.getElementById('cookieScannerPage')) {
            loadCookieScannerPage();
            return;
        }
        if (cookieManagerPage.length === 0)
            return;

        // Check if required DOM elements exist - UPDATED: Changed to select_domain
        const domainDropdown = document.getElementById('select_domain');
        const languageDropdown = document.getElementById('select_language');
        const container = document.getElementById('cookie_manager_container');

        if (!domainDropdown) {
            console.error('Domain dropdown not found - make sure element with ID "select_domain" exists');
            return;
        }

        if (!languageDropdown) {
            console.error('Language dropdown not found - make sure element with ID "select_language" exists');
            return;
        }

        if (!container) {
            console.error('Cookie manager container not found - make sure element with ID "cookie_manager_container" exists');
            return;
        }

        // try {
        //     await loadLanguageDropdown();
        // } catch (error) {
        //     console.error('Error loading languages:', error);
        // }

        // UPDATED: Load domains instead of projects
        try {
            let domains = null;
            $.ajax({
                url: flexyconsentData.endpoint + 'project-domain/list',
                type: 'POST',
                data: JSON.stringify(
                    {
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        projectTypeId: 2,
                        method: 1,
                        languages: true
                    }
                ),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (response.statusCode === 0) {
                        languageDropdown.innerHTML = '';
                        const langSelector = document.getElementById('select_language');
                        response.languages.forEach(lang => {
                            const option = document.createElement('option');
                            option.value = lang.shortCode;
                            option.text = lang.name;

                            // if (lang.shortCode === config.primaryLanguage) {
                            //     option.selected = "selected";
                            //     option.checked = true;
                            //     langSelector.value = option.shortCode;
                            // }
                            langSelector.appendChild(option);
                        });


                        // Clear existing options first to prevent duplicates
                        domainDropdown.innerHTML = '';

                        // Add domain options
                        let firstValidDomain = null;
                        if (response.domains.length > 0) {
                            response.domains.forEach(domain => {
                                const option = document.createElement('option');
                                option.value = domain.id;
                                option.text = domain.domainName;
                                domainDropdown.appendChild(option);

                                // Store first domain for default selection
                                if (!firstValidDomain) {
                                    firstValidDomain = domain;
                                }
                            });
                        } else {
                            console.error('No domains available');
                            flexyconsentResponseTop('alert-danger', 'No domains available');
                            return;
                        }

                        // Set first domain as default if no URL parameter is provided
                        const selectedDomainId = new URLSearchParams(window.location.search).get("id");
                        if (selectedDomainId) {
                            domainDropdown.value = selectedDomainId;
                        } else if (firstValidDomain) {
                            domainDropdown.value = firstValidDomain.id;
                        }

                        domainDropdown.dispatchEvent(new Event('change'));
                    } else {
                        console.error('Error loading domains: ' + response.statusMessage);
                        flexyconsentResponseTop('alert-danger', 'Failed to load domains: ' + response.statusMessage);
                        return;
                    }
                },
                error: function (error) {
                    console.error('Error loading domains:', error);
                    flexyconsentResponseTop('alert-danger', 'Failed to load domains: ' + error);
                    return;
                }
            });

            // UPDATED: Changed event listener to use domain instead of project
            domainDropdown.addEventListener('change', function () {
                domainDropdown.classList.remove('d-none');
                loadCookiesForDomain(domainDropdown.value);
                setCookieScanUrl(domainDropdown.options[domainDropdown.selectedIndex].text, 1);
            });

        } catch (error) {
            console.error('Error loading domains:', error);
            flexyconsentResponseTop('alert-danger', 'Failed to load domains: ' + error.message);
        }

        var cookieInventoryRequest = 0;
        const inventoryRefresh = document.getElementById('fc_inventory_refresh');
        if (inventoryRefresh) inventoryRefresh.addEventListener('click', function () {
            if (domainDropdown.value) loadCookiesForDomain(domainDropdown.value);
        });

        /**
         * options.unseen: read "Cookies ready to delete" again too (after a save, delete or import of the table). The
         * card is read when the website changes, never for "Refresh" alone: its request reads every stored page.
         */
        async function loadCookiesForDomain(domainId, options) {
            if (String(domainDropdown.value) !== String(domainId)) return;
            fcScanComparisonMount(document.getElementById('fc_scan_comparison'), domainId, function(payload) {
                return $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies-scan-diff',
                    type: 'POST', contentType: 'application/json; charset=utf-8', data: JSON.stringify(payload)
                });
            }, fcPolicyT);
            const unseenRoot = document.getElementById('fc_unseen_cookies');
            if (unseenRoot && ((options && options.unseen) || !unseenRoot.fcUnseen || String(unseenRoot.fcUnseen.domainId) !== String(domainId))) {
                fcUnseenCookiesMount(unseenRoot, domainId, function (payload) {
                    return $.ajax({
                        url: flexyconsentData.endpoint + 'cmp/page-cookies-unseen',
                        type: 'POST', contentType: 'application/json; charset=utf-8', dataType: 'json', data: JSON.stringify(payload)
                    });
                }, fcPolicyT, {
                    confirm: function (text) { return window.confirm(text); },
                    notify: function (kind, text) { flexyconsentResponseTop(kind === 'success' ? 'alert-success' : 'alert-danger', fcEscapeHtml(text)); },
                    // The server changed the list: the table and the publication status are read again (not this card).
                    onDeleted: function () { loadCookiesForDomain(domainId); }
                });
            }
            const request = cookieInventoryRequest = (cookieInventoryRequest || 0) + 1;
            const publicationEl = document.getElementById('fc_inventory_publication');
            if (publicationEl) publicationEl.textContent = fcPolicyT('inventoryChecking', 'Checking publication status...');
            const container = document.getElementById('cookie_manager_container');
            container.innerHTML = '<div class="text-center py-5"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div><p class="mt-3 text-muted">Loading cookies...</p></div>';

            try {
                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId)
                    }),
                    contentType: "application/json; charset=utf-8",
                    success: function (responseBody) {
                        if (request !== cookieInventoryRequest || String(domainDropdown.value) !== String(domainId)) return;
                        if (publicationEl) publicationEl.innerHTML = fcInventoryPublicationHtml(null, fcPolicyT);
                        console.log('Current cookies loaded successfully:', responseBody);
                        if (responseBody.statusCode === 0) {
                            // Backend returns cookies in "resources" field directly;
                            // each row is read once into the scanned rows' field names.
                            const cookies = fcCookieListRows(responseBody.resources);

                            // Create the data structure expected by the frontend
                            const formattedResponse = {
                                value: {
                                    resources: cookies
                                }
                            };

                            // Store for global access
                            window.currentCookies = cookies;

                            window.currentData = formattedResponse;
                            window.currentDomainId = domainId; // Changed from currentProjectId to currentDomainId

                            displayEnhancedCookieManager(formattedResponse, domainId);
                            if (publicationEl) publicationEl.innerHTML = fcInventoryPublicationHtml(responseBody.inventoryPublication, fcPolicyT);

                            // §10. Rebound here so the button always asks about the domain
                            // currently on screen, not the one it was first wired to.
                            fcPolicyInit(domainId);
                        } else {
                            console.error('Error loading cookies:', responseBody.statusMessage);
                            flexyconsentResponseTop('alert-danger', 'Failed to load cookies: ' + responseBody.statusMessage);
                        }
                    },
                    error: function (xhr, status, error) {
                        if (request !== cookieInventoryRequest || String(domainDropdown.value) !== String(domainId)) return;
                        if (publicationEl) publicationEl.innerHTML = fcInventoryPublicationHtml(null, fcPolicyT);
                        console.error('Failed to load cookies:', status, error);
                        flexyconsentResponseTop('alert-danger', 'Failed to load cookies: ' + error);
                    }
                });
            } catch (error) {
                console.error('Error loading cookies:', error);
                flexyconsentResponseTop('alert-danger', 'Error loading cookies: ' + error.message);
            }
        }

        function setCookieScanUrl(url, count) {
            if (count > 20)
                return;

            var domainDropdown = document.getElementById('select_domain'), vvx = document.getElementById('scanUrl');
            //console.log("sdfsfsdfsfsdfd " + url);
            if (vvx)
                vvx.value = 'https://' + domainDropdown.options[domainDropdown.selectedIndex].text + '/';
            else
                setTimeout(function () { setCookieScanUrl(url, count + 1); }, 200);
        }


        function filterAndSearch(allCookies, data, domainId) {
            const searchInput = document.querySelector('#cookie_manager_container input[placeholder="Search cookies..."]');
            const filterSelect = document.querySelector('#cookie_manager_container select');

            if (!searchInput || !filterSelect) {
                console.error('Search input or filter select not found');
                return;
            }

            const searchTerm = searchInput.value.toLowerCase();
            const filterType = filterSelect.value;

            let filteredCookies = allCookies.filter(cookie => {
                // Type filter
                if (filterType !== 'all' && cookie.category !== filterType) {
                    return false;
                }

                // Search filter - Updated search fields with multilingual description support
                if (searchTerm) {
                    const searchFields = [
                        cookie.name,
                        cookie.vendorProduct,
                        cookie.vendor,
                        cookie.category
                    ].map(field => String(field || '').toLowerCase());

                    // Add description search (check all language versions)
                    if (cookie.description) {
                        if (typeof cookie.description === 'object') {
                            // Search all language versions
                            Object.values(cookie.description).forEach(desc => {
                                if (desc) searchFields.push(desc.toLowerCase());
                            });
                        } else {
                            // Handle legacy string descriptions
                            searchFields.push(cookie.description.toLowerCase());
                        }
                    }

                    return searchFields.some(field => field.includes(searchTerm));
                }

                return true;
            });

            renderCookieTable(filteredCookies, data, domainId);
        }

        let currentSort = { key: null, direction: 'asc' };

        function sortTable(key) {
            const direction = currentSort.key === key && currentSort.direction === 'asc' ? 'desc' : 'asc';
            currentSort = { key, direction };

            // Update sort indicators
            document.querySelectorAll('th i.fa-sort, th i.fa-sort-up, th i.fa-sort-down').forEach(icon => {
                icon.className = 'fas fa-sort text-muted ms-1';
            });

            const header = document.querySelector(`th:nth-child(${getColumnIndex(key) + 1}) i:last-child`);
            if (header) {
                header.className = `fas fa-sort-${direction === 'asc' ? 'up' : 'down'} text-primary ms-1`;
            }

            // Re-render with sorting - Fixed selectors
            const searchInput = document.querySelector('#cookie_manager_container input[placeholder="Search cookies..."]');
            const filterSelect = document.querySelector('#cookie_manager_container select');

            // Get current filtered cookies
            const allCookies = window.currentCookies || [];
            let filteredCookies = allCookies.filter(cookie => {
                const filterType = filterSelect ? filterSelect.value : 'all';
                const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';

                if (filterType !== 'all' && cookie.category !== filterType) {
                    return false;
                }

                if (searchTerm) {
                    const searchFields = [
                        cookie.name,
                        cookie.vendorProduct,
                        cookie.vendor,
                        cookie.category
                    ].map(field => String(field || '').toLowerCase());

                    // Add description search (check all language versions)
                    if (cookie.description) {
                        if (typeof cookie.description === 'object') {
                            // Search all language versions
                            Object.values(cookie.description).forEach(desc => {
                                if (desc) searchFields.push(desc.toLowerCase());
                            });
                        } else {
                            // Handle legacy string descriptions
                            searchFields.push(cookie.description.toLowerCase());
                        }
                    }

                    return searchFields.some(field => field.includes(searchTerm));
                }

                return true;
            });

            renderCookieTable(filteredCookies, window.currentData, window.currentDomainId, key, direction);
        }

        function getColumnIndex(key) {
            const columns = ['select', 'label', 'name', 'category', 'retentionPeriod', 'actions'];
            return columns.indexOf(key);
        }

        // The Cookie Scanner page (the panel's cookie_scanner.jsp, 2026-10-21: "currently cookie scanner is part of
        // cookie manager page. Create a separate menu item for cookie scanner."): the website, the scanner card and its
        // scan history on a page of its own. Cookie Manager keeps the tracker list and the declaration script, with a
        // link here (displayEnhancedCookieManager).
        function loadCookieScannerPage() {
            const domainDropdown = document.getElementById('select_domain');
            const container = document.getElementById('cookie_scanner_container');
            if (!domainDropdown || !container)
                return;

            const show = () => {
                const domainId = domainDropdown.value;
                container.innerHTML = '';
                const scanner = createCookieScannerSection(domainId);
                container.appendChild(scanner);
                // the history is on this page: "View Status" would only open it again in a dialog
                const viewStatusBtn = scanner.querySelector('#viewStatusBtn');
                if (viewStatusBtn)
                    viewStatusBtn.remove();
                scanner.querySelector('#newScanBtn').addEventListener('click', () => showScanUrlModal(domainId));

                const history = document.createElement('div');
                history.classList.add('card', 'mb-4');
                history.id = 'scan_history_card';
                history.innerHTML = `
                    <div class="card-header d-flex justify-content-between align-items-center">
                        <h5 class="card-title mb-0"><i class="fas fa-list me-2"></i>${flexyconsentData['scanStatus']}</h5>
                        <button type="button" class="btn btn-outline-primary btn-sm" id="refreshStatusBtn">
                            <i class="fas fa-refresh me-1"></i>${flexyconsentData['refresh']}
                        </button>
                    </div>
                    <div class="card-body" id="scanStatusContent"></div>`;
                container.appendChild(history);
                history.querySelector('#refreshStatusBtn').addEventListener('click', () => refreshScanStatus());
                refreshScanStatus();
            };

            $.ajax({
                url: flexyconsentData.endpoint + 'project-domain/list',
                type: 'POST',
                data: JSON.stringify({
                    email: flexyconsentData.email,
                    apiKey: flexyconsentData.apiKey,
                    projectTypeId: 2,
                    method: 1
                }),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (!response || response.statusCode !== 0) {
                        flexyconsentResponseTop('alert-danger', 'Failed to load domains: ' + (response ? response.statusMessage : ''));
                        return;
                    }
                    const domains = response.domains || [];
                    domainDropdown.innerHTML = '';
                    if (!domains.length) {
                        flexyconsentResponseTop('alert-danger', 'No domains available');
                        return;
                    }
                    domains.forEach(domain => {
                        const option = document.createElement('option');
                        option.value = domain.id;
                        option.text = domain.domainName;
                        domainDropdown.appendChild(option);
                    });
                    // Cookie Manager's "Cookie Scanner" button opens the website chosen there
                    const wanted = new URLSearchParams(window.location.search).get('id');
                    domainDropdown.value = wanted && domains.some(d => String(d.id) === wanted) ? wanted : domains[0].id;
                    domainDropdown.addEventListener('change', show);
                    show();
                },
                error: function (xhr, status, error) {
                    console.error('Error loading domains:', status, error);
                    flexyconsentResponseTop('alert-danger', 'Failed to load domains: ' + error);
                }
            });
        }

        function createCookieScannerSection(domainId) {
            const scannerContainer = document.createElement('div');
            scannerContainer.classList.add('card', 'mb-4');
            scannerContainer.id = 'cookie_scanner_section';

            scannerContainer.innerHTML = `
                <div class="card-header">
                    <h5 class="card-title mb-0">
                        <i class="fas fa-search me-2"></i>${flexyconsentData.cookieScanner}
                    </h5>
                </div>
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-md-8">
                            <h6 class="text-primary mb-3">
                                <i class="fas fa-robot me-2"></i>${flexyconsentData.automaticDetection}
                            </h6>
                            <p class="text-muted mb-3">
                                ${flexyconsentData.cookieScannerDescription}
                            </p>
                            <div class="mb-2">
                                <h6 class="text-success mb-2">
                                    ${flexyconsentData['scanFeatures']}
                                </h6>
                                <ul class="list-unstyled mb-0">
                                    <li class="mb-1">
                                        <i class="fas fa-cookie-bite text-primary me-2"></i>
                                        ${flexyconsentData.essentialCookies}
                                    </li>
                                    <li class="mb-1">
                                        <i class="fas fa-chart-line text-info me-2"></i>
                                        ${flexyconsentData.analyticsCookies}
                                    </li>
                                    <li class="mb-1">
                                        <i class="fas fa-bullhorn text-warning me-2"></i>
                                        ${flexyconsentData.marketingCookies}
                                    </li>
                                    <li class="mb-1">
                                        <i class="fas fa-user-cog text-secondary me-2"></i>
                                        ${flexyconsentData.personalizationCookies}
                                    </li>
                                    <li class="mb-0">
                                        <i class="fas fa-puzzle-piece text-success me-2"></i>
                                        ${flexyconsentData.thirdPartyCookies}
                                    </li>
                                </ul>
                            </div>
                        </div>
                        <div class="col-md-4">
                            <div class="text-center">
                                <div class="mb-4">
                                <th><i class="fas fa-cogs me-1"></i><strong>${flexyconsentData['scannerActions']}</strong></th>
                                </div>
                                <div class="d-grid gap-2">
                                    <button type="button" class="btn btn-success btn-lg" id="newScanBtn">
                                        <i class="fas fa-play me-2"></i>${flexyconsentData['startNewScan']}
                                    </button>
                                    <button type="button" class="btn btn-info" id="viewStatusBtn">
                                        <i class="fas fa-list me-2"></i>${flexyconsentData['viewStatus']}
                                    </button>
                                </div>

                                <div class="mt-3 pt-3 border-top">
                                    <small class="text-muted">
                                        <i class="fas fa-clock me-1"></i>
                                        ${flexyconsentData['scanTime']}
                                    </small>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            return scannerContainer;
        }

        function showIpModal() {
            // Create modal element
            const modal = document.createElement('div');
            modal.classList.add('modal', 'fade');
            modal.tabIndex = -1;
            modal.id = 'ipListModal';

            modal.innerHTML = `
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-server me-2"></i>${flexyconsentData['ipListTitle']}
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body">
                            <div class="mb-3">
                                <p class="text-muted">
                                    ${flexyconsentData['ipListDescription']}
                                </p>
                            </div>
                            <div class="mb-3">
                                <label for="ipListTextarea" class="form-label">
                                    <i class="fas fa-list me-1"></i>${flexyconsentData['ipAddressesStr']}
                                </label>
                                <textarea
                                    class="form-control font-monospace"
                                    id="ipListTextarea"
                                    rows="12"
                                    readonly
                                    style="font-size: 0.9em; line-height: 1.4;"
                                >79.137.17.189
178.32.101.196
51.254.152.157
188.165.5.60
87.98.166.59
176.31.11.245
94.23.146.169
217.182.28.236
188.165.30.212
178.32.43.167
188.165.128.184
79.137.17.188
164.132.128.233
178.32.102.33
164.132.128.232
54.37.60.131
94.23.120.181
51.254.238.200
178.32.40.154
79.137.17.187
51.210.174.175
147.135.189.8
178.33.37.237
51.38.17.124
137.74.105.15
137.74.105.12
193.70.78.212
46.105.228.180
188.165.164.148
149.202.132.28
46.105.246.246
79.137.24.177
217.182.6.61
178.32.102.74
51.68.74.30
79.137.17.191
79.137.17.185
94.23.120.174
94.23.120.178
176.31.9.177
137.74.105.13
46.105.246.245
141.94.41.69
164.132.88.84
51.210.238.3
5.135.237.225
5.135.20.151
91.134.170.84</textarea>
                            </div>
                            <div class="d-flex gap-2">
                                <button type="button" class="btn btn-primary" id="copyIpListBtn">
                                    <i class="fas fa-copy me-2"></i>${flexyconsentData['copyToClipboard']}
                                </button>

                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">
                                <i class="fas fa-times me-2"></i>${flexyconsentData['close']}
                            </button>
                        </div>
                    </div>
                </div>
            `;

            // Append modal to body
            document.body.appendChild(modal);

            // Initialize Bootstrap modal
            const bsModal = new bootstrap.Modal(modal);

            // Add event listeners after modal is shown
            modal.addEventListener('shown.bs.modal', () => {
                const copyBtn = document.getElementById('copyIpListBtn');
                const textarea = document.getElementById('ipListTextarea');

                // Copy to clipboard functionality
                copyBtn.addEventListener('click', async () => {
                    try {
                        // Always copy the full textarea value, regardless of selection
                        await navigator.clipboard.writeText(textarea.value);

                        // Show success feedback
                        const originalText = copyBtn.innerHTML;
                        copyBtn.innerHTML = '<i class="fas fa-check me-2"></i>' + (flexyconsentData['copied']);
                        copyBtn.classList.remove('btn-primary');
                        copyBtn.classList.add('btn-success');

                        setTimeout(() => {
                            copyBtn.innerHTML = originalText;
                            copyBtn.classList.remove('btn-success');
                            copyBtn.classList.add('btn-primary');
                        }, 2000);

                    } catch (err) {
                        // Fallback for older browsers - select all then copy
                        textarea.select();
                        document.execCommand('copy');

                        // Show success feedback
                        const originalText = copyBtn.innerHTML;
                        copyBtn.innerHTML = '<i class="fas fa-check me-2"></i>' + (flexyconsentData['copied']);
                        copyBtn.classList.remove('btn-primary');
                        copyBtn.classList.add('btn-success');

                        setTimeout(() => {
                            copyBtn.innerHTML = originalText;
                            copyBtn.classList.remove('btn-success');
                            copyBtn.classList.add('btn-primary');
                        }, 2000);
                    }
                });
            });

            // Show the modal
            bsModal.show();

            // Clean up modal when closed
            modal.addEventListener('hidden.bs.modal', () => {
                document.body.removeChild(modal);
            });
        }

        function renderCookieTable(cookies, data, domainId, sortKey = null, sortDirection = 'asc') {
            const tbody = document.getElementById('cookiesTableBody');
            tbody.innerHTML = '';

            let sortedCookies = [...cookies];

            if (sortKey) {
                sortedCookies.sort((a, b) => {
                    // The first column shows the product name, else the cookie name.
                    let aVal = sortKey === 'label' ? fcCookieLabel(a) : a[sortKey];
                    let bVal = sortKey === 'label' ? fcCookieLabel(b) : b[sortKey];

                    // Handle boolean values
                    if (typeof aVal === 'boolean') {
                        aVal = aVal ? 1 : 0;
                        bVal = bVal ? 1 : 0;
                    }

                    // Handle string values
                    if (typeof aVal === 'string') {
                        aVal = aVal.toLowerCase();
                        bVal = bVal ? bVal.toLowerCase() : '';
                    }

                    if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
                    if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
                    return 0;
                });
            }

            // the rows on screen: "select all" and the bulk delete act on these only
            fcBulk.shown = sortedCookies;

            if (sortedCookies.length === 0) {
                const row = document.createElement('tr');
                const cell = document.createElement('td');
                cell.colSpan = 6; // the tick box column + five
                cell.classList.add('text-center', 'text-muted', 'py-5');
                cell.innerHTML = `
            <div class="d-flex flex-column align-items-center">
                <i class="fas fa-cookie-bite fa-3x mb-3 text-muted"></i>
                <h5>${flexyconsentData['noCookiesFound']}</h5>
                <p class="mb-3">${flexyconsentData['addCookieNote']} </p>
                <button type="button" class="btn btn-primary" id="fc_empty_add_cookie">
                    <i class="fa fa-plus me-2"></i>${flexyconsentData['addCookie']}
                </button>
            </div>
        `;
                // Attach a real closure over (data, domainId): the old inline onclick
                // passed arguments[0]/arguments[1] (the click event, then undefined).
                const emptyAddBtn = cell.querySelector('#fc_empty_add_cookie');
                if (emptyAddBtn) {
                    emptyAddBtn.addEventListener('click', () => showAddCookieModal(data, domainId));
                }
                row.appendChild(cell);
                tbody.appendChild(row);
            } else {
                sortedCookies.forEach(cookie => {
                    const row = createEnhancedCookieRow(cookie, data, domainId);
                    tbody.appendChild(row);
                });
            }
            fcBulkUpdate();
        }

        function createEnhancedCookieRow(cookie, data, domainId) {
            const row = document.createElement('tr');
            row.classList.add('cookie-row');

            // Tick box for the bulk delete. Every row gets one, as every row has the delete button below.
            row.appendChild(fcBulkRowCell(cookie));

            // Display Name cell (first column) with comprehensive badges
            const displayNameCell = document.createElement('td');
            const displayNameContainer = document.createElement('div');

            const displayNameSpan = document.createElement('span');
            displayNameSpan.textContent = fcCookieLabel(cookie) || 'N/A';
            displayNameSpan.classList.add('fw-bold');
            displayNameContainer.appendChild(displayNameSpan);

            // Vendor info
            if (cookie.vendor) {
                const vendorSpan = document.createElement('small');
                vendorSpan.classList.add('text-muted', 'd-block');
                vendorSpan.textContent = `by ${cookie.vendor}`;
                displayNameContainer.appendChild(vendorSpan);
            }

            // Add badge for custom/system cookies
            if (cookie.custom) {
                const customBadge = document.createElement('span');
                customBadge.classList.add('badge', 'bg-success', 'ms-2');
                customBadge.textContent = 'Custom';
                customBadge.style.fontSize = '0.7rem';
                displayNameContainer.appendChild(customBadge);
            } else {
                const systemBadge = document.createElement('span');
                systemBadge.classList.add('badge', 'bg-outline-secondary', 'text-secondary', 'border', 'border-secondary', 'ms-2');
                systemBadge.textContent = 'System';
                systemBadge.style.fontSize = '0.7rem';
                systemBadge.style.backgroundColor = 'transparent';
                displayNameContainer.appendChild(systemBadge);
            }

            displayNameCell.appendChild(displayNameContainer);
            row.appendChild(displayNameCell);

            // Name cell (second column)
            const nameCell = document.createElement('td');
            nameCell.textContent = cookie.name || '';
            nameCell.classList.add('font-monospace', 'small');
            row.appendChild(nameCell);

            // Type
            const typeCell = document.createElement('td');
            const typeSpan = document.createElement('span');
            typeSpan.textContent = cookie.category || 'unspecified';
            typeSpan.classList.add('badge', getTypeColor(cookie.category));
            typeCell.appendChild(typeSpan);
            row.appendChild(typeCell);

            // Retention Period
            const retentionCell = document.createElement('td');
            retentionCell.textContent = cookie.retentionPeriod || 'Session';
            if (cookie.retentionPeriod === 'Session') {
                retentionCell.classList.add('text-warning');
            }
            row.appendChild(retentionCell);

            // Actions
            const actionsCell = document.createElement('td');
            actionsCell.classList.add('text-nowrap');

            // View/Details button
            const viewButton = document.createElement('button');
            viewButton.classList.add('btn', 'btn-sm', 'btn-outline-info', 'me-1');
            viewButton.innerHTML = '<i class="fa fa-eye"></i>';
            viewButton.title = 'View Details';
            viewButton.addEventListener('click', () => showCookieDetailsModal(cookie));
            actionsCell.appendChild(viewButton);

            const editButton = document.createElement('button');
            editButton.classList.add('btn', 'btn-sm', 'btn-outline-primary', 'me-1');
            editButton.innerHTML = '<i class="fa fa-edit"></i>';
            editButton.title = 'Edit';
            editButton.addEventListener('click', () => showEditCookieModal(cookie, data, domainId));
            actionsCell.appendChild(editButton);

            const deleteButton = document.createElement('button');
            deleteButton.classList.add('btn', 'btn-sm', 'btn-outline-danger');
            deleteButton.innerHTML = '<i class="fa fa-trash"></i>';
            deleteButton.title = 'Delete';
            deleteButton.addEventListener('click', () => deleteCookieConfirm(cookie, data, domainId));
            actionsCell.appendChild(deleteButton);

            row.appendChild(actionsCell);
            return row;
        }


        function getTypeColor(type) {
            switch (type?.toLowerCase()) {
                case 'essential': return 'bg-danger';
                case 'personalization': return 'bg-primary';
                case 'analytics': return 'bg-info';
                case 'marketing': return 'bg-warning';
                case 'security': return 'bg-dark';
                case 'other': return 'bg-secondary';
                default: return 'bg-light text-dark';
            }
        }

        function showCookieDetailsModal(cookie) {
            const modal = document.createElement('div');
            modal.classList.add('modal', 'fade');
            modal.tabIndex = -1;

            // Get selected language shortCode for description display
            const languageDropdown = document.getElementById('select_language');
            let selectedLanguageCode = 'en_uk'; // default fallback to English

            if (languageDropdown && languageDropdown.selectedOptions.length > 0) {
                const selectedOption = languageDropdown.selectedOptions[0];
                const selectedId = selectedOption.value;

                // Try to get shortCode from data attribute first, then lookup by ID
                selectedLanguageCode = fcDescriptionLanguage(selectedOption);
            }

            console.log('Details modal showing description for language:', selectedLanguageCode);

            // Get description for selected language with fallbacks
            let displayDescription = 'No description provided';
            if (cookie.description) {
                if (typeof cookie.description === 'object') {
                    displayDescription = cookie.description[selectedLanguageCode] ||
                        cookie.description['en_uk'] ||
                        cookie.description['en'] ||
                        Object.values(cookie.description)[0] ||
                        'No description provided';
                } else {
                    // Handle legacy string descriptions
                    displayDescription = cookie.description;
                }
            }

            modal.innerHTML = `
        <div class="modal-dialog modal-lg">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">
                        ${flexyconsentData['cookieDetails']} ${fcEscapeHtml(cookie.name)}
                    </h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body">
                    <div class="row">
                        <div class="col-md-6">
                            <h6 class="text-primary">${flexyconsentData['basicInformation']}</h6>
                            <dl class="row">
                                <dt class="col-sm-5">${flexyconsentData['displayName']} :</dt>
                                <dd class="col-sm-7">${fcEscapeHtml(cookie.vendorProduct || 'N/A')}</dd>
                                <dt class="col-sm-5">${flexyconsentData['name']} :</dt>
                                <dd class="col-sm-7">${fcEscapeHtml(cookie.name || 'N/A')}</dd>
                                <dt class="col-sm-5">${flexyconsentData['type']} :</dt>
                                <dd class="col-sm-7">${fcEscapeHtml(cookie.category || 'N/A')}</dd>
                                <dt class="col-sm-5">${flexyconsentData['retentionPeriod']} :</dt>
                                <dd class="col-sm-7">${fcEscapeHtml(cookie.retentionPeriod || 'Session')}</dd>
                                <dt class="col-sm-5">${flexyconsentData['storageType']} :</dt>
                                <dd class="col-sm-7">${fcStorageTypeLabel(cookie.storageType)}</dd>
                            </dl>
                        </div>
                        <div class="col-md-6">
                            <h6 class="text-primary">${flexyconsentData['properties']}</h6>
                            <dl class="row">
                                <dt class="col-sm-3">${flexyconsentData['custom']} :</dt>
                                <dd class="col-sm-9">${cookie.custom ? '✓ Yes' : '✗ No'}</dd>
                                <dt class="col-sm-3">ID:</dt>
                                <dd class="col-sm-9"><small class="font-monospace">${cookie.id || 'N/A'}</small></dd>
                            </dl>
                        </div>
                    </div>

                    <div class="row mt-3">
                        <div class="col-12">
                            <h6 class="text-primary">${flexyconsentData['description']} <span class="badge bg-success">${getLanguageNameByShortCode(selectedLanguageCode)}</span></h6>
                            <p class="bg-light p-3 rounded">${displayDescription}</p>
                            ${typeof cookie.description === 'object' ?
                    `<small class="text-muted mb-3 d-block">${flexyconsentData['availableLanguages']} : ${Object.keys(cookie.description).map(code => getLanguageNameByShortCode(code)).join(', ')}</small>` : ''}
                        </div>
                    </div>

                    <div class="row">
                        <div class="col-md-6">
                            <h6 class="text-primary">${flexyconsentData['vendorInformation']}</h6>
                            <dl class="row">
                                <dt class="col-sm-5">${flexyconsentData['vendor']} :</dt>
                                <dd class="col-sm-7">${fcEscapeHtml(cookie.vendor || 'N/A')}</dd>
                                <dt class="col-sm-5">${flexyconsentData['privacyUrl']}:</dt>
                                <dd class="col-sm-7">
                                    ${cookie.privacyUrl ?
                    `<a href="${fcEscapeHtml(cookie.privacyUrl)}" target="_blank" class="btn btn-sm btn-outline-primary">
                                            <i class="fas fa-external-link-alt me-1"></i>${flexyconsentData['viewPolicy']}
                                        </a>` : 'N/A'}
                                </dd>
                            </dl>
                        </div>
                    </div>

                    ${fcCookieScriptList(cookie.scripts).length ? `
                        <div class="row mt-3">
                            <div class="col-12">
                                <h6 class="text-primary">${flexyconsentData['associatedScript']}</h6>
                                <pre class="bg-dark text-light p-3 rounded"><code>${fcEscapeHtml(fcCookieScriptList(cookie.scripts).join('\n'))}</code></pre>
                            </div>
                        </div>
                    ` : ''}
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">${flexyconsentData['close']}</button>
                    <button id="btnEditCookie" type="button" class="btn btn-primary" data-bs-dismiss="modal">
                        <i class="fas fa-edit me-2"></i>${flexyconsentData['editCookie']}
                    </button>
                </div>
            </div>
        </div>
    `;

            document.body.appendChild(modal);
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();

            modal.addEventListener('hidden.bs.modal', () => {
                document.body.removeChild(modal);
            });

            // Wire the Edit button with a closure instead of an inline onclick that
            // JSON-serialized the whole cookie into an HTML attribute and read the
            // wrong arguments[]. data/domainId come from the globals set on load.
            const editBtn = modal.querySelector('#btnEditCookie');
            if (editBtn) {
                editBtn.addEventListener('click', () => {
                    showEditCookieModal(cookie, window.currentData, window.currentDomainId);
                });
            }
        }

        window.showEditCookieModal = function (cookie, data, domainId) {
            console.log('showEditCookieModal called with domainId:', domainId);

            const modal = createEnhancedCookieModal('Edit Cookie', fcCanonicalCookieRow(cookie), (cookieData, modalDomainId) => {
                console.log('Edit cookie callback called with domainId:', modalDomainId || domainId);
                updateCookie(cookieData, data, modalDomainId || domainId, cookie);
            }, domainId);

            document.body.appendChild(modal);
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();

            modal.addEventListener('hidden.bs.modal', () => {
                document.body.removeChild(modal);
            });
        }



        window.handleScanUrlKeypress = function (event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                const scanBtn = document.getElementById('modalScanBtn');
                if (scanBtn && !scanBtn.disabled) {
                    executeScan();
                }
            }
        }

        function showScanUrlModal(domainId) {
            // Get default URL from selected domain
            const domainDropdown = document.getElementById('select_domain');
            let defaultUrl = 'https://example.com';
            if (domainDropdown && domainDropdown.selectedOptions.length > 0) {
                const selectedDomain = domainDropdown.options[domainDropdown.selectedIndex].text;
                defaultUrl = 'https://' + selectedDomain + '/';
            }

            // Store domainId globally for the inline handlers
            window.currentScanDomainId = domainId;

            const modal = document.createElement('div');
            modal.classList.add('modal', 'fade');
            modal.tabIndex = -1;
            modal.id = 'scanUrlModal';

            modal.innerHTML = `
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-cog me-2"></i>${flexyconsentData['configureScan']}
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body">
                            <div class="mb-3">
                                <p class="text-muted">
                                    ${flexyconsentData['scanModalDescription']}
                                </p>
                            </div>
                            <div class="mb-3">
                                <label for="modalScanUrl" class="form-label">
                                    <i class="fas fa-link me-1"></i>${flexyconsentData['downloadPageUrl']} <span class="text-danger">*</span>
                                </label>
                                <input type="url" class="form-control" id="modalScanUrl"
                                    value="${defaultUrl}"
                                    placeholder="https://example.com"
                                    onkeypress="handleScanUrlKeypress(event)"
                                    oninput="validateScanUrl()"
                                    required>
                                <div class="form-text">
                                    ${flexyconsentData['scanUrlHelper']}
                                </div>
                                <div class="invalid-feedback">
                                    Please enter a valid URL
                                </div>
                            </div>

                            <div class="alert alert-info" role="alert">
                                <i class="fas fa-info-circle me-2"></i>
                                <strong>${flexyconsentData['scanTip']}</strong> ${flexyconsentData['scanTipText']}
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">
                                <i class="fas fa-times me-2"></i>${flexyconsentData['cancel']}
                            </button>
                            <button type="button" class="btn btn-success" id="modalScanBtn" onclick="executeScan()">
                                <i class="fas fa-play me-2"></i>${flexyconsentData['startScan']}
                            </button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);
            const bsModal = new bootstrap.Modal(modal);

            // Store modal reference globally for cleanup
            window.currentScanModal = bsModal;
            window.currentScanModalElement = modal;

            bsModal.show();

            // Auto-focus and select after modal is shown
            modal.addEventListener('shown.bs.modal', () => {
                const urlInput = document.getElementById('modalScanUrl');
                if (urlInput) {
                    setTimeout(() => {
                        urlInput.focus();
                        urlInput.select();
                        validateScanUrl(); // Initial validation
                    }, 100);
                }
            });

            modal.addEventListener('hidden.bs.modal', () => {
                document.body.removeChild(modal);
                // Clean up global variables
                delete window.currentScanDomainId;
                delete window.currentScanModal;
                delete window.currentScanModalElement;
            });
        }

        window.executeScan = async function () {
            const urlInput = document.getElementById('modalScanUrl');
            const scanBtn = document.getElementById('modalScanBtn');

            if (!urlInput) {
                console.error('URL input not found');
                flexyconsentResponseTop('alert-danger', 'Error: Form not found. Please try again.');
                return;
            }

            if (!scanBtn) {
                console.error('Scan button not found');
                return;
            }

            const url = urlInput.value.trim();
            const domainId = window.currentScanDomainId;

            if (!url) {
                urlInput.classList.add('is-invalid');
                urlInput.focus();
                return;
            }

            // Validate URL format
            try {
                new URL(url);
            } catch (e) {
                urlInput.classList.add('is-invalid');
                urlInput.focus();
                flexyconsentResponseTop('alert-danger', 'Please enter a valid URL');
                return;
            }

            if (!domainId) {
                console.error('Domain ID not found');
                flexyconsentResponseTop('alert-danger', 'Error: Domain not selected');
                return;
            }

            // Reset the button when the request completes, not synchronously after
            // firing it -- otherwise the spinner never shows and the button re-enables
            // before the response, allowing duplicate scans.
            const resetScanBtn = () => {
                if (scanBtn) {
                    scanBtn.disabled = false;
                    scanBtn.innerHTML = '<i class="fas fa-play me-2"></i>' + (flexyconsentData['startScan']);
                }
            };

            try {
                // Show loading state
                scanBtn.disabled = true;
                scanBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Starting Scan...';

                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies-scanner',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId),
                        url: url
                    }),
                    contentType: "application/json; charset=utf-8",
                    success: function (response) {
                        // page-cookies-scanner refuses a missing / unknown domain with statusCode 0 and an errorCode:
                        // no scan was queued, so that is a failure too (it read as started).
                        if (response.statusCode === 0 && !response.errorCode) {
                            // Close modal
                            if (window.currentScanModal) {
                                window.currentScanModal.hide();
                            }

                            // the Cookie Scanner page shows its history: the new scan appears there
                            if (document.getElementById('scan_history_card'))
                                setTimeout(refreshScanStatus, 500);
                            flexyconsentResponseTop('alert-success', 'Scan started successfully!');
                        } else {
                            flexyconsentResponseTop('alert-danger', 'Failed to start scan: ' + (response.statusMessage || (response.errorCode ? 'errorCode ' + response.errorCode : 'Unknown error')));
                        }
                        resetScanBtn();
                    },
                    error: function (error) {
                        console.error('Error starting scan:', error);
                        flexyconsentResponseTop('alert-danger', 'Error starting scan: ' + error.statusText);
                        resetScanBtn();
                    }
                });
            } catch (error) {
                console.error('Error starting scan:', error);
                flexyconsentResponseTop('alert-danger', 'Error starting scan: ' + error.message);
                resetScanBtn();
            }
        }

        window.validateScanUrl = function () {
            const urlInput = document.getElementById('modalScanUrl');
            const scanBtn = document.getElementById('modalScanBtn');

            if (urlInput && scanBtn) {
                const isValid = urlInput.value.trim() !== '' && urlInput.checkValidity();
                scanBtn.disabled = !isValid;

                if (isValid) {
                    urlInput.classList.remove('is-invalid');
                    urlInput.classList.add('is-valid');
                } else {
                    urlInput.classList.remove('is-valid');
                    if (urlInput.value.trim() !== '') {
                        urlInput.classList.add('is-invalid');
                    }
                }
            }
        }

        async function viewScanStatus(domainId) {
            const viewStatusBtn = document.getElementById('viewStatusBtn');

            // Reset on completion, not synchronously after firing the request, so the
            // "Loading..." state actually shows and the button stays disabled until done.
            const resetViewStatusBtn = () => {
                viewStatusBtn.disabled = false;
                viewStatusBtn.innerHTML = '<i class="fas fa-list me-2"></i>' + (flexyconsentData['viewStatus'] || 'View Status');
            };

            try {
                // Show loading state
                viewStatusBtn.disabled = true;
                viewStatusBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Loading...';

                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies-scanner',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId)
                    }),
                    contentType: "application/json; charset=utf-8",
                    success: function (response) {
                        if (response.statusCode === 0) {
                            const results = response.results || [];
                            showScanStatusModal(results);
                        } else {
                            flexyconsentResponseTop('alert-danger', 'Failed to get scan status: ' + (response.statusMessage || 'Unknown error'));
                        }
                        resetViewStatusBtn();
                    },
                    error: function (error) {
                        console.error('Error getting scan status:', error);
                        flexyconsentResponseTop('alert-danger', 'Error getting scan status: ' + error.statusText);
                        resetViewStatusBtn();
                    }
                });
            } catch (error) {
                console.error('Error getting scan status:', error);
                flexyconsentResponseTop('alert-danger', 'Error getting scan status: ' + error.message);
                resetViewStatusBtn();
            }
        }

        function getStatusBadge(status) {
            switch (status) {
                case 1:
                    return `
                        <span class="badge bg-warning d-flex align-items-center gap-1">
                            <i class="fas fa-hourglass-half"></i>
                            Waiting
                        </span>
                    `;
                case 2:
                    return `
                        <span class="badge bg-info d-flex align-items-center gap-1">
                            <div class="spinner-border spinner-border-sm" role="status">
                                <span class="visually-hidden">Loading...</span>
                            </div>
                            Processing
                        </span>
                    `;
                case 3:
                    return `
                        <span class="badge bg-success d-flex align-items-center gap-1">
                            <i class="fas fa-check-circle"></i>
                            Finished
                        </span>
                    `;
                default:
                    return `<span class="badge bg-secondary">Unknown</span>`;
            }
        }

        function getPreviewImageHtml(previewImageUri, url) {
            if (previewImageUri) {
                return `
                    <div class="position-relative" style="width: 80px; height: 60px; cursor: pointer;"
                        onclick="showPreviewImageModal('${previewImageUri}', '${url}')">
                        <img src="${previewImageUri}"
                            alt="Page Preview"
                            class="w-100 h-100 rounded border"
                            style="object-fit: cover;"
                            onerror="this.parentElement.innerHTML='<div class=\\'d-flex align-items-center justify-content-center w-100 h-100 bg-light rounded border\\' style=\\'color: #6c757d; font-size: 24px;\\'>🖼️</div>';">
                        <div class="position-absolute top-0 end-0 m-1 rounded-circle d-flex align-items-center justify-content-center"
                            style="background: rgba(0,0,0,0.7); width: 16px; height: 16px;">
                            <span style="color: white; font-size: 10px;">🔍</span>
                        </div>
                    </div>
                `;
            } else {
                return `
                    <div class="d-flex align-items-center justify-content-center bg-light rounded border"
                        style="width: 80px; height: 60px; color: #6c757d; font-size: 24px;">
                        🖼️
                    </div>
                `;
            }
        }

        window.toggleCookieList = function (index) {
            const isExpanded = expandedCookiesList[index] || false;
            expandedCookiesList[index] = !isExpanded;

            // Update the UI
            const cookieToggle = document.getElementById(`cookieToggle_${index}`);
            const cookieList = document.getElementById(`cookieList_${index}`);

            if (cookieToggle && cookieList) {
                cookieToggle.innerHTML = `
                    <span class="badge bg-success me-2" style="cursor: pointer;">
                        ${flexyconsentData['cookiesFound']} ${!isExpanded ? '▼' : '▶'}
                    </span>
                `;
                cookieList.style.display = !isExpanded ? 'block' : 'none';
            }
        }

        function renderCookieInfo(result, index) {
            let cookieInfoHtml = '';

            // Only show cookie info if scan is completed (status 3)
            if (result.status === 3 && (result.cookiesFound || result.numCookies !== undefined)) {
                cookieInfoHtml = `
                    <div class="mb-2">
                        <div class="d-flex gap-2 align-items-center flex-wrap">
                `;

                // Show expandable cookie names if available
                if (result.cookiesFound) {
                    const isExpanded = expandedCookiesList[index] || false;
                    cookieInfoHtml += `
                        <div>
                            <div id="cookieToggle_${index}" onclick="toggleCookieList('${index}')" style="cursor: pointer;">
                                <span class="badge bg-success" style="cursor: pointer;">
                                    ${flexyconsentData['cookiesFound']} ${isExpanded ? '▼' : '▶'}
                                </span>
                            </div>
                            <div id="cookieList_${index}" class="mt-2" style="display: ${isExpanded ? 'block' : 'none'};">
                                <div class="p-2 bg-light rounded border">
                                    <small class="text-muted fw-bold">${flexyconsentData['cookieNames']}:</small>
                                    <div class="mt-1 d-flex flex-wrap gap-1">
                                        ${renderCookieNames(result.cookiesFound)}
                                    </div>
                                </div>
                            </div>
                        </div>
                    `;
                }

                // Show cookie count if available
                if (result.numCookies !== undefined) {
                    cookieInfoHtml += `
                        <span class="badge bg-info">
                            ${result.numCookies} ${flexyconsentData['cookie']}${result.numCookies !== 1 ? 's' : ''}
                        </span>
                    `;
                }

                cookieInfoHtml += `
                        </div>
                    </div>
                `;
            }

            return cookieInfoHtml;
        }

        function renderCookieNames(cookiesFound) {
            let cookieNamesHtml = '';

            if (Array.isArray(cookiesFound)) {
                // Handle array format
                cookiesFound.forEach((cookieName, cookieIndex) => {
                    cookieNamesHtml += `
                        <span class="badge bg-info bg-opacity-75 text-dark">
                            ${fcEscapeHtml(cookieName)}
                        </span>
                    `;
                });
            } else if (typeof cookiesFound === 'string') {
                // Handle string format (comma-separated)
                const cookieNames = cookiesFound.split(',');
                cookieNames.forEach((cookieName, cookieIndex) => {
                    const trimmedName = cookieName.trim();
                    if (trimmedName) {
                        cookieNamesHtml += `
                            <span class="badge bg-info bg-opacity-75 text-dark">
                                ${fcEscapeHtml(trimmedName)}
                            </span>
                        `;
                    }
                });
            } else {
                cookieNamesHtml = '<small class="text-muted">No cookie names available</small>';
            }

            return cookieNamesHtml;
        }

        window.showPreviewImageModal = function (imageUri, url) {
            const modal = document.createElement('div');
            modal.classList.add('modal', 'fade');
            modal.tabIndex = -1;

            modal.innerHTML = `
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-image me-2"></i>
                                ${flexyconsentData['pagePreview']}
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body text-center">
                            ${url ? `
                                <div class="alert alert-info">
                                    <strong>${flexyconsentData['scannedUrl']}:</strong>
                                    <a href="${url}" target="_blank" class="ms-2">${url}</a>
                                </div>
                            ` : ''}
                            <img src="${imageUri}"
                                alt="Page Preview"
                                class="img-fluid rounded shadow"
                                style="height:60vh;width:100vw;object-fit:contain;"
                                onerror="this.parentElement.innerHTML='<div class=\\'alert alert-warning\\'>Preview image could not be loaded</div>';">
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-primary" onclick="window.open('${imageUri}', '_blank')">
                                <i class="fas fa-external-link-alt me-2"></i>
                                ${flexyconsentData['openInNewTab']}
                            </button>
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">
                                ${flexyconsentData['close']}
                            </button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();

            modal.addEventListener('hidden.bs.modal', () => {
                document.body.removeChild(modal);
            });
        }

        window.refreshScanStatus = async function () {
            const statusContent = document.getElementById('scanStatusContent');
            const refreshBtn = document.getElementById('refreshStatusBtn');

            if (statusContent && refreshBtn) {
                // Show loading state
                statusContent.innerHTML = `
                    <div class="text-center py-5">
                        <div class="spinner-border text-primary" role="status">
                            <span class="visually-hidden">Loading...</span>
                        </div>
                        <p class="mt-3 text-muted">${flexyconsentData['loadingStatus']}</p>
                    </div>
                `;

                refreshBtn.disabled = true;

                const showRefreshError = (message) => {
                    console.error('Error refreshing scan status:', message);
                    statusContent.innerHTML = `
                        <div class="text-center py-5">
                            <div class="alert alert-danger">
                                <i class="fas fa-exclamation-triangle me-2"></i>
                                Error refreshing scan status: ${message}
                            </div>
                            <button class="btn btn-outline-primary mt-2" onclick="refreshScanStatus()">
                                <i class="fas fa-retry me-2"></i>Try Again
                            </button>
                        </div>
                    `;
                    refreshBtn.disabled = false;
                };

                try {
                    const domainDropdown = document.getElementById('select_domain');
                    const domainId = domainDropdown ? domainDropdown.value : null;

                    if (!domainId) {
                        throw new Error('No domain selected');
                    }

                    $.ajax({
                        url: flexyconsentData.endpoint + 'cmp/page-cookies-scanner',
                        type: 'POST',
                        data: JSON.stringify({
                            email: flexyconsentData.email,
                            apiKey: flexyconsentData.apiKey,
                            domainId: parseInt(domainId)
                        }),
                        contentType: "application/json; charset=utf-8",
                        success: function (response) {
                            if (response.statusCode === 0) {
                                const results = response.results || [];
                                statusContent.innerHTML = renderScanStatusResults(results);
                                refreshBtn.disabled = false;
                            } else {
                                // Render inside the callback: a throw here runs on
                                // jQuery's async stack and never reaches the catch below.
                                showRefreshError(response.statusMessage || 'Unknown error');
                            }
                        },
                        error: function (error) {
                            const errorText = error.message || 'Unknown error';
                            console.error('HTTP Error Response:', errorText);
                            showRefreshError('Failed to refresh scan status: ' + errorText);
                        }
                    });
                } catch (error) {
                    showRefreshError(error.message);
                    return;
                } finally {
                    refreshBtn.disabled = false;
                }
            }
        }

        let expandedCookiesList = {};

        async function showScanStatusModal() {
            // Create and show modal
            const modal = createScanStatusModal();
            document.body.appendChild(modal);
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();

            // Clean up when modal is hidden
            modal.addEventListener('hidden.bs.modal', () => {
                document.body.removeChild(modal);
                expandedCookiesList = {}; // Reset expanded state when modal closes
            });

            const showModalError = (message) => {
                console.error('Error loading scan status:', message);
                const statusContent = document.getElementById('scanStatusContent');
                const refreshBtn = document.getElementById('refreshStatusBtn');
                if (statusContent && refreshBtn) {
                    statusContent.innerHTML = `
                <div class="text-center py-5">
                    <div class="alert alert-danger">
                        <i class="fas fa-exclamation-triangle me-2"></i>
                        Error loading scan status: ${message}
                    </div>
                    <button class="btn btn-outline-primary mt-2" onclick="refreshScanStatus()">
                        <i class="fas fa-retry me-2"></i>Try Again
                    </button>
                </div>
            `;
                    refreshBtn.disabled = false;
                }
            };

            try {
                // Fetch scan status results
                const domainDropdown = document.getElementById('select_domain');
                const domainId = domainDropdown ? domainDropdown.value : null;

                if (!domainId) {
                    throw new Error('No domain selected');
                }

                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies-scanner',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId)
                    }),
                    contentType: "application/json; charset=utf-8",
                    success: function (response) {
                        if (response.statusCode === 0) {
                            const results = response.results || [];
                            const statusContent = document.getElementById('scanStatusContent');
                            const refreshBtn = document.getElementById('refreshStatusBtn');

                            if (statusContent && refreshBtn) {
                                statusContent.innerHTML = renderScanStatusResults(results);
                                refreshBtn.disabled = false;
                            }
                        } else {
                            // Render inside the callback: a throw here runs on
                            // jQuery's async stack and never reaches the catch below.
                            showModalError(response.statusMessage || 'Unknown error');
                        }
                    },
                    error: function (error) {
                        const errorText = error.message || 'Unknown error';
                        console.error('HTTP Error Response:', errorText);
                        showModalError('Failed to load scan status: ' + errorText);
                    }
                });
            } catch (error) {
                showModalError(error.message);
            }
        }

        function createScanStatusModal() {
            const modal = document.createElement('div');
            modal.classList.add('modal', 'fade');
            modal.tabIndex = -1;

            modal.innerHTML = `
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-list-ul me-2"></i>
                                ${flexyconsentData['scanStatus']}
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div id="scanStatusContent">
                                <div class="text-center py-5">
                                    <div class="spinner-border text-primary" role="status">
                                        <span class="visually-hidden">Loading...</span>
                                    </div>
                                    <p class="mt-3 text-muted">${flexyconsentData['loadingStatus']}</p>
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" onclick="refreshScanStatus()" id="refreshStatusBtn">
                                <i class="fas fa-refresh me-2"></i>${flexyconsentData['refresh']}
                            </button>
                            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">
                                ${flexyconsentData['close']}
                            </button>
                        </div>
                    </div>
                </div>
            `;

            return modal;
        }

        function renderScanStatusResults(results) {
            if (!results || results.length === 0) {
                return `
                    <div class="text-center py-5">
                        <div class="mb-3">
                            <i class="fas fa-search fa-3x text-muted"></i>
                        </div>
                        <h5 class="mb-3">${flexyconsentData['noScansFound']}</h5>
                        <p class="text-muted">${flexyconsentData['startFirstScan']}</p>
                    </div>
                `;
            }

            let resultsHtml = `
                <div class="mb-3">
                    <div class="d-flex justify-content-between align-items-center">
                        <h6 class="mb-0">${flexyconsentData['scanHistory']}</h6>
                        <span class="badge bg-info">${results.length} scan${results.length !== 1 ? 's' : ''}</span>
                    </div>
                </div>
                <div class="border rounded overflow-hidden" style="background-color: #f6f6f7;">
            `;

            results.forEach((result, index) => {
                const statusBadge = getStatusBadge(result.status);
                const previewImageHtml = getPreviewImageHtml(result.previewImageUri, result.url);
                const cookieInfoHtml = renderCookieInfo(result, index);

                // Better URL handling
                const urlDisplay = getUrlDisplay(result.url);

                resultsHtml += `
                    <div class="p-3 bg-white ${index < results.length - 1 ? 'border-bottom' : ''}" style="border-color: #e1e5e9;">
                        <div class="d-flex gap-3 align-items-start">
                            <!-- Preview Image -->
                            <div class="flex-shrink-0">
                                ${previewImageHtml}
                            </div>

                            <!-- Scan Details -->
                            <div class="flex-fill min-width-0">
                                <div class="d-flex justify-content-between align-items-start mb-2">
                                    <div class="flex-fill min-width-0 me-3">
                                        ${urlDisplay.titleHtml}
                                        ${urlDisplay.linkHtml}
                                    </div>
                                    <div class="flex-shrink-0">
                                        ${statusBadge}
                                    </div>
                                </div>

                                <!-- Cookie Information -->
                                ${cookieInfoHtml}

                                <!-- Timestamps -->
                                <div class="d-flex gap-3 small text-muted">
                                    <span>
                                        <i class="fas fa-clock me-1"></i>
                                        Created: ${result.createdDate || 'N/A'}
                                    </span>
                                    ${result.completedDate ? `
                                        <span>
                                            <i class="fas fa-check-circle me-1"></i>
                                            Completed: ${result.completedDate}
                                        </span>
                                    ` : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            });

            resultsHtml += '</div>';
            return resultsHtml;
        }

        function getUrlDisplay(url) {
            if (!url || url.trim() === '') {
                return {
                    titleHtml: '<div class="fw-bold">Auto Scan</div>',
                    linkHtml: ''
                };
            }

            // Clean and validate the URL
            const cleanUrl = url.trim();
            let isValidUrl = false;
            let displayUrl = cleanUrl;

            try {
                // Validate URL
                new URL(cleanUrl);
                isValidUrl = true;
            } catch (e) {
                console.warn('Invalid URL detected:', cleanUrl);
                isValidUrl = false;
            }

            // Create truncated version for display
            const maxLength = 60;
            let truncatedUrl = displayUrl;
            if (displayUrl.length > maxLength) {
                truncatedUrl = displayUrl.substring(0, maxLength) + '...';
            }

            // Generate unique ID for tooltip
            const tooltipId = `url-tooltip-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

            const titleHtml = `
                <div class="fw-bold position-relative">
                    <span
                        id="${tooltipId}"
                        class="text-truncate d-inline-block"
                        style="max-width: 100%; cursor: help;"
                        title="${displayUrl}"
                        data-bs-toggle="tooltip"
                        data-bs-placement="top"
                    >
                        ${truncatedUrl}
                    </span>
                </div>
            `;

            const linkHtml = isValidUrl ? `
                <div class="mt-1">
                    <a href="${cleanUrl}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-decoration-none small text-muted"
                    onclick="handleUrlClick(event, '${cleanUrl.replace(/'/g, "\\'")}')"
                    >
                        <i class="fas fa-external-link-alt me-1"></i>View page
                    </a>
                    <button
                        class="btn btn-link btn-sm p-0 ms-2 text-muted"
                        style="font-size: 0.75rem; text-decoration: none;"
                        onclick="copyUrlToClipboard('${cleanUrl.replace(/'/g, "\\'")}')"
                        title="Copy URL to clipboard"
                    >
                        <i class="fas fa-copy"></i>
                    </button>
                </div>
            ` : `
                <div class="mt-1">
                    <span class="small text-warning">
                        <i class="fas fa-exclamation-triangle me-1"></i>Invalid URL format
                    </span>
                </div>
            `;

            // Initialize tooltip after a short delay to ensure element exists
            setTimeout(() => {
                const tooltipElement = document.getElementById(tooltipId);
                if (tooltipElement && window.bootstrap) {
                    new bootstrap.Tooltip(tooltipElement);
                }
            }, 100);

            return { titleHtml, linkHtml };
        }

        window.handleUrlClick = function (event, url) {
            try {
                // Validate URL before opening
                new URL(url);
                // Let the default behavior proceed (opening in new tab)
                return true;
            } catch (e) {
                event.preventDefault();
                console.error('Invalid URL:', url);
                flexyconsentResponseTop('alert-danger', 'Invalid URL format. Cannot open page.');
                return false;
            }
        }

        window.copyUrlToClipboard = async function (url) {
            try {
                await navigator.clipboard.writeText(url);
                flexyconsentResponseTop('alert-success', 'URL copied to clipboard!');
            } catch (err) {
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = url;
                textArea.style.position = 'fixed';
                textArea.style.opacity = '0';
                document.body.appendChild(textArea);
                textArea.select();

                try {
                    document.execCommand('copy');
                    flexyconsentResponseTop('alert-success', 'URL copied to clipboard!');
                } catch (e) {
                    flexyconsentResponseTop('alert-danger', 'Failed to copy URL. Please copy manually.');
                }

                document.body.removeChild(textArea);
            }
        }

        window.showAddCookieModal = function (data, domainId) {
            console.log('showAddCookieModal called with domainId:', domainId);

            const modal = createEnhancedCookieModal(flexyconsentData['addCookie'], {
                name: '',
                vendorProduct: '',
                category: '',
                retentionPeriod: 'Session',
                storageType: 1,
                custom: true,
                description: '',
                vendor: '',
                privacyUrl: '',
                scripts: []
            }, (cookieData, modalDomainId) => {
                console.log('Add cookie callback called with domainId:', modalDomainId || domainId);
                addCookie(cookieData, data, modalDomainId || domainId);
            }, domainId);

            document.body.appendChild(modal);
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();

            modal.addEventListener('hidden.bs.modal', () => {
                document.body.removeChild(modal);
            });
        }

        function createEnhancedCookieModal(title, cookieData, onSave, domainId) {
            const modal = document.createElement('div');
            modal.classList.add('modal', 'fade');
            modal.tabIndex = -1;

            // Store domainId on the modal element for debugging
            modal.setAttribute('data-domain-id', domainId);
            console.log('Creating modal with domainId:', domainId);

            // Get selected language shortCode for description
            const languageDropdown = document.getElementById('select_language');
            let selectedLanguageCode = 'en_uk'; // default fallback to English

            if (languageDropdown && languageDropdown.selectedOptions.length > 0) {
                const selectedOption = languageDropdown.selectedOptions[0];
                const selectedId = selectedOption.value;

                // Try to get shortCode from data attribute first, then lookup by ID
                selectedLanguageCode = fcDescriptionLanguage(selectedOption);
            }

            console.log('Modal created with language code:', selectedLanguageCode);

            // Get description for selected language
            let currentDescription = '';
            if (cookieData.description) {
                if (typeof cookieData.description === 'object') {
                    currentDescription = cookieData.description[selectedLanguageCode] || cookieData.description['en'] || '';
                } else {
                    // Handle legacy string descriptions
                    currentDescription = cookieData.description;
                }
            }

            modal.innerHTML = `
        <div class="modal-dialog modal-lg">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">${title}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body">
                    <div id="validationErrors" class="alert alert-danger d-none"></div>
                    <form id="cookieForm" novalidate>
                        <!-- Basic Information -->
                        <div class="row">
                            <div class="col-12">
                                <h6 class="text-primary mb-3"><i class="fas fa-info-circle me-2"></i>${flexyconsentData['basicInformation']}</h6>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-md-6">
                                <div class="mb-3">
                                    <label for="cookieName" class="form-label">
                                        ${flexyconsentData['name']} <span class="text-danger">*</span>
                                    </label>
                                    <input type="text" class="form-control" id="cookieName"
                                           value="${fcEscapeHtml(cookieData.name || '')}" required>
                                    <div class="invalid-feedback">${flexyconsentData['cookieNameRequired']}</div>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="mb-3">
                                    <label for="cookieVendorProduct" class="form-label">
                                        ${flexyconsentData['displayName']}
                                    </label>
                                    <input type="text" class="form-control" id="cookieVendorProduct"
                                           value="${fcEscapeHtml(cookieData.vendorProduct || '')}">
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-md-6">
                                <div class="mb-3">
                                    <label for="cookieCategory" class="form-label">
                                        ${flexyconsentData['type']} <span class="text-danger">*</span>
                                    </label>
                                    <select class="form-select" id="cookieCategory" required>
                                        <option value="">${flexyconsentData['selectType']}</option>
                                        <option value="Essential" ${String(cookieData.category || '').toLowerCase() === 'essential' ? 'selected' : ''}>${flexyconsentData['essential']}</option>
                                        <option value="Personalization" ${String(cookieData.category || '').toLowerCase() === 'personalization' ? 'selected' : ''}>${flexyconsentData['personalization']}</option>
                                        <option value="Analytics" ${String(cookieData.category || '').toLowerCase() === 'analytics' ? 'selected' : ''}>${flexyconsentData['analytics']}</option>
                                        <option value="Marketing" ${String(cookieData.category || '').toLowerCase() === 'marketing' ? 'selected' : ''}>${flexyconsentData['marketing']}</option>
                                        <option value="Security" ${String(cookieData.category || '').toLowerCase() === 'security' ? 'selected' : ''}>${flexyconsentData['security']}</option>
                                        <option value="Other" ${String(cookieData.category || '').toLowerCase() === 'other' ? 'selected' : ''}>${flexyconsentData['other'] || 'Other'}</option>
                                    </select>
                                    <div class="invalid-feedback">${flexyconsentData['typeRequired']}</div>
                                </div>
                            </div>

                            <div class="col-md-6">
                                <div class="mb-3">
                                    <label for="cookieRetention" class="form-label">${flexyconsentData['retentionPeriod']}
                                    </label>
                                    <input type="text" class="form-control" id="cookieRetention"
                                           value="${fcEscapeHtml(cookieData.retentionPeriod || 'Session')}"
                                           placeholder="e.g., Session, 30 days, 1 year, etc.">
                                    <div class="form-text">${flexyconsentData['retentionPeriodNote']}</div>
                                </div>
                            </div>

                            <div class="col-md-6">
                                <div class="mb-3">
                                    <label for="cookieStorageType" class="form-label">${flexyconsentData['storageType']}</label>
                                    <select class="form-select" id="cookieStorageType">
                                        ${FC_STORAGE_TYPES.map(function (t) {
                                            return '<option value="' + t.id + '"' +
                                                (Number(cookieData.storageType || 1) === t.id ? ' selected' : '') +
                                                '>' + flexyconsentData[t.labelKey] + '</option>';
                                        }).join('')}
                                    </select>
                                    <div class="form-text">${flexyconsentData['storageTypeNote']}</div>
                                </div>
                            </div>
                        </div>

                        <!-- Description and Purpose -->
                        <div class="row">
                            <div class="col-12">
                                <h6 class="text-primary mb-3 mt-4"><i class="fas fa-file-text me-2"></i>${flexyconsentData['descriptionPurpose']}</h6>
                            </div>
                        </div>

                        <div class="mb-3">
                            <label for="cookieDescription" class="form-label">
                                ${flexyconsentData['description']} <span class="badge bg-success">${getLanguageNameByShortCode(selectedLanguageCode)}</span>
                            </label>
                            <textarea class="form-control" id="cookieDescription" rows="3"
                                      placeholder="Describe the purpose of this cookie, what data it stores, and why it is necessary...">${fcEscapeHtml(currentDescription)}</textarea>
                            <small class="form-text text-muted">${flexyconsentData['descriptionLanguageNote']} (${getLanguageNameByShortCode(selectedLanguageCode)})</small>


                        <div class="row">
                            <div class="col-md-6">
                                <div class="mb-3">
                                    <label for="cookieVendor" class="form-label">
                                        ${flexyconsentData['vendor']}
                                    </label>
                                    <input type="text" class="form-control" id="cookieVendor"
                                           value="${fcEscapeHtml(cookieData.vendor || '')}" placeholder="Google, Facebook, etc.">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="mb-3">
                                    <label for="cookiePrivacyUrl" class="form-label">
                                        ${flexyconsentData['privacyUrl']}
                                    </label>
                                    <input type="url" class="form-control" id="cookiePrivacyUrl"
                                           value="${fcEscapeHtml(cookieData.privacyUrl || '')}" placeholder="https://example.com/privacy">
                                    <div class="invalid-feedback">Valid privacy URL is required</div>
                                </div>
                            </div>
                        </div>

                        <!-- Technical Details -->
                        <div class="row">
                            <div class="col-12">
                                <h6 class="text-primary mb-3 mt-4"><i class="fas fa-cogs me-2"></i>${flexyconsentData['technicalDetails']}</h6>
                            </div>
                        </div>

                        <div class="mb-3">
                            <label for="cookieScripts" class="form-label">${flexyconsentData['scriptUrl']}</label>
                            <textarea class="form-control font-monospace" id="cookieScripts" rows="3"
                                      placeholder="${flexyconsentData['cookieScriptPlaceholder']}">${fcEscapeHtml(fcCookieScriptList(cookieData.scripts).join('\n'))}</textarea>
                            <small class="form-text text-muted">${flexyconsentData['cookieScriptNote']}</small>
                        </div>

                        <div class="alert alert-warning py-2 mb-3" role="alert">
                            <strong>${flexyconsentData['importantTitle']}</strong>
                            <p class="mb-2 mt-1">
                                ${flexyconsentData['importantNote']}
                            </p>
                            <p class="mb-1">
                                ${flexyconsentData['importantExample']}
                            </p>
                            <code class="d-block bg-light p-2 mb-2 rounded">
                                &lt;script async src="https://www.google-analytics.com/analytics.js"&gt;&lt;/script&gt;
                            </code>
                            <p class="mb-0">
                                ${flexyconsentData['importantConclusion']} <strong>https://www.google-analytics.com/analytics.js</strong>
                            </p>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">
                        ${flexyconsentData['cancel']}
                    </button>
                    <button type="button" class="btn btn-primary" id="saveCookieBtn">
                        <i class="fas fa-save me-2"></i>${flexyconsentData['save']}
                    </button>
                </div>
            </div>
        </div>
    `;

            // Add save functionality with enhanced validation
            const saveBtn = modal.querySelector('#saveCookieBtn');
            const form = modal.querySelector('#cookieForm');
            const errorContainer = modal.querySelector('#validationErrors');

            saveBtn.addEventListener('click', () => {
                // Clear previous validation states
                form.classList.remove('was-validated');
                errorContainer.classList.add('d-none');

                // Get form data - Updated with multilingual description support using shortCode
                const nameValue = modal.querySelector('#cookieName').value.trim();
                const vendorProductValue = modal.querySelector('#cookieVendorProduct').value.trim();
                const descriptionValue = modal.querySelector('#cookieDescription').value.trim();
                // One URL pattern per line, stored as a list (the scanner's form).
                const scriptsValue = fcCookieScriptList(modal.querySelector('#cookieScripts').value);
                let typeValue = modal.querySelector('#cookieCategory').value;

                // If no script is provided and type is essential, change to other
                if (!scriptsValue.length && typeValue === 'essential') {
                    typeValue = 'other';
                    console.log('Script is blank and type was essential - changed to other');
                }

                // Get selected language shortCode from dropdown based on the actual language structure
                const languageDropdown = document.getElementById('select_language');
                let selectedLanguageCode = 'en_uk'; // default fallback to English

                if (languageDropdown && languageDropdown.selectedOptions.length > 0) {
                    const selectedOption = languageDropdown.selectedOptions[0];
                    const selectedId = selectedOption.value;

                    // Try to find the language shortCode by matching the ID
                    selectedLanguageCode = fcDescriptionLanguage(selectedOption);
                }

                console.log('Selected language code for description:', selectedLanguageCode);

                // Handle multilingual description
                let descriptionObject = {};
                if (cookieData.description && typeof cookieData.description === 'object') {
                    // Keep existing translations
                    descriptionObject = { ...cookieData.description };
                }
                // Update the description for the selected language
                descriptionObject[selectedLanguageCode] = descriptionValue;

                const formData = {
                    name: nameValue,
                    // The product name; empty = no product (the list then shows the cookie name).
                    vendorProduct: vendorProductValue,
                    category: typeValue, // Use the potentially modified category
                    retentionPeriod: modal.querySelector('#cookieRetention').value.trim() || 'Session',
                    // Persisted as a number; 1 (HTTP cookie) when unset.
                    storageType: Number(modal.querySelector('#cookieStorageType').value) || 1,
                    custom: true, // Always true for user-added/edited cookies
                    description: descriptionObject,
                    vendor: modal.querySelector('#cookieVendor').value.trim(),
                    privacyUrl: modal.querySelector('#cookiePrivacyUrl').value.trim(),
                    scripts: scriptsValue,
                    id: cookieData.id || generateCookieId()
                };

                // Validate form data
                const validationErrors = validateCookieData(formData);

                if (validationErrors.length > 0) {
                    errorContainer.innerHTML = flexyconsentData['fixErrorMessage'] +
                        validationErrors.map(error => `<li>${error}</li>`).join('') + '</ul>';
                    errorContainer.classList.remove('d-none');
                    form.classList.add('was-validated');
                    return;
                }

                // Check HTML5 validation
                if (form.checkValidity()) {
                    onSave(formData);
                    bootstrap.Modal.getInstance(modal).hide();
                } else {
                    form.classList.add('was-validated');
                }
            });

            return modal;
        }

        // The language a description is read and written in. The picker's options carry the language CODE as their value
        // (lang.shortCode, 'de', 'tr' …); this read it as a numeric id, found nothing and fell back to en_uk, so a description
        // typed for any language was saved as the English one (capability audit 2026-10-22). The id table stays for an
        // option that does carry an id.
        function fcDescriptionLanguage(option) {
            const v = option ? String(option.value || '') : '';
            return (option && (option.dataset.shortcode || option.getAttribute('data-shortcode')))
                || (v && !/^[0-9]+$/.test(v) ? v : getLanguageShortCodeById(v))
                || 'en_uk';
        }

        function getLanguageShortCodeById(languageId) {
            // Language mapping based on the provided data structure
            const languageMap = {
                '1': 'tr_TR',     // Türkçe (Turkish)
                '2': 'en_uk',     // English
                '3': 'fr_fr',     // Français (French)
                '4': 'es_es',     // Español (Spanish)
                '5': 'de',        // Deutsch (German)
                '6': 'zh',        // 中文 (Chinese)
                '7': 'ar',        // اللغة العربية (Arabic)
                '8': 'ro',        // Română (Romanian)
                '9': 'ru',        // Русский (Russian)
                '10': 'ja',       // 日本語 (Japanese)
                '11': 'ko',       // 한국어 (Korean)
                '12': 'it_it',    // Italiano (Italian)
                '13': 'bg',       // Български (Bulgarian)
                '14': 'bs',       // Bosanski (Bosnian)
                '15': 'ca',       // Català (Catalan)
                '16': 'cs',       // Česky (Czech)
                '17': 'cy',       // Cymraeg (Welsh)
                '18': 'da',       // Dansk (Danish)
                '19': 'el',       // Ελληνική (Greek)
                '20': 'et',       // Eesti (Estonian)
                '21': 'eu',       // Euskara (Basque)
                '22': 'fi',       // Suomalainen (Finnish)
                '23': 'gl',       // Galego (Galician)
                '24': 'he',       // עִברִית (Hebrew)
                '25': 'hr',       // Hrvatski (Croatian)
                '26': 'hu',       // Magyar (Hungarian)
                '27': 'id',       // Bahasa Indonesia (Indonesian)
                '28': 'lt',       // Lietuvių kalba (Lithuanian)
                '29': 'lv',       // latviski (Latvian)
                '30': 'mk',       // македонски (Macedonian)
                '31': 'ms',       // Melayu (Malay)
                '32': 'mt',       // Malti (Malteze)
                '33': 'nl',       // Nederlands (Dutch)
                '34': 'nb',       // Norsk (Norwegian)
                '35': 'pl',       // Polski (Polish)
                '36': 'pt-br',    // Português - Brasil (Portuguese)
                '37': 'pt-pt',    // Português - Portugal (Portuguese)
                '38': 'sk',       // Slovenská (Slovak)
                '39': 'sl',       // Slovenski (Slovenian)
                '40': 'sr',       // Српски (Serbian)
                '41': 'sv',       // Svenska (Swedish)
                '42': 'uk',       // Українська (Ukrainian)
                '43': 'fl'        // Filipino (Tagalog)
            };

            return languageMap[languageId] || null;
        }

        function getLanguageNameByShortCode(shortCode) {
            const languageNames = {
                'tr_TR': 'TR',
                'en_uk': 'EN',
                'fr_fr': 'FR',
                'es_es': 'ES',
                'de': 'DE',
                'zh': 'ZH',
                'ar': 'AR',
                'ro': 'RO',
                'ru': 'RU',
                'ja': 'JA',
                'ko': 'KO',
                'it_it': 'IT',
                'bg': 'BG',
                'bs': 'BS',
                'ca': 'CA',
                'cs': 'CS',
                'cy': 'CY',
                'da': 'DA',
                'el': 'EL',
                'et': 'ET',
                'eu': 'EU',
                'fi': 'FI',
                'gl': 'GL',
                'he': 'HE',
                'hr': 'HR',
                'hu': 'HU',
                'id': 'ID',
                'lt': 'LT',
                'lv': 'LV',
                'mk': 'MK',
                'ms': 'MS',
                'mt': 'MT',
                'nl': 'NL',
                'nb': 'NB',
                'pl': 'PL',
                'pt-br': 'PT-BR',
                'pt-pt': 'PT-PT',
                'sk': 'SK',
                'sl': 'SL',
                'sr': 'SR',
                'sv': 'SV',
                'uk': 'UK',
                'fl': 'FL'
            };

            return languageNames[shortCode] || shortCode.toUpperCase();
        }

        function generateCookieId() {
            return Date.now() + Math.floor(Math.random() * 1000);
        }

        function validateCookieData(cookieData) {
            const errors = [];

            // Debug: Log the data being validated
            console.log('Validating cookie data:', cookieData);

            // Check required fields with more detailed logging
            if (!cookieData.name || cookieData.name.trim() === '') {
                console.log('Name validation failed:', cookieData.name);
                errors.push(flexyconsentData['cookieNameRequired']);
            }

            if (!cookieData.category || String(cookieData.category).trim() === '') {
                console.log('Category validation failed:', cookieData.category);
                errors.push(flexyconsentData['typeRequired']);
            }

            // Validate URL format for privacyUrl if provided
            if (cookieData.privacyUrl && cookieData.privacyUrl.trim() !== '') {
                try {
                    new URL(cookieData.privacyUrl);
                } catch (e) {
                    console.log('Privacy URL format validation failed:', cookieData.privacyUrl);
                    errors.push('Privacy URL must be a valid URL');
                }
            }

            console.log('Validation errors:', errors);
            return errors;
        }

        /**
         * Import cookies from a JSON file exported by this manager (or the
         * web panel / Shopify app -- the shape is the same).
         *
         * @param {object[]} currentCookies Cookies already on this domain.
         * @param {number|string} domainId  Domain being edited.
         */
        function fcShowImportCookiesModal(currentCookies, domainId) {
            const modal = document.createElement('div');
            modal.classList.add('modal', 'fade');
            modal.innerHTML = `
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title"><i class="fas fa-upload me-2"></i>${flexyconsentData['importCookies']}</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <p>${flexyconsentData['importCookiesDescription']}</p>
                            <div class="mb-3">
                                <input type="file" class="form-control" id="fcImportFile" accept=".json,application/json">
                            </div>
                            <div class="form-check mb-3">
                                <input type="checkbox" class="form-check-input" id="fcImportReplace" checked>
                                <label class="form-check-label" for="fcImportReplace">${flexyconsentData['importReplaceExisting']}</label>
                            </div>
                            <div id="fcImportPreview" class="alert alert-info d-none"></div>
                            <div id="fcImportError" class="alert alert-danger d-none"></div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">${flexyconsentData['cancel']}</button>
                            <button type="button" class="btn btn-primary" id="fcImportConfirm" disabled>${flexyconsentData['importCookies']}</button>
                        </div>
                    </div>
                </div>`;

            document.body.appendChild(modal);
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();
            modal.addEventListener('hidden.bs.modal', () => document.body.removeChild(modal));

            const fileInput = modal.querySelector('#fcImportFile');
            const preview = modal.querySelector('#fcImportPreview');
            const errorBox = modal.querySelector('#fcImportError');
            const confirmBtn = modal.querySelector('#fcImportConfirm');

            let staged = [];

            fileInput.addEventListener('change', function () {
                staged = [];
                confirmBtn.disabled = true;
                preview.classList.add('d-none');
                errorBox.classList.add('d-none');

                const file = fileInput.files && fileInput.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = function () {
                    let parsed;
                    try {
                        parsed = JSON.parse(reader.result);
                    } catch (e) {
                        errorBox.textContent = flexyconsentData['importInvalidJson'];
                        errorBox.classList.remove('d-none');
                        return;
                    }

                    // Accept a bare array or the {resources:[...]} wrapper.
                    const entries = Array.isArray(parsed)
                        ? parsed
                        : (parsed && Array.isArray(parsed.resources) ? parsed.resources : null);

                    if (!entries) {
                        errorBox.textContent = flexyconsentData['importInvalidShape'];
                        errorBox.classList.remove('d-none');
                        return;
                    }

                    staged = entries.map(fcNormaliseImportedCookie).filter(Boolean);

                    if (!staged.length) {
                        errorBox.textContent = flexyconsentData['importNoValidCookies'];
                        errorBox.classList.remove('d-none');
                        return;
                    }

                    const skipped = entries.length - staged.length;
                    preview.textContent = flexyconsentData['importPreview']
                        .replace('[count]', staged.length)
                        .replace('[skipped]', skipped);
                    preview.classList.remove('d-none');
                    confirmBtn.disabled = false;
                };
                reader.readAsText(file);
            });

            confirmBtn.addEventListener('click', function () {
                if (!staged.length) return;

                confirmBtn.disabled = true;
                const replace = modal.querySelector('#fcImportReplace').checked;

                // Re-read the current list rather than trusting the rendered
                // one, so a concurrent edit is not silently discarded.
                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies',
                    type: 'POST',
                    data: JSON.stringify({ domainId: parseInt(domainId) }),
                    contentType: "application/json; charset=utf-8",
                    dataType: 'json',
                    success: async function (body) {
                        if (body.statusCode !== 0) {
                            errorBox.textContent = body.statusMessage || flexyconsentData['error'];
                            errorBox.classList.remove('d-none');
                            confirmBtn.disabled = false;
                            return;
                        }

                        const merged = fcMergeImportedCookies(body.resources || [], staged, replace);

                        await saveCookieResources(merged.resources, { value: { resources: merged.resources } }, domainId);

                        bsModal.hide();
                        flexyconsentResponseTop(
                            'alert-success',
                            flexyconsentData['importSucceeded']
                                .replace('[added]', merged.added)
                                .replace('[replaced]', merged.replaced)
                        );
                        loadCookiesForDomain(domainId, { unseen: true });
                    },
                    error: function (xhr, status, error) {
                        errorBox.textContent = String(error || status);
                        errorBox.classList.remove('d-none');
                        confirmBtn.disabled = false;
                    }
                });
            });
        }

        async function addCookie(cookieData, data, domainId) {
            try {
                console.log('addCookie called with:');
                console.log('- cookieData:', cookieData);
                console.log('- domainId:', domainId);
                console.log('- data:', data);

                // Validate domainId
                if (!domainId || domainId === 'null' || domainId === null) {
                    console.error('Invalid domainId:', domainId);

                    // Try to get domainId from dropdown
                    const domainDropdown = document.getElementById('select_domain');
                    if (domainDropdown && domainDropdown.value) {
                        domainId = domainDropdown.value;
                        console.log('Retrieved domainId from dropdown:', domainId);
                    } else {
                        flexyconsentResponseTop('alert-danger', 'Error: No domain selected. Please select a domain first.');
                        return;
                    }
                }

                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId)
                    }),
                    dataType: 'json',
                    success: async function (loadResponseBody) {
                        console.log('Current cookies loaded successfully:', loadResponseBody);
                        if (loadResponseBody.statusCode !== 0) {
                            // Render directly: this is an async success callback, so a
                            // throw becomes an unhandled rejection and shows no alert.
                            flexyconsentResponseTop('alert-danger', 'Error loading current cookies: ' + (loadResponseBody.statusMessage || 'Unknown error'));
                            return;
                        }

                        // Get current resources, in the scanned rows' field names
                        let resources = (loadResponseBody.resources || []).map(fcCanonicalCookieRow);

                        // Add new cookie
                        resources.push(cookieData);

                        // Save updated resources
                        await saveCookieResources(resources, { value: { resources } }, domainId);
                        flexyconsentResponseTop('alert-success', flexyconsentData['cookieAddedSuccessfully']);

                        // Reload the cookie manager
                        loadCookiesForDomain(domainId, { unseen: true });
                    },
                    error: function (xhr, status, error) {
                        console.error('Failed to load current cookies:', status, error);
                        flexyconsentResponseTop('alert-danger', 'Failed to load current cookies: ' + error);
                        return;
                    }
                });
            } catch (error) {
                console.error('Error adding cookie:', error);
                flexyconsentResponseTop('alert-danger', 'Error adding cookie: ' + error.message);
            }
        }

        async function updateCookie(cookieData, data, domainId, originalCookie) {
            try {
                console.log('updateCookie called with:');
                console.log('- cookieData:', cookieData);
                console.log('- domainId:', domainId);
                console.log('- originalCookie:', originalCookie);

                // Validate domainId
                if (!domainId || domainId === 'null' || domainId === null) {
                    console.error('Invalid domainId:', domainId);

                    // Try to get domainId from dropdown
                    const domainDropdown = document.getElementById('select_domain');
                    if (domainDropdown && domainDropdown.value) {
                        domainId = domainDropdown.value;
                        console.log('Retrieved domainId from dropdown:', domainId);
                    } else {
                        flexyconsentResponseTop('alert-danger', 'Error: No domain selected. Please select a domain first.');
                        return;
                    }
                }

                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId)
                    }),
                    dataType: 'json',
                    success: async function (loadResponseBody) {
                        console.log('Current cookies loaded successfully:', loadResponseBody);
                        if (loadResponseBody.statusCode !== 0) {
                            // Render directly: this is an async success callback, so a
                            // throw becomes an unhandled rejection and shows no alert.
                            flexyconsentResponseTop('alert-danger', 'Error loading current cookies: ' + (loadResponseBody.statusMessage || 'Unknown error'));
                            return;
                        }

                        // Get current resources, in the scanned rows' field names: the
                        // edit below then replaces each field under its one name.
                        let resources = (loadResponseBody.resources || []).map(fcCanonicalCookieRow);

                        // Find and update the cookie
                        const index = resources.findIndex(r => fcSameCookieRow(r, originalCookie));

                        if (index !== -1) {
                            resources[index] = { ...resources[index], ...cookieData };
                        } else {
                            resources.push(cookieData);
                        }

                        // Save updated resources
                        await saveCookieResources(resources, { value: { resources } }, domainId);
                        flexyconsentResponseTop('alert-success', flexyconsentData['cookieUpdatedSuccessfully']);

                        // Reload the cookie manager
                        loadCookiesForDomain(domainId, { unseen: true });
                    },
                    error: function (xhr, status, error) {
                        console.error('Failed to load current cookies:', status, error);
                        flexyconsentResponseTop('alert-danger', 'Failed to load current cookies: ' + error);
                        return;
                    }
                });
            } catch (error) {
                console.error('Error updating cookie:', error);
                flexyconsentResponseTop('alert-danger', 'Error updating cookie: ' + error.message);
            }
        }

        async function cookieManagerDeleteCookie(cookie, data, domainId) {
            try {
                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId)
                    }),
                    dataType: 'json',
                    success: async function (loadResponseBody) {
                        console.log('Current cookies loaded successfully:', loadResponseBody);
                        if (loadResponseBody.statusCode !== 0) {
                            // Render directly: this is an async success callback, so a
                            // throw becomes an unhandled rejection and shows no alert.
                            flexyconsentResponseTop('alert-danger', 'Error loading current cookies: ' + (loadResponseBody.statusMessage || 'Unknown error'));
                            return;
                        }

                        // Get current resources, in the scanned rows' field names
                        let resources = (loadResponseBody.resources || []).map(fcCanonicalCookieRow);

                        // Remove the cookie
                        const index = resources.findIndex(r => fcSameCookieRow(r, cookie));

                        if (index !== -1) {
                            resources.splice(index, 1);
                        }

                        // Save updated resources
                        await saveCookieResources(resources, { value: { resources } }, domainId);
                        flexyconsentResponseTop('alert-success', flexyconsentData['cookieDeletedSuccessfully']);

                        // Reload the cookie manager
                        loadCookiesForDomain(domainId, { unseen: true });
                    },
                    error: function (xhr, status, error) {
                        console.error('Failed to load current cookies:', status, error);
                        flexyconsentResponseTop('alert-danger', 'Failed to load current cookies: ' + error);
                        return;
                    }
                });
            } catch (error) {
                console.error('Error deleting cookie:', error);
                flexyconsentResponseTop('alert-danger', 'Error deleting cookie: ' + error.message);
            }
        }

        /* ------------------------------------------------------------------
         * Bulk delete (2026-12-04, all platforms: "select several cookies and delete them at once").
         * A tick box on every row (every row has the single delete), "select all" for the rows shown,
         * a bar with the count and "Delete selected (N)". Only ticked rows that are SHOWN count and are
         * deleted (a search or the type filter hides the others). The delete is the single one's, once:
         * the list loaded afresh, each ticked row taken out as cookieManagerDeleteCookie takes one out,
         * ONE save, then the list reloaded. A failed load or save changes nothing and keeps the ticks.
         * ------------------------------------------------------------------ */
        let fcBulk = { selected: new Set(), shown: [], domainId: null, running: false };

        /** A text of flexyconsentData with its [Placeholders] filled in (text, never HTML). */
        function fcBulkText(key, values) {
            let text = String(flexyconsentData[key] || '');
            Object.keys(values || {}).forEach(k => { text = text.split('[' + k + ']').join(String(values[k])); });
            return text;
        }

        function fcBulkReset(domainId) {
            fcBulk = { selected: new Set(), shown: [], domainId: domainId, running: false };
        }

        /** The ticked rows on screen, in the table's order. */
        function fcBulkShownSelected() {
            return fcBulk.shown.filter(c => fcBulk.selected.has(c));
        }

        /** Header boxes, row boxes, the bar and its button from the ticks and the rows shown. */
        function fcBulkUpdate() {
            const picked = fcBulkShownSelected().length;
            const all = document.getElementById('fcBulkSelectAll');
            if (all) {
                all.checked = fcBulk.shown.length > 0 && picked === fcBulk.shown.length;
                all.indeterminate = picked > 0 && picked < fcBulk.shown.length;
                all.disabled = fcBulk.running || fcBulk.shown.length === 0;
            }
            const tbody = document.getElementById('cookiesTableBody');
            if (tbody) {
                tbody.querySelectorAll('input.fc-bulk-select').forEach(box => {
                    box.checked = fcBulk.selected.has(box.fcCookie);
                    box.disabled = fcBulk.running;
                });
            }
            const bar = document.getElementById('fcBulkBar');
            if (bar) bar.classList.toggle('d-none', picked === 0);
            const count = document.getElementById('fcBulkCount');
            if (count) count.textContent = fcBulkText('cookieBulkSelectedCount', { Count: picked });
            const label = document.getElementById('fcBulkDeleteLabel');
            if (label) label.textContent = fcBulkText('cookieBulkDeleteButton', { Count: picked });
            const button = document.getElementById('fcBulkDeleteBtn');
            if (button) button.disabled = fcBulk.running || picked === 0;
        }

        function fcBulkRowCell(cookie) {
            const cell = document.createElement('td');
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.classList.add('form-check-input', 'fc-bulk-select');
            box.setAttribute('aria-label', fcBulkText('cookieBulkSelectOne', { Name: cookie.name || '' }));
            box.fcCookie = cookie;
            box.checked = fcBulk.selected.has(cookie);
            box.disabled = fcBulk.running;
            box.addEventListener('change', () => {
                if (box.checked) fcBulk.selected.add(cookie);
                else fcBulk.selected.delete(cookie);
                fcBulkUpdate();
            });
            cell.appendChild(box);
            return cell;
        }

        function fcBulkHeaderCell() {
            const th = document.createElement('th');
            th.style.width = '1%';
            const all = document.createElement('input');
            all.type = 'checkbox';
            all.id = 'fcBulkSelectAll';
            all.classList.add('form-check-input');
            all.setAttribute('aria-label', fcBulkText('cookieBulkSelectAll'));
            all.addEventListener('change', () => {
                const on = all.checked;
                fcBulk.shown.forEach(c => { if (on) fcBulk.selected.add(c); else fcBulk.selected.delete(c); });
                fcBulkUpdate();
            });
            th.appendChild(all);
            return th;
        }

        function fcBulkBar(domainId) {
            const bar = document.createElement('div');
            bar.id = 'fcBulkBar';
            bar.classList.add('d-none', 'mb-2');
            const inner = document.createElement('div');
            inner.classList.add('d-flex', 'align-items-center', 'gap-3', 'p-2', 'border', 'rounded', 'bg-light');
            const count = document.createElement('span');
            count.id = 'fcBulkCount';
            count.classList.add('fw-bold');
            inner.appendChild(count);
            const button = document.createElement('button');
            button.type = 'button';
            button.id = 'fcBulkDeleteBtn';
            button.classList.add('btn', 'btn-sm', 'btn-danger');
            const icon = document.createElement('i');
            icon.classList.add('fa', 'fa-trash', 'me-2');
            button.appendChild(icon);
            const label = document.createElement('span');
            label.id = 'fcBulkDeleteLabel';
            button.appendChild(label);
            button.addEventListener('click', () => fcBulkDeleteSelected(domainId));
            inner.appendChild(button);
            bar.appendChild(inner);
            return bar;
        }

        /** Asks, then deletes the ticked rows shown in one save. Resolves true once deleted, false otherwise. */
        function fcBulkDeleteSelected(domainId) {
            const state = fcBulk;
            const picked = fcBulkShownSelected();
            if (picked.length === 0 || state.running)
                return Promise.resolve(false);
            if (!confirm(fcBulkText('cookieBulkDeleteConfirm', { Count: picked.length })))
                return Promise.resolve(false);

            const current = () => state === fcBulk; // false once another website's list replaced this one
            state.running = true;
            fcBulkUpdate();
            return new Promise((resolve, reject) => {
                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId)
                    }),
                    dataType: 'json',
                    success: resolve,
                    error: (xhr, status, error) => reject(new Error('Failed to load current cookies: ' + error))
                });
            }).then(loadResponseBody => {
                if (!loadResponseBody || loadResponseBody.statusCode !== 0)
                    throw new Error('Error loading current cookies: ' + ((loadResponseBody && loadResponseBody.statusMessage) || 'Unknown error'));
                // As the single delete: the current list in the scanned rows' field names, each ticked row's first match out.
                const resources = (loadResponseBody.resources || []).map(fcCanonicalCookieRow);
                let removed = 0;
                picked.forEach(cookie => {
                    const index = resources.findIndex(r => fcSameCookieRow(r, cookie));
                    if (index !== -1) {
                        resources.splice(index, 1);
                        removed++;
                    }
                });
                return saveCookieResources(resources, { value: { resources } }, domainId).then(() => removed);
            }).then(removed => {
                state.running = false;
                state.selected.clear();
                if (!current())
                    return true;
                fcBulkUpdate();
                flexyconsentResponseTop('alert-success', fcEscapeHtml(fcBulkText('cookieBulkDeleted', { Count: removed })));
                loadCookiesForDomain(domainId, { unseen: true });
                return true;
            }, error => {
                console.error('Bulk delete failed:', error);
                state.running = false;
                if (!current())
                    return false;
                fcBulkUpdate();
                flexyconsentResponseTop('alert-danger', fcEscapeHtml(fcBulkText('cookieBulkDeleteError')));
                return false;
            });
        }

        function deleteCookieConfirm(cookie, data, domainId) {
            if (confirm((flexyconsentData['confirmDeleteCookie']) + '\n\n' +
                (flexyconsentData['cookieName']) + ': ' + cookie.name)) {
                cookieManagerDeleteCookie(cookie, data, domainId);
            }
        }

        async function saveCookieResources(resources, originalData, domainId) {
            console.log('saveCookieResources called with domainId:', domainId);
            const publicationEl = document.getElementById('fc_inventory_publication');
            let publicationRequest = null;
            if (publicationEl && String(domainDropdown.value) === String(domainId)) {
                cookieInventoryRequest += 1;
                publicationRequest = cookieInventoryRequest;
                publicationEl.innerHTML = fcInventoryPublicationHtml({ status: 'pending', reason: 'awaiting_generation' }, fcPolicyT);
            }

            return new Promise((resolve, reject) => {
                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/page-cookies',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        domainId: parseInt(domainId),
                        value: {
                            // Only the canonical names: a field sent twice makes the
                            // backend guess which one is the edit.
                            resources: resources.map(fcCanonicalCookieRow),
                            lastUpdated: new Date().getTime()
                        }
                    }),
                    contentType: "application/json; charset=utf-8",
                    success: function (responseBody) {
                        console.log('Cookie resources saved successfully:', responseBody);
                        if (responseBody.statusCode === 0) {
                            resolve(responseBody);
                        } else {
                            if (publicationEl && publicationRequest === cookieInventoryRequest && String(domainDropdown.value) === String(domainId)) publicationEl.innerHTML = fcInventoryPublicationHtml(null, fcPolicyT);
                            reject(new Error('Error saving cookie data: ' + (responseBody.statusMessage || 'Unknown error')));
                        }
                    },
                    error: function (xhr, status, error) {
                        console.error('Failed to save cookie resources:', status, error);
                        if (publicationEl && publicationRequest === cookieInventoryRequest && String(domainDropdown.value) === String(domainId)) publicationEl.innerHTML = fcInventoryPublicationHtml(null, fcPolicyT);
                        reject(new Error('Failed to save cookie resources: ' + error));
                    }
                });
            });
        }



        document.addEventListener('DOMContentLoaded', function () {
            // Add event delegation for copy button
            document.addEventListener('click', async function (e) {
                if (e.target && e.target.id === 'copyScriptBtn') {
                    const textarea = document.getElementById('scriptCodeArea');
                    const copyBtn = e.target;

                    try {
                        await navigator.clipboard.writeText(textarea.value);

                        // Show success feedback
                        const originalText = copyBtn.innerHTML;
                        copyBtn.innerHTML = `<i class="fas fa-check me-2"></i>${flexyconsentData['copied'] || 'Copied!'}`;
                        copyBtn.classList.remove('btn-primary');
                        copyBtn.classList.add('btn-success');

                        setTimeout(() => {
                            copyBtn.innerHTML = originalText;
                            copyBtn.classList.remove('btn-success');
                            copyBtn.classList.add('btn-primary');
                        }, 2000);

                    } catch (err) {
                        // Fallback
                        textarea.select();
                        document.execCommand('copy');

                        const originalText = copyBtn.innerHTML;
                        copyBtn.innerHTML = `<i class="fas fa-check me-2"></i>${flexyconsentData['copied'] || 'Copied!'}`;
                        copyBtn.classList.remove('btn-primary');
                        copyBtn.classList.add('btn-success');

                        setTimeout(() => {
                            copyBtn.innerHTML = originalText;
                            copyBtn.classList.remove('btn-success');
                            copyBtn.classList.add('btn-primary');
                        }, 2000);
                    }
                }
            });
        });

        function findProjectIdByDomainId(domainId, projects) {
            if (!domainId || !projects || !Array.isArray(projects)) {
                return null;
            }

            // Convert domainId to number for comparison
            const targetDomainId = parseInt(domainId);

            // Search through all projects
            for (const project of projects) {
                if (project.domains && Array.isArray(project.domains)) {
                    // Check if this project contains the domain
                    const foundDomain = project.domains.find(domain =>
                        parseInt(domain.id) === targetDomainId
                    );

                    if (foundDomain) {
                        return project.id;
                    }
                }
            }

            return null; // Domain not found in any project
        }

        async function loadPreviewFromScript(scriptCode, projectId) {
            const previewContainer = document.getElementById('previewContainer');
            if (!previewContainer) return;

            try {
                // Extract script URL from the script tag (e.g., <script src="..."></script>)
                const scriptUrlMatch = scriptCode.match(/src=["']([^"']+)["']/);
                if (!scriptUrlMatch) {
                    throw new Error(flexyconsentData['couldNotExtractURL']);
                }

                const scriptUrl = scriptUrlMatch[1];

                // Clear the preview container and prepare it for script execution
                previewContainer.innerHTML = '<div id="cookie-declaration"></div>';

                // Create and load the script dynamically
                const script = document.createElement('script');
                script.src = scriptUrl;
                script.async = true;

                // Handle script load success
                script.onload = function () {
                    console.log('Cookie declaration script loaded successfully');
                    // The script should automatically render in the cookie-declaration div
                };

                // Handle script load error
                script.onerror = function () {
                    console.error('Failed to load cookie declaration script');
                    previewContainer.innerHTML = `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    <strong>${flexyconsentData['previewUnavailable']}:</strong> ${flexyconsentData['previewUnavailableDesc']}
                    <br><br>
                    <div class="bg-light p-3 rounded mt-2">
                        <strong>${flexyconsentData['yourScript']}:</strong><br>
                        <code>${scriptCode}</code>
                    </div>
                    <br>
                    <small class="text-muted">
                        ${flexyconsentData['scriptWorksOnWebsite']}
                    </small>
                </div>
            `;
                };

                // Append script to document body to execute it
                document.body.appendChild(script);

                // Clean up script after some time
                setTimeout(() => {
                    if (document.body.contains(script)) {
                        document.body.removeChild(script);
                    }
                }, 10000);

            } catch (error) {
                console.error('Error loading preview:', error);
                previewContainer.innerHTML = `
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i>
                <strong>${flexyconsentData['preview']}:</strong> ${flexyconsentData['scriptReadyToUse']}
                <br><br>
                <div class="bg-light p-3 rounded mt-2">
                    <strong>${flexyconsentData['yourScript']}:</strong><br>
                    <code>${scriptCode}</code>
                </div>
                <br>
                <small class="text-muted">
                    ${flexyconsentData['scriptDisplaysTablesDesc']}
                </small>
            </div>
        `;
            }
        }

        document.addEventListener('shown.bs.tab', function (e) {
            if (e.target.id === 'preview-tab') {
                const previewContainer = document.getElementById('previewContainer');
                if (previewContainer && previewContainer.innerHTML.includes(flexyconsentData['loadingPreviewDesc'])) {
                    const scriptCodeArea = document.getElementById('scriptCodeArea');
                    const domainDropdown = document.getElementById('select_domain');

                    if (scriptCodeArea && domainDropdown) {
                        // const projects = getProjects();
                        // const projectId = findProjectIdByDomainId(domainDropdown.value, projects);
                        const projectId = flexyconsentData.projectId;
                        loadPreviewFromScript(scriptCodeArea.value, projectId);
                    }
                }
            }
        });

        // Cookie Declaration Script
        function createCookieDeclarationCard(domainId) {
            const declarationCard = document.createElement('div');
            declarationCard.classList.add('card', 'mb-4');
            declarationCard.id = 'cookie_declaration_section';

            declarationCard.innerHTML = `
        <div class="card-header">
            <div class="d-flex justify-content-between align-items-center">
                <h5 class="card-title mb-0">
                    <i class="fas fa-code me-2"></i>${flexyconsentData['cookieDeclarationScript']}
                </h5>
                <button type="button" class="btn btn-outline-secondary btn-sm" data-bs-toggle="collapse" data-bs-target="#declarationCardBody" aria-expanded="false" aria-controls="declarationCardBody">
                    <i class="fas fa-chevron-down" id="declarationToggleIcon"></i>
                </button>
            </div>
        </div>
        <div class="collapse" id="declarationCardBody">
            <div class="card-body">
                <div class="row align-items-center">
                    <div class="col-md-8">
                        <h6 class="text-primary mb-3">
                            <i class="fas fa-file-code me-2"></i>${flexyconsentData['generateScriptForWebsite']}
                        </h6>
                        <p class="text-muted mb-3">
                            ${flexyconsentData['declarationScriptDescription']}
                        </p>
                        <div class="mb-2">
                            <h6 class="text-success mb-2">
                               ${flexyconsentData['scriptFeatures']}
                            </h6>
                            <ul class="list-unstyled mb-0">
                                <li class="mb-1">
                                    <i class="fas fa-table text-primary me-2"></i>
                                    ${flexyconsentData['scriptFeature1']}
                                </li>
                                <li class="mb-1">
                                    <i class="fas fa-mobile-alt text-info me-2"></i>
                                    ${flexyconsentData['scriptFeature2']}
                                </li>
                                <li class="mb-1">
                                    <i class="fas fa-sync text-warning me-2"></i>
                                    ${flexyconsentData['scriptFeature3']}
                                </li>
                                <li class="mb-1">
                                    <i class="fas fa-shield-alt text-secondary me-2"></i>
                                    ${flexyconsentData['scriptFeature4']}
                                </li>
                                <li class="mb-0">
                                    <i class="fas fa-link text-success me-2"></i>
                                    ${flexyconsentData['scriptFeature5']}
                                </li>
                            </ul>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="text-center">
                            <div class="mb-4">
                                <i class="fas fa-code fa-3x text-primary mb-3"></i>
                                <h6><strong>${flexyconsentData['scriptActions'] || 'Script Actions'}</strong></h6>
                            </div>
                            <div class="d-grid gap-2">
                                <button type="button" class="btn btn-primary btn-lg" id="generateScriptBtn">
                                    <i class="fas fa-code me-2"></i>${flexyconsentData['cookieDeclarationScript']}
                                </button>
                                <button type="button" class="btn btn-success" id="previewDeclarationBtn">
                                    <i class="fas fa-eye me-2"></i>${flexyconsentData['previewDeclaration']}
                                </button>
                                <button type="button" class="btn btn-info" id="viewInstructionsBtn">
                                    <i class="fas fa-info-circle me-2"></i>${flexyconsentData['viewInformation']}
                                </button>
                            </div>
                            <div class="mt-3 pt-3 border-top">
                                <small class="text-muted">
                                    <i class="fas fa-info-circle me-1"></i>
                                    ${flexyconsentData['oneTimeSetup']}
                                </small>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Script Content Area (Initially Hidden) -->
                <div id="scriptContentArea" class="mt-4" style="display: none;">
                    <div class="border-top pt-4">
                        <div id="scriptLoadingContent">
                            <div class="text-center py-4">
                                <div class="spinner-border text-primary" role="status">
                                    <span class="visually-hidden">${flexyconsentData['loading']}</span>
                                </div>
                                <p class="mt-3 text-muted">${flexyconsentData['loadingScript']}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

            return declarationCard;
        }


        function displayEnhancedCookieManager(data, domainId) {
            console.log('displayEnhancedCookieManager called');

            const container = document.getElementById('cookie_manager_container');

            // The scanner has a page of its own (pages/cookieScannerPage.php, the panel 2026-10-21): a link here leads to it.
            const existingDeclaration = document.getElementById('cookie_declaration_section');

            if (existingDeclaration) {
                console.log('Declaration section already exists, not recreating');
                // Don't clear the container if both exist, just update the cookie list part
                const existingCookieCard = container.querySelector('.card:not(#cookie_scanner_section):not(#cookie_declaration_section):not(#cm_language_card)');
                if (existingCookieCard) {
                    existingCookieCard.remove();
                }
            } else {
                console.log('Creating new sections');
                container.innerHTML = '';

                const scannerLink = document.createElement('div');
                scannerLink.id = 'cookie_scanner_link';
                scannerLink.classList.add('d-flex', 'justify-content-end', 'mb-3');
                const scannerAnchor = document.createElement('a');
                scannerAnchor.className = 'btn btn-outline-primary btn-sm';
                scannerAnchor.href = flexyconsentReturnPage('cookieScannerPage');
                scannerAnchor.innerHTML = '<i class="fas fa-search me-1"></i>' + flexyconsentData.cookieScanner;
                // the website chosen here opens there
                scannerAnchor.addEventListener('click', (event) => {
                    const select = document.getElementById('select_domain');
                    if (select && select.value) {
                        event.preventDefault();
                        window.location.href = flexyconsentReturnPage('cookieScannerPage') + '&id=' + encodeURIComponent(select.value);
                    }
                });
                scannerLink.appendChild(scannerAnchor);
                container.appendChild(scannerLink);

                // Add cookie declaration card (Collapsed by default)
                const declarationCard = createCookieDeclarationCard(domainId);
                container.appendChild(declarationCard);

                // Add event listeners for declaration card
                const generateScriptBtn = document.getElementById('generateScriptBtn');
                const previewDeclarationBtn = document.getElementById('previewDeclarationBtn');
                const viewInstructionsBtn = document.getElementById('viewInstructionsBtn');

                if (generateScriptBtn) {
                    generateScriptBtn.addEventListener('click', () => loadCookieDeclarationScript(domainId));
                }

                if (previewDeclarationBtn) {
                    previewDeclarationBtn.addEventListener('click', () => showCookieDeclarationPreview(domainId));
                }

                if (viewInstructionsBtn) {
                    viewInstructionsBtn.addEventListener('click', () => showInstructionsInCard());
                }

                // The language the embedded cookie list shows: one setting for every website of the account
                container.appendChild(createCmLanguageCard());
                loadCmLanguage();

                // Add toggle icon rotation for collapse/expand
                setupCollapseToggle('declarationCardBody', 'declarationToggleIcon');
                setupCollapseToggle('scannerCardBody', 'scannerToggleIcon');
                setupCollapseToggle('cookieListCardBody', 'cookieListToggleIcon');
            }

            // Create main cookie list card
            createCookieListCard(container, data, domainId);
        }

        /*
         * Language of the in-page cookie list (the Cookie Declaration Script), as the publisher panel's card
         * (cmp-flexyconsent-web 51a135de). Owner 2026-10-21: "there should a an option to adapt client language and
         * another option to allow visitor change the language. This is a global setting for every domain of the
         * publisher." Read from this site's project settings (cmpCmLanguage: "" = the visitor's language, else a
         * served code; cmpCmLanguagePicker: a language picker above the list -- nothing stored = the visitor's language,
         * no picker); saved by cmp/cm-language to every consent project of the account, as the panel saves it.
         */
        function createCmLanguageCard() {
            const t = (key, fallback) => flexyconsentData[key] || fallback;
            const card = document.createElement('div');
            card.classList.add('card', 'mb-4');
            card.id = 'cm_language_card';
            card.innerHTML = `
                <div class="card-body">
                    <h5 class="card-title mb-3"><i class="fas fa-language me-2" aria-hidden="true"></i>${t('cmLangTitle', 'Language of the cookie list')}</h5>
                    <div class="form-check mb-2">
                        <input class="form-check-input" type="radio" name="cm_lang_mode" id="cm_lang_visitor" value="visitor" checked>
                        <label class="form-check-label" for="cm_lang_visitor">${t('cmLangVisitor', 'The visitor\'s language (from your page and their browser)')}</label>
                    </div>
                    <div class="form-check mb-2 d-flex flex-wrap align-items-center gap-2">
                        <input class="form-check-input" type="radio" name="cm_lang_mode" id="cm_lang_fixed" value="fixed">
                        <label class="form-check-label" for="cm_lang_fixed">${t('cmLangFixed', 'Always this language:')}</label>
                        <select class="form-select form-select-sm" id="cm_lang_select" style="max-width:240px" disabled></select>
                    </div>
                    <div class="form-check form-switch mb-2">
                        <input class="form-check-input" type="checkbox" role="switch" id="cm_lang_picker">
                        <label class="form-check-label" for="cm_lang_picker">${t('cmLangPicker', 'Let visitors change the language on the cookie list')}</label>
                    </div>
                    <p class="text-muted small mb-3">${t('cmLangNote', 'Applies to the cookie list of every website in your account. The list updates within a few minutes.')}</p>
                    <button type="button" class="btn btn-primary btn-sm" id="cm_lang_save" disabled>${t('save', 'Save')}</button>
                </div>`;
            const select = card.querySelector('#cm_lang_select');
            select.setAttribute('aria-label', card.querySelector('label[for="cm_lang_fixed"]').textContent.replace(/\s*:\s*$/, ''));
            const sync = () => { select.disabled = !card.querySelector('#cm_lang_fixed').checked; };
            card.querySelectorAll('input[name="cm_lang_mode"]').forEach((radio) => radio.addEventListener('change', sync));
            card.querySelector('#cm_lang_save').addEventListener('click', saveCmLanguage);
            return card;
        }

        // The served code for the admin's own locale (de_DE -> de, pt_BR -> pt-br), else English.
        function cmLanguageForLocale(locale, codes) {
            const lower = codes.map((code) => String(code).toLowerCase());
            const wanted = String(locale || '').toLowerCase().replace(/_/g, '-');
            for (const candidate of [wanted, wanted.split('-')[0]]) {
                const index = candidate ? lower.indexOf(candidate) : -1;
                if (index >= 0) return codes[index];
            }
            const english = lower.indexOf('en');
            return english >= 0 ? codes[english] : (codes[0] || '');
        }

        function loadCmLanguage() {
            const card = document.getElementById('cm_language_card');
            if (!card) return;
            $.ajax({
                url: flexyconsentData.endpoint + 'project/get',
                type: 'POST',
                data: JSON.stringify({
                    email: flexyconsentData.email,
                    apiKey: flexyconsentData.apiKey,
                    project: flexyconsentData.projectId
                }),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (!response || response.statusCode !== 0 || !document.body.contains(card)) return;
                    const config = response.config || {};
                    const select = card.querySelector('#cm_lang_select');
                    select.innerHTML = '';
                    const codes = [];
                    (response.availableLanguages || []).forEach(function (lang) {
                        const option = document.createElement('option');
                        option.value = lang.shortCode;
                        option.textContent = lang.name;
                        select.appendChild(option);
                        codes.push(lang.shortCode);
                    });
                    const stored = typeof config.cmpCmLanguage === 'string' ? config.cmpCmLanguage.trim() : '';
                    const fixed = stored !== '';
                    let value = fixed ? codes.find((code) => String(code).toLowerCase() === stored.toLowerCase()) : null;
                    if (fixed && !value) {
                        // a stored code the list no longer names: still shown, so a save keeps it
                        const option = document.createElement('option');
                        option.value = stored;
                        option.textContent = stored;
                        select.appendChild(option);
                        value = stored;
                    }
                    select.value = fixed ? value : cmLanguageForLocale(flexyconsentData.formConsentsLocale, codes);
                    card.querySelector(fixed ? '#cm_lang_fixed' : '#cm_lang_visitor').checked = true;
                    select.disabled = !fixed;
                    card.querySelector('#cm_lang_picker').checked = config.cmpCmLanguagePicker === true;
                    // Save is offered only once the stored values are on screen: before that it would overwrite them.
                    card.querySelector('#cm_lang_save').disabled = false;
                },
                error: function (error) {
                    console.error('Error loading the cookie list language:', error);
                }
            });
        }

        function saveCmLanguage() {
            const card = document.getElementById('cm_language_card');
            if (!card) return;
            const button = card.querySelector('#cm_lang_save');
            const fixed = card.querySelector('#cm_lang_fixed').checked;
            const notice = function (cls, message) {
                $('#flexyconsent-result-top').removeClass('alert-success alert-danger');
                flexyconsentResponseTop(cls, message);
            };
            button.disabled = true;
            $.ajax({
                url: flexyconsentData.endpoint + 'cmp/cm-language',
                type: 'POST',
                data: JSON.stringify({
                    language: fixed ? card.querySelector('#cm_lang_select').value : '',
                    picker: card.querySelector('#cm_lang_picker').checked
                }),
                contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (response && response.statusCode === 0) {
                        notice('alert-success', flexyconsentData['cmLangSaved']);
                    } else if (response && flexyconsentData.responseMessages[response.statusCode]) {
                        notice('alert-danger', fcFillResponseMessage(flexyconsentData.responseMessages[response.statusCode], response));
                    } else {
                        notice('alert-danger', $('<div>').text((response && response.statusMessage) || 'Error').html());
                    }
                },
                error: function (error) {
                    console.error('Error saving the cookie list language:', error);
                    const message = error && error.responseJSON && error.responseJSON.message;
                    notice('alert-danger', $('<div>').text(message || 'Error').html());
                },
                complete: function () {
                    button.disabled = false;
                }
            });
        }

        function setupCollapseToggle(bodyId, iconId) {
            const cardBody = document.getElementById(bodyId);
            const toggleIcon = document.getElementById(iconId);

            if (cardBody && toggleIcon) {
                cardBody.addEventListener('show.bs.collapse', function () {
                    toggleIcon.classList.remove('fa-chevron-down');
                    toggleIcon.classList.add('fa-chevron-up');
                });

                cardBody.addEventListener('hide.bs.collapse', function () {
                    toggleIcon.classList.remove('fa-chevron-up');
                    toggleIcon.classList.add('fa-chevron-down');
                });
            }
        }

        function createCookieListCard(container, data, domainId) {
            const card = document.createElement('div');
            card.classList.add('card', 'shadow-sm');
            container.appendChild(card);

            // Cookie List Card Header
            const cardHeader = document.createElement('div');
            cardHeader.classList.add('card-header');
            card.appendChild(cardHeader);

            const headerContainer = document.createElement('div');
            headerContainer.classList.add('d-flex', 'justify-content-between', 'align-items-center');
            cardHeader.appendChild(headerContainer);

            const headerTitle = document.createElement('h5');
            headerTitle.classList.add('card-title', 'mb-0');
            headerTitle.innerHTML = '<i class="fas fa-list me-2"></i>' + (flexyconsentData['cookieList'] || 'Cookie List');
            headerContainer.appendChild(headerTitle);

            const headerToggleBtn = document.createElement('button');
            headerToggleBtn.type = 'button';
            headerToggleBtn.classList.add('btn', 'btn-outline-secondary', 'btn-sm');
            headerToggleBtn.setAttribute('data-bs-toggle', 'collapse');
            headerToggleBtn.setAttribute('data-bs-target', '#cookieListCardBody');
            headerToggleBtn.setAttribute('aria-expanded', 'false');
            headerToggleBtn.setAttribute('aria-controls', 'cookieListCardBody');
            headerToggleBtn.innerHTML = '<i class="fas fa-chevron-down" id="cookieListToggleIcon"></i>';
            headerContainer.appendChild(headerToggleBtn);

            // Cookie List Collapsible Body
            const cardBodyCollapse = document.createElement('div');
            cardBodyCollapse.classList.add('collapse');
            cardBodyCollapse.id = 'cookieListCardBody';
            card.appendChild(cardBodyCollapse);

            const cardBody = document.createElement('div');
            cardBody.classList.add('card-body');
            cardBodyCollapse.appendChild(cardBody);

            // Get cookies with proper filtering
            let cookies = [];
            if (data && data.value && Array.isArray(data.value.resources)) {
                cookies = fcCookieListRows(data.value.resources);
            }

            // Add stats badges
            const statsContainer = document.createElement('div');
            statsContainer.classList.add('d-flex', 'gap-2', 'mb-4');

            const totalBadge = document.createElement('span');
            totalBadge.classList.add('badge', 'bg-primary', 'fs-6');
            totalBadge.textContent = cookies.length + ' Total';
            statsContainer.appendChild(totalBadge);

            const systemCount = cookies.filter(c => !c.custom).length;
            if (systemCount > 0) {
                const systemBadge = document.createElement('span');
                systemBadge.classList.add('badge', 'bg-outline-secondary', 'text-secondary', 'border', 'border-secondary', 'fs-6');
                systemBadge.textContent = systemCount + ' System';
                systemBadge.style.backgroundColor = 'transparent';
                statsContainer.appendChild(systemBadge);
            }

            const customCount = cookies.filter(c => c.custom).length;
            if (customCount > 0) {
                const customBadge = document.createElement('span');
                customBadge.classList.add('badge', 'bg-success', 'fs-6');
                customBadge.textContent = customCount + ' Custom';
                statsContainer.appendChild(customBadge);
            }

            cardBody.appendChild(statsContainer);

            // Action buttons and search container
            const actionsContainer = document.createElement('div');
            actionsContainer.classList.add('d-flex', 'justify-content-between', 'align-items-center', 'mb-4');

            const buttonsContainer = document.createElement('div');
            buttonsContainer.classList.add('d-flex', 'gap-2');

            const addButton = document.createElement('button');
            addButton.classList.add('btn', 'btn-primary');
            addButton.innerHTML = '<i class="fa fa-plus me-2"></i>' + (flexyconsentData['addCookie'] || 'Add Cookie');
            addButton.addEventListener('click', () => showAddCookieModal(data, domainId));
            buttonsContainer.appendChild(addButton);

            const refreshButton = document.createElement('button');
            refreshButton.classList.add('btn', 'btn-outline-secondary');
            refreshButton.innerHTML = '<i class="fa fa-refresh me-2"></i>' + (flexyconsentData['refresh'] || 'Refresh');
            refreshButton.addEventListener('click', () => loadCookiesForDomain(domainId));
            buttonsContainer.appendChild(refreshButton);

            const importButton = document.createElement('button');
            importButton.classList.add('btn', 'btn-outline-secondary');
            importButton.innerHTML = '<i class="fa fa-upload me-2"></i>' + flexyconsentData['importCookies'];
            importButton.addEventListener('click', () => fcShowImportCookiesModal(cookies, domainId));
            buttonsContainer.appendChild(importButton);

            const exportButton = document.createElement('button');
            exportButton.classList.add('btn', 'btn-outline-secondary');
            exportButton.innerHTML = '<i class="fa fa-download me-2"></i>' + flexyconsentData['exportCookies'];
            exportButton.disabled = cookies.length === 0;
            exportButton.addEventListener('click', () => fcExportCookies(cookies));
            buttonsContainer.appendChild(exportButton);

            actionsContainer.appendChild(buttonsContainer);

            // Search container
            const searchContainer = document.createElement('div');
            searchContainer.classList.add('d-flex', 'gap-2');

            const searchInput = document.createElement('input');
            searchInput.type = 'text';
            searchInput.classList.add('form-control');
            searchInput.placeholder = 'Search cookies...';
            searchInput.style.width = '250px';
            searchContainer.appendChild(searchInput);

            const filterSelect = document.createElement('select');
            filterSelect.classList.add('form-select');
            filterSelect.style.width = '150px';
            filterSelect.innerHTML = `
                <option value="all">${flexyconsentData['allTypes'] || 'All Types'}</option>
                <option value="Essential">${flexyconsentData['essential'] || 'Essential'}</option>
                <option value="Personalization">${flexyconsentData['personalization'] || 'Personalization'}</option>
                <option value="Analytics">${flexyconsentData['analytics'] || 'Analytics'}</option>
                <option value="Marketing">${flexyconsentData['marketing'] || 'Marketing'}</option>
                <option value="Security">${flexyconsentData['security'] || 'Security'}</option>
                <option value="Other">${flexyconsentData['other'] || 'Other'}</option>
            `;
            searchContainer.appendChild(filterSelect);

            actionsContainer.appendChild(searchContainer);
            cardBody.appendChild(actionsContainer);

            // A new list (another website, a reload): no ticks carried over.
            fcBulkReset(domainId);
            cardBody.appendChild(fcBulkBar(domainId));

            // Create table
            const tableContainer = document.createElement('div');
            tableContainer.classList.add('table-responsive');
            cardBody.appendChild(tableContainer);

            const table = document.createElement('table');
            table.classList.add('table', 'table-hover', 'cookie-manager-table', 'mb-0');
            table.id = 'cookiesTable';
            tableContainer.appendChild(table);

            const thead = document.createElement('thead');
            thead.classList.add('table-dark');
            table.appendChild(thead);
            const headerRow = document.createElement('tr');
            thead.appendChild(headerRow);

            const headers = [
                // key = what the column sorts by (label = product name, else cookie
                // name); labelKey = its translated heading.
                { key: 'label', labelKey: 'displayName', text: 'Display Name', icon: 'fa-file-code', sortable: true },
                { key: 'name', text: 'Name', icon: 'fa-tag', sortable: true },
                { key: 'category', labelKey: 'type', text: 'Type', icon: 'fa-layer-group', sortable: true },
                { key: 'retentionPeriod', text: 'Retention', icon: 'fa-clock', sortable: true },
                { key: 'actions', text: 'Actions', icon: 'fa-cogs', sortable: false }
            ];

            headerRow.appendChild(fcBulkHeaderCell());

            headers.forEach(header => {
                const th = document.createElement('th');
                th.classList.add('user-select-none');
                if (header.sortable) {
                    th.classList.add('cursor-pointer');
                    th.style.cursor = 'pointer';
                }

                const content = `<i class="fa ${header.icon} me-2"></i>` + (flexyconsentData[header.labelKey || header.key] || header.text);
                if (header.sortable) {
                    th.innerHTML = content + ' <i class="fas fa-sort text-muted ms-1"></i>';
                    th.addEventListener('click', () => sortTable(header.key));
                } else {
                    th.innerHTML = content;
                }

                headerRow.appendChild(th);
            });

            const tbody = document.createElement('tbody');
            tbody.id = 'cookiesTableBody';
            table.appendChild(tbody);

            // Store cookies globally for search/filter
            window.currentCookies = cookies;

            // Render initial table
            renderCookieTable(cookies, data, domainId);

            // Add search and filter functionality
            let searchTimeout;
            searchInput.addEventListener('input', () => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    filterAndSearch(cookies, data, domainId);
                }, 300);
            });

            filterSelect.addEventListener('change', () => {
                filterAndSearch(cookies, data, domainId);
            });
        }

        async function loadCookieDeclarationScript(domainId) {
            const scriptContentArea = document.getElementById('scriptContentArea');
            const scriptLoadingContent = document.getElementById('scriptLoadingContent');

            if (!scriptContentArea || !scriptLoadingContent) {
                console.error('Script content area not found');
                return;
            }

            scriptContentArea.style.display = 'block';

            try {
                const domainDropdown = document.getElementById('select_domain');
                if (!domainDropdown || !domainDropdown.value) {
                    throw new Error(flexyconsentData['noDomainSelected']);
                }

                const currentDomainId = domainDropdown.value;
                // const projects = await getProjects();

                // if (!projects || !projects.length) {
                //     throw new Error(flexyconsentData['noProjectsAvailable']);
                // }

                // const projectId = findProjectIdByDomainId(currentDomainId, projects);
                // if (!projectId) {
                //     throw new Error(flexyconsentData['projectNotFound']);
                // }
                const projectId = flexyconsentData.projectId;

                // const data = {
                //     sid: getSid(),
                //     projectId: projectId
                // };

                // const response = await postRequest(endpoint + '/scriptcode', data);

                // if (response && response.ok) {
                //     const responseBody = await response.json();
                //     if (responseBody.statusCode === 0) {
                //         scriptLoadingContent.innerHTML = generateScriptCardContent(responseBody.cookiesScriptCode);
                //         window.currentCookieScript = responseBody.cookiesScriptCode;
                //     } else {
                //         throw new Error(responseBody.statusMessage || 'Server error');
                //     }
                // } else {
                //     throw new Error(flexyconsentData['failedToLoadScript']);
                // }
                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/scriptcode',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        projectId: parseInt(projectId)
                    }),
                    contentType: "application/json; charset=utf-8",
                    success: function (responseBody) {
                        console.log('Script code fetched successfully:', responseBody);
                        if (responseBody.statusCode === 0) {
                            scriptLoadingContent.innerHTML = generateScriptCardContent(responseBody.cookiesScriptCode);
                            window.currentCookieScript = responseBody.cookiesScriptCode;
                        } else {
                            // Render inside the callback: a throw here runs on jQuery's
                            // async stack and never reaches the catch below.
                            showDeclarationScriptError(responseBody.statusMessage || 'Server error');
                        }
                    },
                    error: function (xhr, status, error) {
                        showDeclarationScriptError(flexyconsentData['failedToLoadScript']);
                    }
                });
            } catch (error) {
                showDeclarationScriptError(error.message);
            }

            function showDeclarationScriptError(message) {
                console.error('Error loading cookie declaration script:', message);
                scriptLoadingContent.innerHTML = `
                    <div class="alert alert-danger">
                        <i class="fas fa-exclamation-triangle me-2"></i>
                        <strong>${flexyconsentData['error']}:</strong> ${message}
                    </div>
                `;
            }
        }

        function generateScriptCardContent(scriptCode) {
            return `
        <div class="mb-4">
            <div class="d-flex justify-content-between align-items-center mb-3">
                <h6 class="mb-0 text-primary">
                    <i class="fas fa-code me-2"></i>${flexyconsentData['scriptTagForWebsite']}
                </h6>
                <button type="button" class="btn btn-primary btn-sm" onclick="copyScriptToClipboard()">
                    <i class="fas fa-copy me-2"></i>${flexyconsentData['copyScriptTag']}
                </button>
            </div>

            <div class="alert alert-info mb-3">
                <i class="fas fa-info-circle me-2"></i>
                <strong>${flexyconsentData['simpleIntegration']}:</strong>
                ${flexyconsentData['simpleIntegrationDesc']}
            </div>

            <div class="bg-light p-3 rounded border">
                <label class="form-label small text-muted">${flexyconsentData['htmlScriptTag']}:</label>
                <textarea
                    class="form-control font-monospace"
                    id="scriptCodeArea"
                    rows="3"
                    readonly
                    style="font-size: 0.9em; line-height: 1.4; background: white;"
                >${scriptCode}</textarea>
            </div>

            <div class="mt-4">
                <h6 class="fw-bold mb-2">${flexyconsentData['howToAddToWebsite']}:</h6>
                <div class="bg-light p-3 rounded">
                    <p class="mb-2 small"><strong>${flexyconsentData['option1AddToHead']}:</strong></p>
                    <pre class="mb-3" style="font-size: 0.85em;"><code>&lt;html&gt;
&lt;head&gt;
    &lt;title&gt;Your Website&lt;/title&gt;
    ${scriptCode.replace(/</g, '&lt;').replace(/>/g, '&gt;')}
&lt;/head&gt;
&lt;body&gt;
    &lt;div id="cookie-declaration"&gt;&lt;/div&gt;
&lt;/body&gt;
&lt;/html&gt;</code></pre>

                    <p class="mb-2 small"><strong>${flexyconsentData['option2AddToPage']}:</strong></p>
                    <pre style="font-size: 0.85em;"><code>&lt;div id="cookie-declaration"&gt;
    ${scriptCode.replace(/</g, '&lt;').replace(/>/g, '&gt;')}
&lt;/div&gt;</code></pre>
                </div>
            </div>

            <div class="mt-3">
                <small class="text-muted">
                    <i class="fas fa-shield-alt me-1"></i>
                    ${flexyconsentData['scriptSecurityDesc']}
                </small>
            </div>
        </div>
    `;
        }

        window.copyScriptToClipboard = async function() {
            const textarea = document.getElementById('scriptCodeArea');
            if (!textarea) {
                console.error('Script code area not found');
                return;
            }

            try {
                await navigator.clipboard.writeText(textarea.value);
                flexyconsentResponseTop('alert-success', flexyconsentData['scriptCopied']);
            } catch (err) {
                // Fallback for older browsers
                textarea.select();
                document.execCommand('copy');
                flexyconsentResponseTop('alert-success', flexyconsentData['scriptCopied']);
            }
        }


        function showInstructionsInCard() {
            const scriptContentArea = document.getElementById('scriptContentArea');
            const scriptLoadingContent = document.getElementById('scriptLoadingContent');

            if (!scriptContentArea || !scriptLoadingContent) {
                console.error('Script content area not found');
                return;
            }

            scriptContentArea.style.display = 'block';

            scriptLoadingContent.innerHTML = `
        <div class="row">
            <div class="col-md-8">
                <div class="alert alert-info mb-4">
                    <h6 class="alert-heading">
                        <i class="fas fa-info-circle me-2"></i>${flexyconsentData['whyNeedThis']}
                    </h6>
                    <p class="mb-2">${flexyconsentData['legalComplianceDesc']}
                    </p>
                    <ul class="mb-0 small">
                        <li>${flexyconsentData['listAllCookies']}</li>
                        <li>${flexyconsentData['showCookiePurposes']}</li>
                        <li>${flexyconsentData['helpComplyTransparency']}</li>
                        <li>${flexyconsentData['linkFromPrivacyPolicy']}</li>
                        <li>${flexyconsentData['updatesAutomatically']}</li>
                    </ul>
                </div>

                <h6 class="text-primary mb-3">
                    <i class="fas fa-rocket me-2"></i>${flexyconsentData['howToAddDeclaration']}
                </h6>

                <div class="mb-4">
                    <h6 class="fw-bold mb-2">${flexyconsentData['step1CopyScript']}</h6>
                    <p class="text-muted">${flexyconsentData['step1Desc']}</p>
                </div>

                <div class="mb-4">
                    <h6 class="fw-bold mb-2">${flexyconsentData['step2AddToHTML']}</h6>
                    <p class="text-muted">${flexyconsentData['step2Desc']}</p>
                    <pre class="bg-light p-3 rounded"><code>&lt;!DOCTYPE html&gt;
&lt;html&gt;
&lt;head&gt;
    &lt;title&gt;Cookie Declaration&lt;/title&gt;
&lt;/head&gt;
&lt;body&gt;
    &lt;h1&gt;Our Cookie Declaration&lt;/h1&gt;
    &lt;div id="cookie-declaration"&gt;
        &lt;!-- Script will be inserted here --&gt;
    &lt;/div&gt;
&lt;/body&gt;
&lt;/html&gt;</code></pre>
                </div>

                <div class="mb-4">
                    <h6 class="fw-bold mb-2">${flexyconsentData['step3LinkFromPolicy']}</h6>
                    <p class="text-muted">${flexyconsentData['step3Desc']}</p>
                    <pre class="bg-light p-3 rounded"><code>&lt;a href="/cookies.html"&gt;View Our Cookie Declaration&lt;/a&gt;</code></pre>
                </div>

                <div class="mb-4">
                    <h6 class="fw-bold mb-2">${flexyconsentData['step4AutoUpdates']}</h6>
                    <p class="text-muted">${flexyconsentData['step4Desc'] || ''}</p>
                </div>
            </div>

            <div class="col-md-4">
                <div class="card bg-light">
                    <div class="card-body">
                        <h6 class="card-title text-success">
                            <i class="fas fa-shield-check me-2"></i>${flexyconsentData['legalComplianceBenefits']}
                        </h6>
                        <ul class="list-unstyled mb-3 small">
                            <li class="mb-2"><i class="fas fa-check text-success me-2"></i>${flexyconsentData['gdprCompliance']}</li>
                            <li class="mb-2"><i class="fas fa-check text-success me-2"></i>${flexyconsentData['ccpaCompliance']}</li>
                            <li class="mb-0"><i class="fas fa-check text-success me-2"></i>${flexyconsentData['cookieLawCompliance']}</li>
                        </ul>

                        <h6 class="card-title text-info mt-4">
                            <i class="fas fa-star me-2"></i>${flexyconsentData['features']}
                        </h6>
                        <ul class="list-unstyled mb-0 small">
                            <li class="mb-2"><i class="fas fa-mobile-alt text-primary me-2"></i>${flexyconsentData['mobileResponsive']}</li>
                            <li class="mb-2"><i class="fas fa-palette text-info me-2"></i>${flexyconsentData['professionalStyling']}</li>
                            <li class="mb-2"><i class="fas fa-layer-group text-warning me-2"></i>${flexyconsentData['organizedByCategories']}</li>
                            <li class="mb-2"><i class="fas fa-link text-success me-2"></i>${flexyconsentData['privacyPolicyLinks']}</li>
                            <li class="mb-0"><i class="fas fa-sync text-secondary me-2"></i>${flexyconsentData['autoUpdatesWithChanges']}</li>
                        </ul>
                    </div>
                </div>

                <div class="alert alert-warning mt-3">
                    <i class="fas fa-lightbulb me-2"></i>
                    <strong>${flexyconsentData['important']}:</strong> ${flexyconsentData['scriptGeneratesTablesDesc']}
                </div>

                <div class="alert alert-info mt-3">
                    <i class="fas fa-users me-2"></i>
                    <strong>${flexyconsentData['userFriendly']}:</strong> ${flexyconsentData['userFriendlyDesc']}
                </div>
            </div>
        </div>
    `;
        }

        function escapeHtml(text) {
            const map = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;'
            };
            return text.replace(/[&<>"']/g, m => map[m]);
        }

        window.hideCookiePreview = function() {
            const scriptContentArea = document.getElementById('scriptContentArea');
            if (scriptContentArea) {
                scriptContentArea.style.display = 'none';
            }
        }

        function copyScriptFromPreview() {
            const scriptCode = window.currentCookieScript;

            if (!scriptCode) {
                flexyconsentResponseTop('alert-danger', flexyconsentData['noScriptToCopy']);
                return;
            }

            navigator.clipboard.writeText(scriptCode).then(() => {
                flexyconsentResponseTop('alert-success', flexyconsentData['scriptCopied']);
            }).catch(() => {
                // Fallback copy method
                const textarea = document.createElement('textarea');
                textarea.value = scriptCode;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
                flexyconsentResponseTop('alert-success', flexyconsentData['scriptCopied']);
            });
        }

        async function showCookieDeclarationPreview(domainId) {
            const scriptContentArea = document.getElementById('scriptContentArea');
            const scriptLoadingContent = document.getElementById('scriptLoadingContent');

            if (!scriptContentArea || !scriptLoadingContent) {
                console.error('Script content area not found');
                return;
            }

            scriptContentArea.style.display = 'block';

            // Show loading state
            scriptLoadingContent.innerHTML = `
        <div class="text-center py-4">
            <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">${flexyconsentData['loading']}</span>
            </div>
            <p class="mt-3 text-muted">${flexyconsentData['loadingPreview']}</p>
        </div>
    `;

            try {
                const domainDropdown = document.getElementById('select_domain');
                if (!domainDropdown || !domainDropdown.value) {
                    throw new Error(flexyconsentData['noDomainSelected']);
                }

                const currentDomainId = domainDropdown.value;
                // const projects = await getProjects();

                // if (!projects || !projects.length) {
                //     throw new Error(flexyconsentData['noProjectsAvailable']);
                // }

                // const projectId = findProjectIdByDomainId(currentDomainId, projects);
                // if (!projectId) {
                //     throw new Error(flexyconsentData['projectNotFound']);
                // }
                const projectId = flexyconsentData.projectId;

                // const data = {
                //     sid: getSid(),
                //     projectId: projectId
                // };

                // const response = await postRequest(endpoint + '/scriptcode', data);

                // if (response && response.ok) {
                //     const responseBody = await response.json();
                //     if (responseBody.statusCode === 0) {
                //         // Store both scripts globally
                //         window.currentCookieScript = responseBody.cookiesScriptCode;
                //         window.currentPageCode = responseBody.pageCode;

                //         // Display the preview with both scripts
                //         scriptLoadingContent.innerHTML = generatePreviewContent(
                //             responseBody.cookiesScriptCode,
                //             responseBody.pageCode
                //         );

                //     } else {
                //         throw new Error(responseBody.statusMessage || 'Server error');
                //     }
                // } else {
                //     throw new Error(flexyconsentData['failedToLoadScript']);
                // }

                $.ajax({
                    url: flexyconsentData.endpoint + 'cmp/scriptcode',
                    type: 'POST',
                    data: JSON.stringify({
                        email: flexyconsentData.email,
                        apiKey: flexyconsentData.apiKey,
                        projectId: parseInt(projectId)
                    }),
                    contentType: "application/json; charset=utf-8",
                    success: function (responseBody) {
                        console.log('Script code fetched successfully for preview:', responseBody);
                        if (responseBody.statusCode === 0) {
                            // Store both scripts globally
                            window.currentCookieScript = responseBody.cookiesScriptCode;
                            window.currentPageCode = responseBody.pageCode;

                            // Display the preview with both scripts
                            scriptLoadingContent.innerHTML = generatePreviewContent(
                                responseBody.cookiesScriptCode,
                                responseBody.pageCode
                            );

                        } else {
                            // Render inside the callback: a throw here runs on jQuery's
                            // async stack and never reaches the catch below.
                            showPreviewError(responseBody.statusMessage || 'Server error');
                        }
                    },
                    error: function (xhr, status, error) {
                        showPreviewError(flexyconsentData['failedToLoadScript']);
                    }
                });
            } catch (error) {
                showPreviewError(error.message);
            }

            function showPreviewError(message) {
                console.error('Error loading preview:', message);
                scriptLoadingContent.innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-triangle me-2"></i>
                <strong>${flexyconsentData['error']}:</strong> ${message}
            </div>
        `;
            }
        }

        function generatePreviewContent(scriptCode, pageCode) {
            const uniquePreviewId = 'cookie-declaration-preview-' + Date.now();

            const previewHtml = `
        <div class="mb-4">
            <div class="d-flex justify-content-between align-items-center mb-3">
                <h6 class="mb-0 text-primary">
                    <i class="fas fa-eye me-2"></i>${flexyconsentData['livePreviewTitle']}
                </h6>
                <button type="button" class="btn btn-sm btn-outline-primary" onclick="hideCookiePreview()">
                    <i class="fas fa-times me-2"></i>${flexyconsentData['closePreview']}
                </button>
            </div>

            <div class="alert alert-info mb-3">
                <i class="fas fa-info-circle me-2"></i>
                <strong>${flexyconsentData['previewNote']}:</strong>
                ${flexyconsentData['livePreviewDesc'] || ''}
            </div>

            <!-- Script Code Display -->
            <div class="mb-3">
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <h6 class="text-muted mb-0">
                        <i class="fas fa-code me-1"></i>${flexyconsentData['yourScriptCodeTitle']}
                    </h6>
                    <button class="btn btn-sm btn-primary" onclick="copyScriptFromPreview()">
                        <i class="fas fa-copy me-1"></i>${flexyconsentData['copyScript'] || 'Copy Script'}
                    </button>
                </div>
                <div class="bg-light p-3 rounded border">
                    <code class="d-block" style="background-color: transparent; word-break: break-all; font-size: 0.85em;">
                        ${escapeHtml(scriptCode)}
                    </code>
                </div>
            </div>

            <!-- Preview Container -->
            <div class="border rounded p-4 bg-white" style="max-height: 600px; overflow-y: auto;">
                <div id="${uniquePreviewId}">
                    <div class="text-center py-4">
                        <div class="spinner-border text-primary" role="status">
                            <span class="visually-hidden">${flexyconsentData['loadingPreview']}</span>
                        </div>
                        <p class="mt-2 text-muted">${flexyconsentData['loadingPreviewDesc']}</p>
                    </div>
                </div>
            </div>

            <div class="mt-3">
                <div class="alert alert-success">
                    <i class="fas fa-check-circle me-2"></i>
                    <strong>${flexyconsentData['readyToUse']}:</strong> ${flexyconsentData['readyToUseDesc']}
                </div>
            </div>
        </div>
    `;

            // Load the complex script after a short delay
            setTimeout(() => {
                loadComplexScriptPreview(scriptCode, pageCode, uniquePreviewId);
            }, 100);

            return previewHtml;
        }

        function loadComplexScriptPreview(cookiesScriptCode, pageCode, containerId) {
            const container = document.getElementById(containerId);
            if (!container) {
                console.error('Preview container not found');
                return;
            }

            try {
                // Always treat as complex script
                const iframe = document.createElement('iframe');
                iframe.style.width = '100%';
                iframe.style.minHeight = '500px';
                iframe.style.border = 'none';
                iframe.style.backgroundColor = 'white';

                // Use minimal sandboxing to allow the scripts to work
                iframe.sandbox = 'allow-scripts allow-same-origin allow-popups allow-forms';

                // Build the complete HTML with both pageCode and cookiesScriptCode
                const iframeContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    * {
                        margin: 0;
                        padding: 0;
                        box-sizing: border-box;
                    }
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                        padding: 20px;
                        background: white;
                        color: #333;
                        line-height: 1.6;
                    }
                    .cookie-declaration-wrapper {
                        max-width: 1200px;
                        margin: 0 auto;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin: 20px 0;
                        background: white;
                        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
                    }
                    th, td {
                        padding: 12px 15px;
                        text-align: left;
                        border: 1px solid #e0e0e0;
                    }
                    th {
                        background-color: #f8f9fa;
                        font-weight: 600;
                        color: #2c3e50;
                        text-transform: uppercase;
                        font-size: 0.85em;
                        letter-spacing: 0.5px;
                    }
                    tr:nth-child(even) {
                        background-color: #fafafa;
                    }
                    tr:hover {
                        background-color: #f0f0f0;
                    }
                    .cookie-category {
                        margin: 30px 0;
                    }
                    .category-title {
                        font-size: 1.4em;
                        font-weight: 600;
                        margin-bottom: 15px;
                        color: #2c3e50;
                        border-bottom: 2px solid #3498db;
                        padding-bottom: 10px;
                    }
                    .cookie-description {
                        margin: 10px 0;
                        color: #666;
                        font-size: 0.95em;
                    }
                    /* Specific styles for cookie declaration elements */
                    #cookie-declaration {
                        min-height: 100px;
                    }
                    .cookie-table-container {
                        margin: 20px 0;
                    }
                    .cookie-policy-link {
                        color: #3498db;
                        text-decoration: none;
                    }
                    .cookie-policy-link:hover {
                        text-decoration: underline;
                    }
                    /* Loading state */
                    .loading {
                        text-align: center;
                        padding: 40px;
                        color: #999;
                    }
                    /* Error state */
                    .error-message {
                        background: #fee;
                        border: 1px solid #fcc;
                        color: #c33;
                        padding: 15px;
                        border-radius: 4px;
                        margin: 20px 0;
                    }
                </style>
                ${pageCode ? `
                <!-- Page Code (Additional Scripts/Styles) -->
                ${pageCode}
                ` : ''}
            </head>
            <body>
                <div class="cookie-declaration-wrapper">
                    <div id="cookie-declaration">
                        <!-- Cookie tables will be injected here -->
                    </div>
                </div>

                <!-- Cookie Declaration Script -->
                ${cookiesScriptCode}

                <!-- Fallback detection script -->
                <script>
                    // Check if content was loaded after 3 seconds
                    setTimeout(function() {
                        var container = document.getElementById('cookie-declaration');
                        if (container && container.innerHTML.trim() === '') {
                            container.innerHTML = '<div class="error-message">Cookie declaration is loading... If this message persists, please check your browser console for errors.</div>';
                        }
                    }, 3000);

                    // Auto-adjust iframe height
                    function adjustHeight() {
                        if (window.parent && window.parent.postMessage) {
                            var height = document.body.scrollHeight;
                            window.parent.postMessage({
                                type: 'adjustHeight',
                                height: height
                            }, '*');
                        }
                    }

                    // Adjust height on load and after content changes
                    window.addEventListener('load', adjustHeight);
                    setTimeout(adjustHeight, 1000);
                    setTimeout(adjustHeight, 2000);
                    setTimeout(adjustHeight, 5000);

                    // Watch for DOM changes
                    var observer = new MutationObserver(adjustHeight);
                    observer.observe(document.body, {
                        childList: true,
                        subtree: true
                    });
                </script>
            </body>
            </html>
        `;

                iframe.srcdoc = iframeContent;

                // Listen for height adjustment messages
                window.addEventListener('message', function (e) {
                    if (e.data && e.data.type === 'adjustHeight') {
                        iframe.style.height = (e.data.height + 50) + 'px';
                    }
                });

                iframe.onload = function () {
                    console.log('Preview iframe loaded successfully');
                };

                iframe.onerror = function () {
                    console.error('Preview iframe failed to load');
                    showFallbackPreview(container, cookiesScriptCode);
                };

                container.innerHTML = '';
                container.appendChild(iframe);

            } catch (error) {
                console.error('Error loading preview:', error);
                showFallbackPreview(container, cookiesScriptCode);
            }
        }

        function showFallbackPreview(container, scriptCode) {
            container.innerHTML = `
        <div class="alert alert-warning">
            <h6 class="alert-heading">
                <i class="fas fa-exclamation-triangle me-2"></i>${flexyconsentData['previewLimitations']}
            </h6>
            <p>${flexyconsentData['previewCannotBeDisplayed']}</p>
            <div class="bg-light p-3 rounded mt-3">
                <strong>${flexyconsentData['yourGeneratedScript']}:</strong>
                <pre class="mb-0 mt-2" style="white-space: pre-wrap; word-break: break-all;">
                    <code>${escapeHtml(scriptCode)}</code>
                </pre>
            </div>
            <hr>
            <div class="d-flex justify-content-between align-items-center">
                <small class="text-muted">
                    <i class="fas fa-shield-alt me-1"></i>
                    ${flexyconsentData['browserSecurityFeature']}
                </small>
                <button class="btn btn-sm btn-primary" onclick="copyScriptFromPreview()">
                    <i class="fas fa-copy me-1"></i>${flexyconsentData['copyScript']}
                </button>
            </div>
        </div>
    `;
        }

        function getProject() {
            $.ajax({
            url: flexyconsentData.endpoint + 'project/get',
            type: 'POST',
            data: JSON.stringify(
                {
                    email: flexyconsentData.email,
                    apiKey: flexyconsentData.apiKey,
                    project: flexyconsentData.projectId
                }
            ),
            contentType: "application/json; charset=utf-8",
                success: function (response) {
                    if (response.statusCode === 0) {
                        return response.projects || [];
                    } else {
                        throw new Error(response.statusMessage || 'Failed to fetch projects');
                    }
                },
                error: function (error) {
                    console.error('Error fetching projects:', error);
                    return [];
                }
            });
        }
        function getProjects() {
            $.ajax({
                url: flexyconsentData.endpoint + 'project/list',
                type: 'POST',
                data: JSON.stringify({
                    email: flexyconsentData.email,
                    apiKey: flexyconsentData.apiKey,
                }),
                dataType: 'json',
                contentType: 'application/json; charset=utf-8',
                success: function (response) {
                    if (response.statusCode === 0) {
                        return response.projects || [];
                    } else {
                        throw new Error(response.statusMessage || 'Failed to fetch projects');
                    }
                },
                error: function (error) {
                    console.error('Error fetching projects:', error);
                    return [];
                }
            });
        }
    }

    /**
     * Call Functions
     */
    $(function () {
        flexyconsent_init();
        flexyconsent_startPage();
        flexyconsent_userSettingsPage();
        flexyconsent_updateUserSettingsPage();
        flexyconsent_updateEmailPage();
        flexyconsent_deleteAccountPage();
        flexyconsent_dashboardPage();
        flexyconsent_projectSettingsPage();
        flexyconsent_subscriptionPage();
        flexyconsent_paymentPage();
        flexyconsent_cookieManagerPage();
        flexyconsent_consentLogsPage();

        flexyconsentSetTooltips();
    });

    // Helpers
    function flexyconsentResponse($class, message, url, urlText) {
        if (url && urlText) {
            htmlUrl = '<a href ="' + url + '">' + urlText + '</a>';
            message = message.replace('[URL]', htmlUrl);
            message = message.replace('&lt;', '<').replace('&gt;', '>');
        }
        $('#flexyconsent-result').removeClass().addClass('alert ' + $class + '').html(message);
    }
    function flexyconsentResponseTop($class, $message) {
        $('#flexyconsent-result-top').removeClass('d-none').addClass('alert ' + $class + '').html($message);
    }
    function flexyconsentGoPage(page) {
        location.href = flexyconsentData.redirectRoot + page
    }
    function flexyconsentReturnPage(page) {
        return flexyconsentData.redirectRoot + page
    }

    function getParameterByName(name, url = window.location.href) {
        name = name.replace(/[\[\]]/g, '\\$&');
        var regex = new RegExp('[?&]' + name + '(=([^&#]*)|&|#|$)'),
            results = regex.exec(url);
        if (!results) return null;
        if (!results[2]) return '';
        return decodeURIComponent(results[2].replace(/\+/g, ' '));
    }

    function saveOption(key, value) {
        const options = [
            { key: key, value: value },
        ];

        $.ajax({
            url: flexyconsentData.resturl + 'flexyconsent/v1/option',
            type: 'POST',
            beforeSend: function (xhr) {
                xhr.setRequestHeader('X-WP-Nonce', flexyconsentData.nonce);
            },
            data: jQuery.param({ updates: options }),
            contentType: 'application/x-www-form-urlencoded; charset=UTF-8',
            success: function (response) {
                // flexyconsentResponse('alert-success', 'Options saved');
            },
            error: function (error) {
                console.log(error);
                if (error.responseText) {
                    error = error.responseText;
                }
                flexyconsentResponse('alert-danger', error);
            }
        });
    }

    function saveOptions(options) {
        $.ajax({
            url: flexyconsentData.resturl + 'flexyconsent/v1/option',
            type: 'POST',
            beforeSend: function (xhr) {
                xhr.setRequestHeader('X-WP-Nonce', flexyconsentData.nonce);
            },
            data: jQuery.param({ updates: options }),
            contentType: 'application/x-www-form-urlencoded; charset=UTF-8',
            success: function (response) {
                // flexyconsentResponse('alert-success', 'Options saved');
            },
            error: function (error) {
                console.log(error);
                if (error.responseText) {
                    error = error.responseText;
                }
                flexyconsentResponse('alert-danger', error);
            }
        });
    }

    function saveOptionsAndGoPage(options, page) {
        $.ajax({
            url: flexyconsentData.resturl + 'flexyconsent/v1/option',
            type: 'POST',
            beforeSend: function (xhr) {
                xhr.setRequestHeader('X-WP-Nonce', flexyconsentData.nonce);
            },
            data: jQuery.param({ updates: options }),
            contentType: 'application/x-www-form-urlencoded; charset=UTF-8',
            success: function (response) {
                if (page) {
                    flexyconsentGoPage(page);
                }
            },
            error: function (error) {
                console.log(error);
                if (error.responseText) {
                    error = error.responseText;
                }
                flexyconsentResponse('alert-danger', error);
            }
        });
    }


    function isRealEmail() {
        return (flexyconsentData.email || '').includes("@");
    }

    function flexyconsentSetTooltips() {
        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });
    }
}(jQuery));



// Banner copy experiment. The server sends a normalized definition and re-validates
// on save, so nothing here re-implements the field whitelist.
var fcExperimentId = '';
// Default wording and per-language drafts stay independent while the merchant edits content.
var fcBannerTextDraft = {};
var fcBannerTextLocale = '';
function fcBannerTextElements() {
    return {
        language: document.getElementById('cmp_banner_text_language'),
        title: document.getElementById('cmp_banner_title'),
        description: document.getElementById('cmp_banner_description'),
        defaultTitle: document.getElementById('cmp_banner_default_title'),
        defaultDescription: document.getElementById('cmp_banner_default_description'),
        reset: document.getElementById('cmp_banner_text_reset')
    };
}
function fcBannerTextCode(value) {
    return String(value || '').trim().replace(/_/g, '-').toLowerCase();
}
function fcCaptureDefaultBannerText() {
    var el = fcBannerTextElements();
    if (!el.defaultTitle || !el.defaultDescription) return;
    var title = String(el.defaultTitle.value || '').trim();
    var description = String(el.defaultDescription.value || '').trim();
    if (title) fcBannerTextDraft.homeTitle = title; else delete fcBannerTextDraft.homeTitle;
    if (description) fcBannerTextDraft.homeDescription = description; else delete fcBannerTextDraft.homeDescription;
}
function fcCaptureBannerText() {
    var el = fcBannerTextElements();
    if (!fcBannerTextLocale || !el.title || !el.description) return;
    if (!fcBannerTextDraft.translations || typeof fcBannerTextDraft.translations !== 'object'
        || Array.isArray(fcBannerTextDraft.translations)) {
        fcBannerTextDraft.translations = {};
    }
    var target = fcBannerTextDraft.translations[fcBannerTextLocale];
    if (!target || typeof target !== 'object' || Array.isArray(target)) {
        target = fcBannerTextDraft.translations[fcBannerTextLocale] = {};
    }
    var title = String(el.title.value || '').trim();
    var description = String(el.description.value || '').trim();
    if (title) target.homeTitle = title; else delete target.homeTitle;
    if (description) target.homeDescription = description; else delete target.homeDescription;
    if (Object.keys(target).length === 0) delete fcBannerTextDraft.translations[fcBannerTextLocale];
    if (Object.keys(fcBannerTextDraft.translations).length === 0) delete fcBannerTextDraft.translations;
}
function fcRenderBannerText() {
    var el = fcBannerTextElements();
    var target = (fcBannerTextDraft.translations || {})[fcBannerTextLocale] || {};
    if (el.title) {
        el.title.value = typeof target.homeTitle === 'string' ? target.homeTitle : '';
        el.title.disabled = !fcBannerTextLocale;
    }
    if (el.description) {
        el.description.value = typeof target.homeDescription === 'string' ? target.homeDescription : '';
        el.description.disabled = !fcBannerTextLocale;
    }
    if (el.reset) el.reset.disabled = !fcBannerTextLocale;
}
function fcLoadBannerText(bt, availableLanguages) {
    fcBannerTextDraft = bt && typeof bt === 'object' && !Array.isArray(bt)
        ? JSON.parse(JSON.stringify(bt)) : {};
    fcBannerTextLocale = '';
    var el = fcBannerTextElements();
    if (el.defaultTitle) el.defaultTitle.value = typeof fcBannerTextDraft.homeTitle === 'string' ? fcBannerTextDraft.homeTitle : '';
    if (el.defaultDescription) el.defaultDescription.value = typeof fcBannerTextDraft.homeDescription === 'string' ? fcBannerTextDraft.homeDescription : '';
    if (el.language) {
        // Keep the translated language prompt supplied by the server-rendered template.
        while (el.language.options.length > 1) el.language.remove(1);
        var seen = Object.create(null);
        var source = document.getElementById('select_language');
        function append(value, label) {
            var code = fcBannerTextCode(value);
            if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(code) || seen[code]) return;
            seen[code] = true;
            var option = document.createElement('option');
            option.value = code;
            option.textContent = label || code;
            el.language.appendChild(option);
        }
        if (Array.isArray(availableLanguages) && availableLanguages.length) {
            availableLanguages.forEach(function (language) {
                if (typeof language === 'string') append(language, language);
                else if (language) append(language.shortCode || language.code, language.name || language.nativeName);
            });
        } else if (source) {
            Array.prototype.forEach.call(source.options, function (option) {
                append(option.value, option.textContent);
            });
        }
        Object.keys(fcBannerTextDraft.translations || {}).forEach(function (code) { append(code, code); });
        var preferred = fcBannerTextCode(source && source.value);
        fcBannerTextLocale = seen[preferred] ? preferred
            : (el.language.options.length > 1 ? el.language.options[1].value : '');
        el.language.value = fcBannerTextLocale;
        if (!el.language.getAttribute('data-fc-banner-bound')) {
            el.language.setAttribute('data-fc-banner-bound', '1');
            el.language.addEventListener('change', function () {
                fcCaptureBannerText();
                fcBannerTextLocale = fcBannerTextCode(this.value);
                fcRenderBannerText();
            });
        }
    }
    if (el.reset && !el.reset.getAttribute('data-fc-banner-bound')) {
        el.reset.setAttribute('data-fc-banner-bound', '1');
        el.reset.addEventListener('click', function () {
            if (!fcBannerTextLocale) return;
            if (el.title) el.title.value = '';
            if (el.description) el.description.value = '';
            fcCaptureBannerText();
        });
    }
    fcRenderBannerText();
}
function fcCollectBannerText() {
    fcCaptureDefaultBannerText();
    fcCaptureBannerText();
    return JSON.parse(JSON.stringify(fcBannerTextDraft));
}
// End per-language banner wording editor.

function fcLoadExperiment(exp) {
    exp = exp || {};
    var arms = exp.arms || [];
    var b = arms.length > 1 ? arms[1] : null;
    fcExperimentId = exp.id || '';
    jQuery('#experiment_field').val(exp.field === 'homeDescription' ? 'homeDescription' : 'homeTitle');
    jQuery('#experiment_running').prop('checked', exp.status === 'running');
    jQuery('#experiment_value_b').val(b && b.value != null ? b.value : '');
    var pct = b && arms[0] ? Math.round((b.weight * 100) / (b.weight + arms[0].weight)) : 50;
    var nearest = [10, 25, 50].reduce(function (a, c) {
        return Math.abs(c - pct) < Math.abs(a - pct) ? c : a;
    }, 50);
    jQuery('#experiment_weight').val(String(nearest));
}

// §8 results, beside the editor. Without this a merchant can start a test and never
// see its outcome — the editor alone is half a feature.
function fcRenderExperimentReport(box, body, tr) {
    if (!box || !body || !body.arms || !body.arms.length) return;
    var t = function (k, d) { return (tr && tr[k]) || d; };
    var h = '<h6 style="margin-top:14px">' + t('experimentResultsTitle', 'Results') + '</h6>';
    h += '<div style="overflow-x:auto"><table class="table table-sm" style="font-size:.85em"><thead><tr>';
    [t('experimentArm', 'Version'), t('experimentVisitors', 'Visitors'),
     t('experimentDecided', 'Made a choice'), t('experimentCompletion', 'Completion rate')]
        .forEach(function (c) { h += '<th>' + fcEsc(c) + '</th>'; });
    h += '</tr></thead><tbody>';
    body.arms.forEach(function (a) {
        h += '<tr><td>' + fcEsc(a.arm === 'a' ? t('experimentVersionA', 'A (your text)') : t('experimentVersionBShort', 'B'))
          + '</td><td>' + fcEsc(a.clients) + '</td><td>' + fcEsc(a.decided) + '</td><td>'
          // Not enough data is said, not implied by a bare number a merchant reads as a result.
          + fcEsc(a.enoughData ? Math.round(a.completionRate * 100) + '%' : t('experimentNotEnough', 'not enough data yet'))
          + '</td></tr>';
    });
    h += '</tbody></table></div><p class="text-muted" style="font-size:.85em">' + fcEsc(
        body.verdict === 'leader' ? t('experimentLeader', 'One version is ahead.')
        : body.verdict === 'no-difference' ? t('experimentNoDifference', 'No clear difference between the two.')
        : t('experimentCollecting', 'Still collecting — no conclusion yet.')) + '</p>';
    box.innerHTML = h;
}

function fcEsc(v) {
    return String(v === null || v === undefined ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

// PHP localises strings with esc_html; its five entities are decoded before a value is escaped again for
// the page, so an apostrophe in a translation does not show as &#039;.
function fcUnescHtml(v) {
    return String(v === null || v === undefined ? '' : v)
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
        .replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
}

// Response messages 23-25 (closing the account) carry [endDate], [projectNames],
// [serviceNames] and [URL]. The old converter stopped at the first value the response
// lacked, so every language showed the brackets, and it inserted what it did find
// unescaped; the generic "message for this status code" branches filled nothing. The values come from the user/delete response (endDate "yyyy-MM-dd",
// projectNames / serviceNames arrays) and the page link the caller passes. PHP hands
// the template over esc_html'd, so its <br> arrives as &lt;br&gt; and is restored here;
// every value is escaped before it joins the HTML. Tokens are matched exactly and
// case-sensitively, as [dayCount] / [monthCount] / [domain] are, via split/join rather
// than String.replace so a "$&" in a project name is not read as a replacement pattern.
// A value the response does not carry becomes empty: a bracket token never reaches the page.
function fcFillResponseMessage(message, response, url, urlText) {
    if (message === null || message === undefined || message === '') return message;
    var r = response || {};
    var list = function (v) {
        if (!Array.isArray(v)) return fcEsc(v);
        return v.filter(function (x) { return x !== null && x !== undefined && String(x) !== ''; })
            .map(fcEsc).join(', ');
    };
    var href = String(url || '').trim();
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) && !/^https?:\/\//i.test(href)) href = '';
    var values = {
        '[endDate]': fcEsc(r.endDate),
        '[projectNames]': list(r.projectNames),
        '[serviceNames]': list(r.serviceNames),
        '[URL]': href ? '<a href="' + fcEsc(href) + '">' + fcEsc(urlText || href) + '</a>' : fcEsc(urlText)
    };
    var out = String(message).replace(/&lt;br\s*\/?&gt;/g, '<br>');
    Object.keys(values).forEach(function (token) { out = out.split(token).join(values[token]); });
    return out;
}

// Local date parts, not toISOString(): that returns UTC, so east of UTC every boundary
// shifts a day back.
function fcLast30() {
    var pad = function (v) { return String(v).padStart(2, '0'); };
    var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    var end = new Date();
    return { startDate: iso(new Date(end.getTime() - 29 * 24 * 3600 * 1000)), endDate: iso(end) };
}


// The stats API groups by the geo columns and sends them raw: `country` is a lowercase ISO
// 3166-1 alpha-2 code and `state` a lowercase US state code. Printed as they arrive, the table
// read "tr", "us", "ca" — and "ca" is Canada in the country column, California in the state
// column, so two different places looked like one. Countries are named through
// Intl.DisplayNames in the admin's own language; states cannot be (no engine resolves
// subdivisions), so they are a table, in English, as every US-facing tool shows them.
var FC_US_STATES = {
    al: 'Alabama', ak: 'Alaska', az: 'Arizona', ar: 'Arkansas', ca: 'California',
    co: 'Colorado', ct: 'Connecticut', de: 'Delaware', dc: 'District of Columbia',
    fl: 'Florida', ga: 'Georgia', hi: 'Hawaii', id: 'Idaho', il: 'Illinois', in: 'Indiana',
    ia: 'Iowa', ks: 'Kansas', ky: 'Kentucky', la: 'Louisiana', me: 'Maine', md: 'Maryland',
    ma: 'Massachusetts', mi: 'Michigan', mn: 'Minnesota', ms: 'Mississippi', mo: 'Missouri',
    mt: 'Montana', ne: 'Nebraska', nv: 'Nevada', nh: 'New Hampshire', nj: 'New Jersey',
    nm: 'New Mexico', ny: 'New York', nc: 'North Carolina', nd: 'North Dakota', oh: 'Ohio',
    ok: 'Oklahoma', or: 'Oregon', pa: 'Pennsylvania', ri: 'Rhode Island',
    sc: 'South Carolina', sd: 'South Dakota', tn: 'Tennessee', tx: 'Texas', ut: 'Utah',
    vt: 'Vermont', va: 'Virginia', wa: 'Washington', wv: 'West Virginia', wi: 'Wisconsin',
    wy: 'Wyoming', pr: 'Puerto Rico', vi: 'U.S. Virgin Islands', gu: 'Guam',
    as: 'American Samoa', mp: 'Northern Mariana Islands'
};

var fcDisplayNamesCache = null;

function fcUiLocale() {
    var l = '';
    try { l = (document.documentElement && document.documentElement.lang) || ''; } catch (e) { l = ''; }
    if (!l) { try { l = navigator.language || ''; } catch (e) { l = ''; } }
    return l || 'en';
}

function fcCountryName(code) {
    var raw = typeof code === 'string' ? code.replace(/^\s+|\s+$/g, '') : '';
    // Written without a regex quantifier on purpose: PrestaShop renders its copy of this
    // through Smarty, which reads a brace followed by anything but whitespace as a tag.
    if (!/^[A-Za-z][A-Za-z]$/.test(raw)) return raw.toUpperCase();
    var upper = raw.toUpperCase();
    if (fcDisplayNamesCache === null) {
        try { fcDisplayNamesCache = new Intl.DisplayNames([fcUiLocale()], { type: 'region' }); }
        catch (e) {
            try { fcDisplayNamesCache = new Intl.DisplayNames(['en'], { type: 'region' }); }
            catch (e2) { fcDisplayNamesCache = false; }
        }
    }
    if (!fcDisplayNamesCache) return upper;
    try {
        var name = fcDisplayNamesCache.of(upper);
        if (!name || name === upper) return upper;
        // A code Intl cannot place resolves to the same string as "ZZ" ("Unknown Region"), which
        // would sit next to our own "Unknown" row — the visits recorded before the geo columns
        // existed. An unplaceable code stays a code.
        if (upper !== 'ZZ' && name === fcDisplayNamesCache.of('ZZ')) return upper;
        return name;
    } catch (e) { return upper; }
}

function fcStateName(code) {
    var raw = typeof code === 'string' ? code.replace(/^\s+|\s+$/g, '').toLowerCase() : '';
    return FC_US_STATES[raw] || raw.toUpperCase();
}

// §3 consent by region. "Other" and "unknown" stay apart: other is countries the server
// folded because too few visitors came from them, unknown is rows predating the geo
// columns. Merging them would claim we know where those visitors were.
function fcRegionRows(body, t) {
    var rows = [];
    var rate = function (r) {
        var decided = (r.accepts || 0) + (r.rejects || 0) + (r.partials || 0);
        return decided > 0 ? Math.round(100 * (r.accepts || 0) / decided) + '%' : '—';
    };
    var cells = function (r) { return [r.clients || 0, r.accepts || 0, r.rejects || 0, r.partials || 0, rate(r)]; };
    (body.regions || []).forEach(function (r) {
        rows.push({ label: r.country ? fcCountryName(r.country) : '—', cells: cells(r), indent: false });
        (r.states || []).forEach(function (st) {
            var label = st.state === 'other'
                ? t('otherRegions', 'Other') + ' (' + (st.statesFolded || 0) + ')'
                : fcStateName(st.state);
            rows.push({ label: label, cells: cells(st), indent: true });
        });
    });
    if (body.other) rows.push({ label: t('otherRegions', 'Other') + ' (' + (body.other.countries || 0) + ')', cells: cells(body.other), indent: false });
    if (body.unknown) rows.push({ label: t('unknownRegion', 'Unknown'), cells: cells(body.unknown), indent: false });
    return rows;
}

function fcRenderRegions(box, body, tr) {
    if (!box || !body) return;
    var t = function (k, d) { return (tr && tr[k]) || d; };
    var rows = fcRegionRows(body, t);
    if (!rows.length) { box.innerHTML = ''; return; }
    var h = '<h6 style="margin-top:14px">' + fcEsc(t('regionStatsTitle', 'Consent by region')) + '</h6>';
    h += '<div style="overflow-x:auto"><table class="table table-sm" style="font-size:.85em"><thead><tr>';
    [t('country', 'Country'), t('visitors', 'Visitors'), t('columnAccepts', 'Accepts'),
     t('columnRejects', 'Rejects'), t('columnPartials', 'Partial'), t('acceptRate', 'Accept rate')]
        .forEach(function (c, i) {
            h += '<th style="text-align:' + (i ? 'right' : 'left') + '">' + fcEsc(c) + '</th>';
        });
    h += '</tr></thead><tbody>';
    rows.forEach(function (row) {
        h += '<tr><td style="padding-left:' + (row.indent ? '22px' : '8px') + '">' + fcEsc(row.label) + '</td>';
        row.cells.forEach(function (c) {
            h += '<td style="text-align:right;font-variant-numeric:tabular-nums">' + fcEsc(c) + '</td>';
        });
        h += '</tr>';
    });
    h += '</tbody></table></div><p class="text-muted" style="font-size:.85em">'
       + fcEsc(t('regionFoldNote', 'Countries and states with only a few visitors are grouped as "Other", so no single visitor can be identified from this table.'))
       + '</p>';
    box.innerHTML = h;
}

// ─────────────────────────────────────────────── J91 decisions by source
//
// Where each consent decision came from (J86 `source`), for the dashboard's date range:
// the publisher panel's "Decisions by source" card, same columns and order. The backend
// (cmp/data-stats-sources) sends only the sources that had decisions, already in report
// order (banner, preferences, embed, page, automatic, "" last). The automatic GPC opt-out
// is still counted as a reject in every total above; this card only shows it apart.

var fcSourceStatsSeq = 0;

function fcSourceLabel(source, t) {
    switch (source) {
        case 'banner': return t('sourceBanner', 'Banner');
        case 'preferences': return t('sourcePreferences', 'Preferences screen');
        case 'embed': return t('sourceEmbed', 'Blocked video or embed');
        case 'page': return t('sourcePage', "Your site's own link or button");
        case 'automatic': return t('sourceAutomatic', 'Automatic (Global Privacy Control)');
        default: return t('sourceNotRecorded', 'Not recorded');
    }
}

// Rows of the card: label + Decisions | Accepts | Rejects | Partial | Accept rate.
// The rate is accepts over accepts+rejects+partials, rounded; "—" when there are none.
function fcSourceRows(body, t) {
    return ((body && body.sources) || []).map(function (r) {
        var accepts = r.accepts || 0, rejects = r.rejects || 0, partials = r.partials || 0;
        var decided = accepts + rejects + partials;
        return {
            label: fcSourceLabel(r.source, t),
            cells: [r.decisions || 0, accepts, rejects, partials,
                decided > 0 ? Math.round(100 * accepts / decided) + '%' : '—']
        };
    });
}

function fcSourceHeaders(t) {
    return [t('source', 'Source'), t('decisions', 'Decisions'), t('columnAccepts', 'Accepts'),
        t('columnRejects', 'Rejects'), t('columnPartials', 'Partial'), t('acceptRate', 'Accept rate')];
}

function fcRenderSources(box, body, tr) {
    if (!box || !body) return;
    var t = function (k, d) { return (tr && tr[k]) || d; };
    var rows = fcSourceRows(body, t);
    var h = '<h6 style="margin-top:14px">' + fcEsc(t('sourceStatsTitle', 'Decisions by source')) + '</h6>';
    if (!rows.length) {
        box.innerHTML = h + '<p class="text-muted" style="font-size:.85em">'
            + fcEsc(t('sourceStatsNoData', 'No consent decisions in this date range.')) + '</p>';
        return;
    }
    h += '<div style="overflow-x:auto"><table class="table table-sm" style="font-size:.85em"><thead><tr>';
    fcSourceHeaders(t).forEach(function (c, i) {
        h += '<th style="text-align:' + (i ? 'right' : 'left') + '">' + fcEsc(c) + '</th>';
    });
    h += '</tr></thead><tbody>';
    rows.forEach(function (row) {
        h += '<tr><td style="padding-left:8px">' + fcEsc(row.label) + '</td>';
        row.cells.forEach(function (c) {
            h += '<td style="text-align:right;font-variant-numeric:tabular-nums">' + fcEsc(c) + '</td>';
        });
        h += '</tr>';
    });
    h += '</tbody></table></div><p class="text-muted" style="font-size:.85em">'
       + fcEsc(t('sourceStatsNote', 'Each visitor counts once per day, under the source of their last decision that day. "Not recorded" means the decision was made before 24 September 2026 or through an older cached version of the banner.'))
       + '</p>';
    box.innerHTML = h;
}

// ─────────────────────────────────────────────── §10 cookie policy from the real scan
//
// A cookie policy has to say WHICH cookies. A document written from a template says the
// site uses cookies without ever naming one, which is exactly the part a reader needs.
// This renders the section the server composed from the domain's actual scan, so the
// merchant can paste it into their own policy page.
//
// The server refuses to sound confident about a thin or stale scan, and the warning it
// sends is rendered as a warning rather than as body text: a domain never scanned is not
// a domain found to have no cookies, and neither may read as "this site uses no cookies".

// Saved scan snapshots are separate from the editable declaration inventory.
function fcScanDiffDate(value) {
    if (value === null || value === undefined || value === '') return '\u2014';
    var date = new Date(value);
    return isNaN(date.getTime()) ? fcScanDiffValue(value) : date.toLocaleString();
}
function fcScanDiffValue(value) {
    if (value === null || value === undefined || value === '') return '\u2014';
    if (Array.isArray(value)) return value.map(fcScanDiffValue).join(', ');
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
function fcScanDiffHtml(comparison, t) {
    var c = comparison || {}, esc = fcInventoryPublicationEsc;
    function label(key, fallback) { return esc(t(key, fallback)); }
    var reasons = {
        snapshot_not_found: ['scanDiffMissing', 'The selected scan details are no longer available. Refresh the scan list.'],
        different_scope: ['scanDiffScope', 'Choose two scans of the same page URL.'],
        partial_scan: ['scanDiffPartial', 'A partial scan cannot be compared reliably. Choose two complete scans.'],
        incompatible_schema: ['scanDiffSchema', 'These scans contain different detail formats and cannot be compared.']
    };
    if (c.status !== 'available') {
        var reason = reasons[c.reason] || ['scanDiffUnavailable', 'Scan comparison is currently unavailable. Please try again.'];
        return '<p role="status">' + label(reason[0], reason[1]) + '</p>';
    }
    var fields = {
        name: ['scanDiffName', 'Name'], storageType: ['inventoryStorage', 'Storage type'],
        domain: ['scanDiffDomain', 'Domain'], path: ['scanDiffPath', 'Path'], sources: ['scanDiffSources', 'Sources'],
        category: ['inventoryCategories', 'Category'], retentionPeriod: ['scanDiffRetention', 'Declared retention'],
        observedRetention: ['scanDiffObservedRetention', 'Observed retention'], vendor: ['scanDiffVendor', 'Provider']
    };
    function storage(value) {
        var types = { 1: ['inventoryHttpCookie', 'HTTP cookie'], 2: ['inventoryLocalStorage', 'Local Storage'], 3: ['inventorySessionStorage', 'Session Storage'], 4: ['inventoryIndexedDb', 'IndexedDB'], 5: ['inventoryPixel', 'Network request / pixel'], 6: ['inventoryIndexedDb', 'IndexedDB'] };
        var type = types[value];
        return type ? label(type[0], type[1]) : label('inventoryOtherStorage', 'Other storage');
    }
    function value(field, item) { return field === 'storageType' ? storage(item) : esc(fcScanDiffValue(item)); }
    function tracker(item) {
        item = item || {};
        var html = '<details><summary><strong>' + esc(item.name || '\u2014') + '</strong> &middot; ' + storage(item.storageType)
            + ' &middot; ' + esc(fcScanDiffValue(item.domain)) + ' &middot; ' + esc(fcScanDiffValue(item.path)) + '</summary><dl>';
        Object.keys(fields).forEach(function (key) {
            if (key === 'name') return;
            html += '<dt>' + label(fields[key][0], fields[key][1]) + '</dt><dd>' + value(key, item[key]) + '</dd>';
        });
        return html + '</dl></details>';
    }
    var html = '<p>' + label('scanDiffObservationNote', 'Not observed in this scan does not prove that a record was removed. Other pages, timing, or visitor choices can change what a scan sees.') + '</p>';
    [['from', 'scanDiffFrom', 'Earlier scan'], ['to', 'scanDiffTo', 'Later scan']].forEach(function (row) {
        var scan = c[row[0]] || {};
        html += '<p><strong>' + label(row[1], row[2]) + ':</strong> ' + esc(fcScanDiffDate(scan.completedAt || scan.startedAt))
            + ' &middot; ' + esc(fcScanDiffValue(scan.url)) + '</p>';
    });
    [['added', 'scanDiffAdded', 'Newly observed'], ['changed', 'scanDiffChanged', 'Changed'], ['notObserved', 'scanDiffNotObserved', 'Not observed in this scan']].forEach(function (group) {
        var records = Array.isArray(c[group[0]]) ? c[group[0]] : [];
        html += '<section><h4>' + label(group[1], group[2]) + ' (' + records.length + ')</h4>';
        records.forEach(function (item) {
            if (group[0] !== 'changed') { html += tracker(item); return; }
            html += tracker(item.after || item.before) + '<div style="overflow-x:auto"><table class="table data-grid" style="width:100%;text-align:left"><thead><tr><th scope="col">'
                + label('scanDiffField', 'Field') + '</th><th scope="col">' + label('scanDiffBefore', 'Before') + '</th><th scope="col">'
                + label('scanDiffAfter', 'After') + '</th></tr></thead><tbody>';
            Object.keys(item.fields || {}).forEach(function (field) {
                var pair = item.fields[field] || {}, fieldLabel = fields[field] || ['scanDiffField_' + field, field];
                html += '<tr><th scope="row">' + label(fieldLabel[0], fieldLabel[1]) + '</th><td>' + value(field, pair.before) + '</td><td>' + value(field, pair.after) + '</td></tr>';
            });
            html += '</tbody></table></div>';
        });
        html += '</section>';
    });
    var unchanged = typeof c.unchanged === 'number' && isFinite(c.unchanged) && c.unchanged >= 0 ? Math.floor(c.unchanged) : 0;
    return '<div style="overflow-wrap:anywhere">' + html + '<p>' + label('scanDiffUnchanged', 'Unchanged') + ': ' + unchanged + '</p></div>';
}
function fcScanComparisonMount(root, domainId, request, t) {
    if (!root) return null;
    if (root.fcScanComparison && String(root.fcScanComparison.domainId) === String(domainId)) return root.fcScanComparison;
    if (root.fcScanComparison) root.fcScanComparison.dispose();
    var state = { domainId: domainId, scans: [], cursor: null, hasMore: false, busy: false, version: 0, disposed: false };
    function escLabel(key, fallback) { return fcInventoryPublicationEsc(t(key, fallback)); }
    root.innerHTML = '<p>' + escLabel('scanDiffHistoryNote', 'Detailed comparisons are available for new scans. Earlier scan logs are not reconstructed from the current inventory.') + '</p>'
        + '<div style="display:flex;flex-wrap:wrap;gap:12px"><label style="flex:1;min-width:200px">' + escLabel('scanDiffFrom', 'Earlier scan')
        + '<select class="form-control admin__control-select" data-fc-scan-from style="width:100%"></select></label>'
        + '<label style="flex:1;min-width:200px">' + escLabel('scanDiffTo', 'Later scan') + '<select class="form-control admin__control-select" data-fc-scan-to style="width:100%"></select></label></div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0"><button type="button" class="btn btn-primary action-primary" data-fc-scan-compare>'
        + escLabel('scanDiffCompare', 'Compare scans') + '</button><button type="button" class="btn btn-default action-default" data-fc-scan-refresh>'
        + escLabel('scanDiffRefresh', 'Refresh scans') + '</button><button type="button" class="btn btn-default action-default" data-fc-scan-more hidden>'
        + escLabel('scanDiffMore', 'Load more scans') + '</button></div><p data-fc-scan-status role="status"></p><div data-fc-scan-result aria-live="polite"></div>';
    var from = root.querySelector('[data-fc-scan-from]'), to = root.querySelector('[data-fc-scan-to]');
    var compare = root.querySelector('[data-fc-scan-compare]'), refresh = root.querySelector('[data-fc-scan-refresh]'), more = root.querySelector('[data-fc-scan-more]');
    var status = root.querySelector('[data-fc-scan-status]'), result = root.querySelector('[data-fc-scan-result]');
    function active(version) { return !state.disposed && version === state.version; }
    function controls() {
        from.disabled = to.disabled = state.busy || state.scans.length < 2;
        compare.disabled = state.busy || !from.value || !to.value || from.value === to.value;
        refresh.disabled = state.busy || !state.domainId;
        more.disabled = state.busy || !state.hasMore;
        more.hidden = !state.hasMore;
        more.style.display = state.hasMore ? '' : 'none';
    }
    function options() {
        var selectedFrom = from.value, selectedTo = to.value;
        [from, to].forEach(function (select) {
            select.innerHTML = '';
            state.scans.forEach(function (scan) {
                var option = document.createElement('option');
                option.value = String(scan.id);
                option.textContent = fcScanDiffDate(scan.completedAt || scan.startedAt) + ' | ' + fcScanDiffValue(scan.url)
                    + ' | ' + fcScanDiffValue(scan.trackerCount) + ' ' + t('inventoryRecords', 'Records') + ' | '
                    + (scan.status === 'complete' ? t('scanDiffComplete', 'Complete') : t('scanDiffPartialStatus', 'Partial'));
                select.appendChild(option);
            });
        });
        from.value = state.scans.some(function (s) { return String(s.id) === selectedFrom; }) ? selectedFrom : state.scans[1] ? String(state.scans[1].id) : '';
        to.value = state.scans.some(function (s) { return String(s.id) === selectedTo; }) ? selectedTo : state.scans[0] ? String(state.scans[0].id) : '';
    }
    async function load(append) {
        if (state.busy || !state.domainId) return;
        state.busy = true;
        var version = ++state.version;
        if (!append) { state.scans = []; state.cursor = null; state.hasMore = false; from.innerHTML = to.innerHTML = ''; result.innerHTML = ''; }
        status.textContent = t('scanDiffLoading', 'Loading scan details...');
        controls();
        try {
            var payload = { domainId: Number(state.domainId), limit: 20 };
            if (append && state.cursor) payload.beforeId = state.cursor;
            var response = await request(payload);
            if (!active(version)) return;
            if (!response || response.statusCode !== 0 || response.available === false || !Array.isArray(response.snapshots)) throw new Error('unavailable');
            response.snapshots.forEach(function (scan) {
                if (!state.scans.some(function (saved) { return String(saved.id) === String(scan.id); })) state.scans.push(scan);
            });
            state.cursor = response.nextBeforeId || null;
            state.hasMore = response.hasMore === true && !!state.cursor;
            options();
            status.textContent = state.scans.length < 2 ? t('scanDiffNeedTwo', 'Run two complete scans of the same page to compare their details.') : '';
        } catch (error) {
            if (active(version)) status.textContent = t('scanDiffUnavailable', 'Scan comparison is currently unavailable. Please try again.');
        } finally {
            if (active(version)) { state.busy = false; controls(); }
        }
    }
    async function compareScans() {
        if (state.busy || !from.value || !to.value || from.value === to.value) return;
        state.busy = true;
        var version = ++state.version;
        result.innerHTML = '';
        status.textContent = t('scanDiffComparing', 'Comparing scans...');
        controls();
        try {
            var response = await request({ domainId: Number(state.domainId), fromSnapshotId: Number(from.value), toSnapshotId: Number(to.value) });
            if (!active(version)) return;
            if (!response || response.statusCode !== 0 || !response.comparison) throw new Error('unavailable');
            status.textContent = '';
            result.innerHTML = fcScanDiffHtml(response.comparison, t);
        } catch (error) {
            if (active(version)) status.textContent = t('scanDiffUnavailable', 'Scan comparison is currently unavailable. Please try again.');
        } finally {
            if (active(version)) { state.busy = false; controls(); }
        }
    }
    [from, to].forEach(function (select) { select.addEventListener('change', function () { ++state.version; result.innerHTML = ''; status.textContent = ''; controls(); }); });
    compare.addEventListener('click', compareScans);
    refresh.addEventListener('click', function () { load(false); });
    more.addEventListener('click', function () { if (state.hasMore) load(true); });
    state.dispose = function () { state.disposed = true; ++state.version; };
    state.refresh = function () { return load(false); };
    root.fcScanComparison = state;
    load(false);
    return state;
}
// End saved scan comparison.

/*
 * "Cookies ready to delete" / "Removed cookies" (the panel's createUnseenCookiesCard, cmp-flexyconsent-web script.js; the
 * Shopify app's UnseenCookiesCard), over POST cmp/page-cookies-unseen (live since 2026-12-14; the proxy adds the
 * credentials). Ready = cookies on the website's list its scanned pages have not set for a while; the server deletes them
 * itself after `autoDays` days, the merchant can delete them sooner here. Removed = those that left the list in the last
 * year (closed until opened). The card (root) stays hidden while loading, on an error, when the server answers
 * available:false (no tables yet) and when both lists are empty.
 *
 * fcUnseenCookiesMount(root, domainId, request, t, hooks): request(payload) -> Promise of the answer; t(key, fallback) the
 * text; hooks = { confirm(text) -> bool, notify('success' | 'error', text), onDeleted() }. Called again for the same website
 * it reads the lists again and keeps the ticks still ready to delete; for another website it starts afresh, and a late
 * answer for the earlier one is dropped. The delete asks first, then sends ONE request with delete: [ids]; its answer
 * (the server's own `deleted` count and the lists as they stand) is kept even when a read started meanwhile (a table save
 * reads again), and that read is dropped. Everything is written with textContent: names come from scanned websites.
 */
function fcUnseenCookiesMount(root, domainId, request, t, hooks) {
    if (!root) return null;
    var h = hooks || {};
    var state = root.fcUnseen;
    if (state && String(state.domainId) === String(domainId)) {
        state.load();
        return state;
    }
    if (state) state.dispose();
    state = { domainId: domainId, answer: null, ticked: [], busy: false, version: 0, disposed: false };
    root.fcUnseen = state;

    function text(key, fallback, values) {
        var out = String(t(key, fallback) || fallback);
        Object.keys(values || {}).forEach(function (k) { out = out.split('[' + k + ']').join(String(values[k])); });
        return out;
    }
    function el(tag, content, className) {
        var node = document.createElement(tag);
        if (content !== undefined && content !== null) node.textContent = content;
        if (className) node.className = className;
        return node;
    }
    function list(value) { return Array.isArray(value) ? value : []; }
    function date(value) {
        var d = value ? new Date(value) : null;
        if (!d || isNaN(d.getTime())) return '';
        var lang = document.documentElement && document.documentElement.lang;
        try { return d.toLocaleDateString(lang || undefined); } catch (e) { return d.toLocaleDateString(); }
    }
    function storage(value) {
        if (value === undefined || value === null || value === '') return '';
        var types = { 1: ['inventoryHttpCookie', 'HTTP cookie'], 2: ['inventoryLocalStorage', 'Local Storage'], 3: ['inventorySessionStorage', 'Session Storage'], 4: ['inventoryIndexedDb', 'IndexedDB'], 5: ['inventoryPixel', 'Network request / pixel'], 6: ['inventoryIndexedDb', 'IndexedDB'] };
        var type = types[value];
        return type ? text(type[0], type[1]) : text('inventoryOtherStorage', 'Other storage');
    }
    function describe(row) {
        return [storage(row.storageType), row.category, row.vendor].filter(function (x) { return !!x; }).join(' \u00b7 ');
    }
    function active(version) { return !state.disposed && version === state.version; }
    function returnNote() { return text('unseenCookiesReturnNote', 'If a later scan finds a cookie again, it is listed again.'); }

    // The ticks and the busy flag change the boxes and the button in place (the focus stays where it is); render()
    // rebuilds the card for a new answer.
    var view = null;
    function refresh() {
        if (!view) return;
        var count = state.ticked.length;
        view.all.checked = count > 0 && count === view.boxes.length;
        view.all.indeterminate = count > 0 && count < view.boxes.length;
        view.all.disabled = state.busy;
        view.boxes.forEach(function (box) { box.checked = state.ticked.indexOf(box.value) >= 0; box.disabled = state.busy; });
        view.button.textContent = text('cookieBulkDeleteButton', 'Delete selected ([Count])', { Count: count });
        view.button.disabled = state.busy || count === 0;
    }
    function render() {
        view = null;
        root.textContent = '';
        var a = state.answer, ready = list(a && a.ready), removed = list(a && a.removed);
        root.hidden = !a || a.available === false || (!ready.length && !removed.length);
        if (root.hidden) return;
        var body = el('div', null, 'card-body');
        root.appendChild(body);
        var listStyle = function (ul) { ul.style.maxHeight = '360px'; ul.style.overflow = 'auto'; };
        if (ready.length) {
            body.appendChild(el('h3', text('unseenCookiesTitle', 'Cookies ready to delete') + ' (' + ready.length + ')'));
            body.appendChild(el('p', text('unseenCookiesDescription', 'Our scans no longer find these cookies. Delete them here, or they are deleted automatically after [AutoDays] days.',
                { AutoDays: a.autoDays !== undefined && a.autoDays !== null ? a.autoDays : 90 }) + ' ' + returnNote(), 'text-muted'));
            var allLabel = el('label', null, 'd-flex align-items-center fw-semibold mb-2');
            var all = el('input', null, 'form-check-input me-2');
            all.type = 'checkbox';
            all.setAttribute('data-fc-unseen-all', '1');
            all.addEventListener('change', function () {
                state.ticked = all.checked ? ready.map(function (row) { return String(row.id); }) : [];
                refresh();
            });
            allLabel.appendChild(all);
            allLabel.appendChild(el('span', text('cookieBulkSelectAll', 'Select all cookies shown')));
            body.appendChild(allLabel);
            var ul = el('ul', null, 'list-group mb-3');
            ul.setAttribute('data-fc-unseen-ready', '1');
            listStyle(ul);
            var boxes = [];
            ready.forEach(function (row) {
                var id = String(row.id);
                var li = el('li', null, 'list-group-item');
                var label = el('label', null, 'd-flex align-items-start');
                var box = el('input', null, 'form-check-input me-2 flex-shrink-0');
                box.type = 'checkbox';
                box.value = id;
                box.addEventListener('change', function () {
                    state.ticked = state.ticked.filter(function (x) { return x !== id; });
                    if (box.checked) state.ticked.push(id);
                    refresh();
                });
                boxes.push(box);
                label.appendChild(box);
                var span = el('span', null, 'text-break');
                span.appendChild(el('strong', row.name));
                span.appendChild(el('span', describe(row), 'd-block small'));
                span.appendChild(el('span', text('unseenCookiesLastSeen', 'Last seen: [Date]', { Date: date(row.lastSeen) }), 'd-block small text-muted'));
                label.appendChild(span);
                li.appendChild(label);
                ul.appendChild(li);
            });
            body.appendChild(ul);
            var button = el('button', null, 'btn btn-sm btn-danger');
            button.type = 'button';
            button.setAttribute('data-fc-unseen-delete', '1');
            button.addEventListener('click', remove);
            body.appendChild(button);
            view = { all: all, boxes: boxes, button: button };
            refresh();
        }
        if (removed.length) {
            var details = el('details', null, ready.length ? 'mt-4' : '');
            details.open = !!state.removedOpen;
            details.addEventListener('toggle', function () { state.removedOpen = details.open; });
            details.appendChild(el('summary', text('unseenCookiesRemovedTitle', 'Removed cookies') + ' (' + removed.length + ')', 'h6'));
            details.appendChild(el('p', returnNote(), 'small text-muted mt-2'));
            var rul = el('ul', null, 'list-group');
            rul.setAttribute('data-fc-unseen-removed', '1');
            listStyle(rul);
            removed.forEach(function (row) {
                var li = el('li', null, 'list-group-item text-break');
                li.appendChild(el('strong', row.name));
                li.appendChild(el('span', describe(row), 'd-block small'));
                li.appendChild(el('span', text('unseenCookiesRemovedItem', 'Removed on [Date]. Not seen on your site since [Seen].',
                    { Date: date(row.removedAt), Seen: date(row.lastSeen) }), 'd-block small text-muted'));
                rul.appendChild(li);
            });
            details.appendChild(rul);
            body.appendChild(details);
        }
    }

    function send(payload) {
        try { return Promise.resolve(request(payload)); } catch (error) { return Promise.reject(error); }
    }
    function answerOf(response) {
        if (!response || response.statusCode !== 0) throw new Error('page-cookies-unseen: ' + (response && response.statusMessage));
        return response;
    }

    function load() {
        var version = ++state.version;
        send({ domainId: Number(state.domainId) }).then(answerOf).then(function (json) {
            if (!active(version)) return;
            state.answer = json;
            // Ticks stay only on rows still ready to delete.
            var ids = list(json.ready).map(function (row) { return String(row.id); });
            state.ticked = state.ticked.filter(function (id) { return ids.indexOf(id) >= 0; });
            render();
        }).catch(function (error) {
            if (!active(version)) return;
            if (typeof console !== 'undefined') console.error('Error loading unseen cookies:', error);
            state.answer = null;
            render();
        });
    }

    function remove() {
        var count = state.ticked.length;
        if (state.busy || !count) return;
        var confirmed = typeof h.confirm === 'function' ? h.confirm(text('cookieBulkDeleteConfirm', 'Delete the selected cookies ([Count])? This cannot be undone.', { Count: count })) : false;
        if (!confirmed || state.busy || state.disposed) return;
        var ids = state.ticked.map(Number);
        ++state.version; // a read still running drops its answer
        state.busy = true;
        refresh();
        send({ domainId: Number(state.domainId), delete: ids }).then(answerOf).then(function (json) {
            if (state.disposed) return;
            ++state.version; // the newest state of the lists: a read started meanwhile is dropped too
            state.busy = false;
            state.answer = json;
            state.ticked = [];
            render();
            // The server's own count: an id it has seen again since is kept, so the ticks may say more.
            if (typeof h.notify === 'function') h.notify('success', text('cookieBulkDeleted', 'Deleted cookies: [Count]', { Count: json.deleted || 0 }));
            if (typeof h.onDeleted === 'function') h.onDeleted();
        }).catch(function (error) {
            if (state.disposed) return;
            if (typeof console !== 'undefined') console.error('Error deleting unseen cookies:', error);
            state.busy = false;
            refresh();
            if (typeof h.notify === 'function') h.notify('error', text('cookieBulkDeleteError', 'The selected cookies could not be deleted. Nothing was changed.'));
        });
    }

    state.load = load;
    state.dispose = function () { state.disposed = true; ++state.version; };
    root.textContent = '';
    root.hidden = true;
    load();
    return state;
}
// End unseen cookies.

// Publication status is server evidence; counts alone never imply synchronization.
function fcInventoryPublicationEsc(value) {
    return String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
}
function fcInventoryPublicationHtml(publication, t) {
    var p = publication || {}, esc = fcInventoryPublicationEsc;
    function label(key, fallback) { return esc(t(key, fallback)); }
    function count(value) {
        return typeof value === 'number' && isFinite(value) && value >= 0 ? String(Math.floor(value)) : '&mdash;';
    }
    function date(value) {
        if (value === undefined || value === null || value === '') return label('inventoryNotVerified', 'Not verified');
        var parsed = new Date(value);
        return esc(isNaN(parsed.getTime()) ? value : parsed.toLocaleString());
    }
    var state = p.status === 'synchronized' ? 'synchronized' : p.status === 'pending' ? 'pending' : 'unknown';
    var title = state === 'synchronized' ? label('inventorySynchronized', 'Synchronized')
        : state === 'pending' ? label('inventoryPending', 'Publication pending') : label('inventoryUnknown', 'Not verified');
    var note = state === 'synchronized' ? label('inventoryCurrent', 'The saved inventory matches the verified published declaration.')
        : state === 'pending' && p.reason === 'awaiting_generation' ? label('inventoryAwaitingGeneration', 'Saved changes are awaiting declaration generation.')
        : state === 'pending' ? label('inventoryAwaitingDelivery', 'The declaration is awaiting publication verification.')
        : label('inventoryUnavailable', 'Publication could not be verified. Refresh to check again.');
    var summaries = [p.current, p.generated, p.published];
    var html = '<div class="fc-inventory-publication" data-publication-status="' + state + '">'
        + '<p role="status"><strong>' + title + '</strong> &mdash; ' + note + '</p>'
        + '<p>' + label('inventoryRecordNote', 'Counts include declared cookies, storage entries, and network requests. They do not count cookies set in a visitor browser.') + '</p>'
        + '<div style="overflow-x:auto"><table class="table data-grid" style="width:100%;text-align:left"><thead><tr><th scope="col">'
        + label('inventoryRecords', 'Records') + '</th><th scope="col">' + label('inventorySaved', 'Saved inventory')
        + '</th><th scope="col">' + label('inventoryGenerated', 'Generated declaration') + '</th><th scope="col">'
        + label('inventoryPublished', 'Verified published declaration') + '</th></tr></thead><tbody>';
    [['total', 'inventoryTotal', 'Total'], ['system', 'inventorySystem', 'System'], ['custom', 'inventoryCustom', 'Custom']].forEach(function (row) {
        html += '<tr><th scope="row">' + label(row[1], row[2]) + '</th>';
        summaries.forEach(function (summary) { html += '<td>' + count(summary && summary[row[0]]) + '</td>'; });
        html += '</tr>';
    });
    html += '</tbody></table></div><details><summary>' + label('inventoryBreakdown', 'Category and storage breakdown') + '</summary>';
    [['byCategory', 'inventoryCategories', 'Category'], ['byStorageType', 'inventoryStorage', 'Storage type']].forEach(function (dimension) {
        var keys = Object.create(null);
        summaries.forEach(function (summary) { Object.keys(summary && summary[dimension[0]] || {}).forEach(function (key) { keys[key] = true; }); });
        html += '<h4>' + label(dimension[1], dimension[2]) + '</h4><div style="overflow-x:auto"><table class="table data-grid" style="width:100%;text-align:left"><thead><tr><th scope="col">'
            + label(dimension[1], dimension[2]) + '</th><th scope="col">' + label('inventorySaved', 'Saved inventory')
            + '</th><th scope="col">' + label('inventoryGenerated', 'Generated declaration') + '</th><th scope="col">'
            + label('inventoryPublished', 'Verified published declaration') + '</th></tr></thead><tbody>';
        Object.keys(keys).sort().forEach(function (key) {
            var storage = { '1': ['inventoryHttpCookie', 'HTTP cookie'], '2': ['inventoryLocalStorage', 'Local Storage'], '3': ['inventorySessionStorage', 'Session Storage'], '4': ['inventoryIndexedDb', 'IndexedDB'], '5': ['inventoryPixel', 'Network request / pixel'], '6': ['inventoryIndexedDb', 'IndexedDB'] };
            var text = dimension[0] === 'byCategory' ? label('inventoryCategory' + key, key)
                : storage[key] ? label(storage[key][0], storage[key][1]) : label('inventoryOtherStorage', 'Other storage');
            html += '<tr><th scope="row">' + text + '</th>';
            summaries.forEach(function (summary) { html += '<td>' + (summary ? count((summary[dimension[0]] || {})[key] || 0) : '&mdash;') + '</td>'; });
            html += '</tr>';
        });
        html += '</tbody></table></div>';
    });
    html += '</details><p>' + label('inventoryGeneratedAt', 'Declaration generated') + ': ' + date(p.generated && p.generated.generatedAt)
        + '<br>' + label('inventoryVerifiedAt', 'Publication verified') + ': ' + date(p.published && p.published.verifiedAt) + '</p></div>';
    return html;
}
// End publication status renderer.

function fcPolicyEsc(v) {
    return String(v === null || v === undefined ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Escaping keeps a value inside the attribute, but href="javascript:..." is still a
// javascript: URL once escaped. Only http and https reach an href; anything else drops
// the link and keeps the provider name, which is the part that carries meaning.
function fcPolicyHref(url) {
    var u = String(url || '').trim();
    return /^https?:\/\//i.test(u) ? u : '';
}

function fcPolicySectionHtml(policy, t) {
    if (!policy) return '';
    var f = policy.freshness || {};
    var html = '<h2>' + fcPolicyEsc(t('policyTrackersHeading', 'Cookies and trackers on this site')) + '</h2>';

    if (f.note) {
        var warn = (f.state === 'never' || f.state === 'stale' || f.state === 'empty');
        html += '<p style="' + (warn ? 'padding:8px;border-left:3px solid #b8860b;background:#fdf6e3;' : '')
            + 'font-size:.95em;">' + fcPolicyEsc(f.note) + '</p>';
    }

    var sections = policy.sections || [];
    for (var i = 0; i < sections.length; i++) {
        var s = sections[i];
        html += '<h3>' + fcPolicyEsc(t('policyCategory_' + s.category, s.category)) + '</h3>';
        html += '<p>' + fcPolicyEsc(s.purpose) + '</p>';
        html += '<p><em>' + fcPolicyEsc(s.consentRequired
            ? t('policyConsentRequired', 'These run only after you agree.')
            : t('policyNoConsentRequired', 'These run without asking, because the site cannot work without them.'))
            + '</em></p>';
        html += '<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:.9em;">'
            + '<thead><tr>'
            + '<th align="left">' + fcPolicyEsc(t('policyColName', 'Name')) + '</th>'
            + '<th align="left">' + fcPolicyEsc(t('policyColProvider', 'Provider')) + '</th>'
            + '<th align="left">' + fcPolicyEsc(t('policyColPurpose', 'Purpose')) + '</th>'
            + '<th align="left">' + fcPolicyEsc(t('policyColStorage', 'Type')) + '</th>'
            + '<th align="left">' + fcPolicyEsc(t('policyColRetention', 'Retention')) + '</th>'
            + '</tr></thead><tbody>';
        var rows = s.trackers || [];
        for (var j = 0; j < rows.length; j++) {
            var r = rows[j];
            var provider = fcPolicyEsc(r.provider);
            var href = fcPolicyHref(r.providerPrivacyUrl);
            if (href)
                provider += ' (<a href="' + fcPolicyEsc(href) + '" rel="noopener noreferrer">'
                    + fcPolicyEsc(t('policyProviderPolicy', 'privacy policy')) + '</a>)';
            var name = fcPolicyEsc(r.name);
            // Worth flagging: a visitor cannot inspect or clear these from the page.
            if (r.httpOnly)
                name += ' <small>' + fcPolicyEsc(t('policyHttpOnly', '(server-set)')) + '</small>';
            html += '<tr><td>' + name + '</td><td>' + provider + '</td><td>' + fcPolicyEsc(r.purpose)
                + '</td><td>' + fcPolicyEsc(r.storage) + '</td><td>' + fcPolicyEsc(r.retention) + '</td></tr>';
        }
        html += '</tbody></table>';
    }

    // The store covers the names it has been run over, not every tracker on every site.
    // A merchant told nothing publishes a half-translated document believing it finished.
    var lg = policy.language;
    if (lg && lg.note && lg.fellBackToSiteText > 0)
        html += '<p style="font-size:.85em;color:#555;">' + fcPolicyEsc(lg.note) + '</p>';

    if (policy.disclaimer)
        html += '<p style="font-size:.85em;color:#555;margin-top:16px;">' + fcPolicyEsc(policy.disclaimer) + '</p>';
    return html;
}

function fcPolicyCopy(html, btn, t) {
    // Copied as HTML so the tables survive the paste into a policy editor. The plain-text
    // fallback keeps the words when the clipboard refuses the rich flavour.
    var done = function () {
        if (!btn) return;
        var was = btn.textContent;
        btn.textContent = t('policyCopied', 'Copied');
        setTimeout(function () { btn.textContent = was; }, 1500);
    };
    try {
        if (navigator.clipboard && window.ClipboardItem) {
            navigator.clipboard.write([new ClipboardItem({
                'text/html': new Blob([html], { type: 'text/html' }),
                'text/plain': new Blob([html], { type: 'text/plain' })
            })]).then(done, function () { fcPolicyCopyPlain(html, done); });
            return;
        }
    } catch (e) { /* fall through to the plain path */ }
    fcPolicyCopyPlain(html, done);
}

function fcPolicyCopyPlain(html, done) {
    var ta = document.createElement('textarea');
    ta.value = html;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* nothing to report */ }
    document.body.removeChild(ta);
}

function fcPolicyT(key, fallback) {
    // Category headings are per-category keys the localized set may not carry; the server
    // sends the category name itself as the fallback, which is already readable.
    return (flexyconsentData && flexyconsentData[key]) || fallback;
}

function fcPolicyStatus(text) {
    var el = document.getElementById('fc_policy_status');
    if (el) el.textContent = text || '';
}

function fcPolicyInit(domainId) {
    var buildBtn = document.getElementById('fc_policy_build');
    var copyBtn = document.getElementById('fc_policy_copy');
    var out = document.getElementById('fc_policy_out');
    // The Documents page opens on the cookie policy of the website on screen.
    var docsLink = document.getElementById('fc_policy_docs_link');
    if (docsLink && domainId) {
        var docsBase = docsLink.getAttribute('data-fc-base') || docsLink.getAttribute('href');
        docsLink.setAttribute('href', docsBase + '&id=' + encodeURIComponent(domainId));
    }
    if (!buildBtn || !out) return;
    // Rebound whenever the domain changes, so the button always asks about the domain
    // currently on screen rather than the one it was first wired to.
    buildBtn.onclick = function () {
        if (!domainId) { fcPolicyStatus(fcPolicyT('policyNoDomain', 'Waiting for the domain to load.')); return; }
        fcPolicyStatus(fcPolicyT('policyBuilding', 'Building…'));
        jQuery.ajax({
            url: flexyconsentData.endpoint + 'cmp/cookie-policy',
            type: 'POST',
            data: JSON.stringify({ email: flexyconsentData.email, domainId: parseInt(domainId), lang: '' }),
            contentType: 'application/json; charset=utf-8',
            success: function (resp) {
                if (!resp || resp.statusCode !== 0 || !resp.policy) {
                    fcPolicyStatus((resp && resp.statusMessage) || fcPolicyT('policyFailed', 'Could not build the text. Try again.'));
                    return;
                }
                fcPolicyStatus('');
                out.innerHTML = fcPolicySectionHtml(resp.policy, fcPolicyT);
                out.style.display = '';
                if (copyBtn) {
                    copyBtn.style.display = '';
                    copyBtn.onclick = function () { fcPolicyCopy(out.innerHTML, copyBtn, fcPolicyT); };
                }
            },
            error: function () {
                fcPolicyStatus(fcPolicyT('policyFailed', 'Could not build the text. Try again.'));
            }
        });
    };
}

// ─────────────────────────────────────────────── §9 privacy requests
//
// A visitor writes to the site asking what is held about them, or asking for it to be
// deleted. The site owner is the data controller and owes the answer; this is how we help
// them give it. The visitor's key is the only way in — we hold no name, e-mail or address
// to search by.
//
// The three calls stay separate rather than one call with a mode flag: lookup is safe to
// repeat, export hands out personal data, and erase cannot be undone.

function fcBindPrivacyLookup() {
    var btn = document.getElementById('privacy_lookup_btn');
    if (!btn || btn.dataset.fcBound) return;
    btn.dataset.fcBound = '1';
    btn.addEventListener('click', fcPrivacyLookup);
    var input = document.getElementById('privacy_client_key');
    if (input) {
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); fcPrivacyLookup(); }
        });
    }
}

// Set by the Consent Logs screen (J258): reloads the log once a record is erased.
var fcPrivacyAfterErase = null;

// A Consent Logs row's last cell: a "Look up" for a row whose client id is a visitor key
// (64 x [a-z0-9]); empty otherwise. The label is the tool's own button text (already translated).
function fcPrivacyLookupCell(clientId) {
    var td = document.createElement('td');
    td.className = 'text-end';
    var key = clientId == null ? '' : String(clientId);
    if (/^[a-z0-9]{64}$/.test(key)) {
        var tool = document.getElementById('privacy_lookup_btn');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'button button-small text-nowrap fc-privacy-row-lookup';
        btn.textContent = (tool && tool.textContent.trim()) || 'Look up';
        btn.addEventListener('click', function () { fcPrivacyLookupKey(key); });
        td.appendChild(btn);
    }
    return td;
}

// The key goes into the tool, the tool scrolls into view and looks it up.
function fcPrivacyLookupKey(key) {
    var input = document.getElementById('privacy_client_key');
    if (!input) return;
    input.value = key;
    var section = document.getElementById('fc_privacy_requests');
    if (section && section.scrollIntoView) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    fcPrivacyLookup();
}

function fcPrivacyT(key, fallback) {
    return (flexyconsentData && flexyconsentData[key]) || fallback;
}

function fcPrivacyMessage(text, kind) {
    var box = document.getElementById('privacy_result');
    if (!box) return;
    box.innerHTML = '';
    var div = document.createElement('div');
    div.className = 'alert ' + (kind || 'alert-secondary') + ' mb-0 py-2';
    div.style.fontSize = '.9rem';
    div.textContent = text;
    box.appendChild(div);
}

function fcPrivacyRow(table, label, value) {
    // A field the server did not send is dropped rather than shown as blank or zero.
    // "We hold no consent records for this visitor" and "the server did not tell us" are
    // different claims, and only one of them is ours to make on screen.
    if (value === null || value === undefined || value === '') return;
    var tr = document.createElement('tr');
    var th = document.createElement('th');
    th.style.width = '45%';
    th.style.fontWeight = '500';
    th.textContent = label;
    var td = document.createElement('td');
    td.textContent = String(value);
    tr.appendChild(th);
    tr.appendChild(td);
    table.appendChild(tr);
}

function fcPrivacyPost(path, clientKey, done, formBeforeId) {
    jQuery.ajax({
        url: flexyconsentData.endpoint + path,
        type: 'POST',
        data: JSON.stringify({
            email: flexyconsentData.email,
            projectId: Number(flexyconsentData.projectId),
            clientKey: clientKey,
            formBeforeId: formBeforeId == null ? undefined : formBeforeId
        }),
        contentType: 'application/json; charset=utf-8',
        success: function (resp) { done(resp); },
        error: function () { done(null); }
    });
}

function fcPrivacyLookup() {
    var input = document.getElementById('privacy_client_key');
    if (!input || !flexyconsentData.projectId) return;
    var key = (input.value || '').trim();
    // Catching a typo here means the owner reads "that is not a key" rather than "no
    // record" — which would read as an answer to the visitor's question when it is not
    // one. The server checks the same pattern; this is a courtesy, not a boundary.
    if (!/^[a-z0-9]{64}$/.test(key)) {
        fcPrivacyMessage(fcPrivacyT('privacyKeyInvalid', 'That does not look like a visitor key. It is 64 characters, letters and digits.'), 'alert-danger');
        return;
    }
    fcPrivacyMessage(fcPrivacyT('privacyLooking', 'Looking…'));
    fcPrivacyPost('cmp/privacy-lookup', key, function (body) {
        if (!body || body.statusCode !== 0) {
            fcPrivacyMessage((body && body.statusMessage) || fcPrivacyT('privacyLookupFailed', 'Could not reach the server. Try again.'), 'alert-danger');
            return;
        }
        if (!body.found) {
            fcPrivacyMessage(fcPrivacyT('privacyNotFound', 'No record for that key on this project.'), 'alert-secondary');
            return;
        }
        fcPrivacyRenderFound(key, body);
    });
}

function fcPrivacyRenderFound(key, body) {
    var box = document.getElementById('privacy_result');
    if (!box) return;
    box.innerHTML = '';

    var table = document.createElement('table');
    table.className = 'table table-sm mb-2';
    table.style.fontSize = '.9rem';
    fcPrivacyRow(table, fcPrivacyT('privacyFirstSeen', 'First seen'), body.firstSeen);
    fcPrivacyRow(table, fcPrivacyT('privacyLastSeen', 'Last seen'), body.lastSeen);
    fcPrivacyRow(table, fcPrivacyT('privacyDomains', 'Domains'), body.domains);
    fcPrivacyRow(table, fcPrivacyT('privacyActivityDays', 'Days with activity'), body.activityDays);
    fcPrivacyRow(table, fcPrivacyT('privacyConsentRecords', 'Consent records'), body.consentRecords);
    fcPrivacyRow(table, (flexyconsentData.formConsentsLabels || {}).records || 'Consent records', body.formConsentRecords);
    box.appendChild(table);

    var exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'btn btn-sm btn-outline-secondary me-2';
    exportBtn.textContent = fcPrivacyT('privacyDownload', 'Download their data (JSON)');
    exportBtn.addEventListener('click', function () { fcPrivacyExport(key); });
    box.appendChild(exportBtn);

    var eraseBtn = document.createElement('button');
    eraseBtn.type = 'button';
    eraseBtn.className = 'btn btn-sm btn-outline-danger';
    eraseBtn.textContent = fcPrivacyT('privacyErase', 'Erase this record');
    eraseBtn.addEventListener('click', function () { fcPrivacyErase(key); });
    box.appendChild(eraseBtn);
}

function fcPrivacyExport(key) {
    window.FlexyFormConsentsModule.collectPrivacyExport(function (cursor) {
        return new Promise(function (resolve) { fcPrivacyPost('cmp/privacy-export', key, resolve, cursor); });
    }).then(function (exportData) {
        // Built and downloaded in the owner's browser. The file never passes through us
        // on the way to the person who asked for it.
        var blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'privacy-export-' + flexyconsentData.projectId + '-' + key.slice(0, 16) + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 0);
    }).catch(function () {
        fcPrivacyMessage(fcPrivacyT('privacyLookupFailed', 'Could not reach the server. Try again.'), 'alert-danger');
    });
}

function fcPrivacyErase(key) {
    var warning = fcPrivacyT('privacyEraseConfirm', "Erase this visitor's record? Their identifier and consent choice are deleted and cannot be recovered. Your daily reports keep their numbers.");
    if (!window.confirm(warning)) return;
    fcPrivacyPost('cmp/privacy-erase', key, function (body) {
        if (!body || body.statusCode !== 0) {
            fcPrivacyMessage((body && body.statusMessage) || fcPrivacyT('privacyEraseFailed', 'Erase failed. Nothing was deleted.'), 'alert-danger');
            return;
        }
        if (!body.found) {
            fcPrivacyMessage(fcPrivacyT('privacyNotFound', 'No record for that key on this project.'), 'alert-secondary');
            return;
        }
        fcPrivacyRenderErased(body.receipt || {});
        var input = document.getElementById('privacy_client_key');
        if (input) input.value = '';
        if (typeof fcPrivacyAfterErase === 'function') fcPrivacyAfterErase();
    });
}

function fcPrivacyRenderErased(r) {
    var box = document.getElementById('privacy_result');
    if (!box) return;
    box.innerHTML = '';
    var div = document.createElement('div');
    div.className = 'alert alert-success mb-0 py-2';
    div.style.fontSize = '.9rem';

    var strong = document.createElement('strong');
    strong.textContent = fcPrivacyT('privacyErased', 'Record erased.');
    div.appendChild(strong);

    var deleted = r.rowsDeleted || {};
    var counts = document.createElement('div');
    counts.className = 'mt-1';
    counts.textContent = fcPrivacyT('privacyErasedCounts', 'Consent records deleted: ')
        + (deleted.client_consent || 0) + ' · '
        + fcPrivacyT('privacyStatRowsKept', 'daily rows kept and now anonymous: ')
        + (r.statRowsRetained || 0);
    div.appendChild(counts);

    // Said here rather than left to be discovered: the key is in the visitor's browser
    // and we cannot clear it. An owner who assumes otherwise would see the "erased"
    // visitor reappear and conclude the erasure failed.
    if (r.visitorMayReturn) {
        var note = document.createElement('div');
        note.className = 'mt-2 text-muted';
        note.style.fontSize = '.85rem';
        note.textContent = fcPrivacyT('privacyVisitorMayReturn', r.visitorMayReturn);
        div.appendChild(note);
    }
    box.appendChild(div);
}

function fcLoadRegionStats(startDate, endDate) {
    var box = document.getElementById('fc_region_stats');
    if (!box || !flexyconsentData.projectId) return;
    jQuery.ajax({
        url: flexyconsentData.endpoint + 'cmp/data-stats-regions',
        type: 'POST',
        data: JSON.stringify({ email: flexyconsentData.email, apiKey: flexyconsentData.apiKey,
            projectId: Number(flexyconsentData.projectId), startDate: startDate, endDate: endDate }),
        contentType: "application/json; charset=utf-8",
        // Secondary content: a failure hides the table rather than emptying the dashboard.
        success: function (resp) { if (resp && resp.statusCode === 0) fcRenderRegions(box, resp, flexyconsentData); }
    });
}

// "Consent over time" — the panel's trend card (accept rate + decisions per day + table), drawn by the shared
// js/fc-consent-trend.js from cmp/data-stats for the range on screen (capability audit 2026-10-22). A newer range
// supersedes an answer still in flight; a failure leaves the card out.
var fcTrendSeq = 0;
function fcLoadTrend(startDate, endDate) {
    var box = document.getElementById('fc_trend_stats');
    if (!box || !flexyconsentData.projectId || !window.FcConsentTrend) return;
    var mine = ++fcTrendSeq;
    box.innerHTML = '';
    jQuery.ajax({
        url: flexyconsentData.endpoint + 'cmp/data-stats',
        type: 'POST',
        data: JSON.stringify({ projectId: Number(flexyconsentData.projectId), startDate: startDate, endDate: endDate }),
        contentType: "application/json; charset=utf-8",
        success: function (resp) {
            if (mine !== fcTrendSeq || !resp || resp.statusCode !== 0) return;
            window.FcConsentTrend.render(box, resp, { startDate: startDate, endDate: endDate, labels: flexyconsentData, locale: fcUiLocale() });
        }
    });
}

function fcLoadSourceStats(startDate, endDate) {
    var box = document.getElementById('fc_source_stats');
    if (!box || !flexyconsentData.projectId) return;
    // A newer range supersedes an answer still in flight, so the card never
    // shows one range's split under another range's dates.
    var mine = ++fcSourceStatsSeq;
    box.innerHTML = '';
    jQuery.ajax({
        url: flexyconsentData.endpoint + 'cmp/data-stats-sources',
        type: 'POST',
        data: JSON.stringify({ projectId: Number(flexyconsentData.projectId), startDate: startDate, endDate: endDate }),
        contentType: "application/json; charset=utf-8",
        // Secondary content, like the region table: a failure leaves the card out.
        success: function (resp) {
            if (mine !== fcSourceStatsSeq || !resp || resp.statusCode !== 0) return;
            fcRenderSources(box, resp, flexyconsentData);
        }
    });
}

// ─────────────────────────────────────────────── dashboard "Export data"
//
// The publisher panel's exportDashboardData(): the server's own CSV (cmp/export-data-stats) -- one row per visitor-day,
// ProjectId,Date,Client,ConsentState,...,Source,GpcApplied -- for this website's project and the range on screen,
// saved under the server's file name. The proxy passes the file through byte for byte (FC_Rest::serve_file) and sends
// projectId from the stored settings, never 0 (every project of the account). Anything but a CSV answer (the server's
// JSON error, a proxy error, no network) shows the error message.

// The file name of a Content-Disposition header (the panel's parse); ConsentStats.csv when it names none.
function fcExportFilename(disposition) {
    var match = disposition && disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    return match && match[1] ? match[1].replace(/['"]/g, '') : 'ConsentStats.csv';
}

function fcExportDashboardData(startDate, endDate, button, showError) {
    var failed = function () {
        showError((flexyconsentData && flexyconsentData.exportDataFailed) || 'Unable to complete the request. Please try again.');
    };
    if (button) button.disabled = true;
    return fetch(flexyconsentData.endpoint + 'cmp/export-data-stats', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-WP-Nonce': flexyconsentData.nonce },
        body: JSON.stringify({ projectId: Number(flexyconsentData.projectId), startDate: startDate, endDate: endDate })
    }).then(function (response) {
        // text/csv;charset=UTF-8: compared by its start, never as a whole.
        var type = (response.ok && response.headers.get('Content-Type')) || '';
        if (type.toLowerCase().indexOf('text/csv') !== 0) {
            failed();
            return;
        }
        return response.blob().then(function (blob) {
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = fcExportFilename(response.headers.get('Content-Disposition'));
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        });
    }).catch(function (e) {
        console.error('export-data-stats', e);
        failed();
    }).then(function () {
        if (button) button.disabled = false;
    });
}

// "Ad partners on your site" — the publisher panel's card (J234), ported 2026-10-22: the ad / measurement companies the
// website loads (from its scanned declarations) and what its consent settings do with them after a visitor rejects
// (cmp/adtech-findings). Warnings first (IAB TCF off where the banner runs, Consent Mode off) with a link to the
// Consent & Privacy settings. Secondary content: a failure leaves the card out.
var FC_ADTECH_BADGE = { 'iab': ['adtechBadgeIab', 'Follows IAB TCF'], 'consent-mode': ['adtechBadgeConsentMode', 'Supports Consent Mode'],
    'google-ac': ['adtechBadgeGoogleAc', 'Google additional consent'], 'no-signal': ['adtechBadgeUnknown', 'No consent signal'] };
function fcAdTechRegion(code, t) {
    if (code === 'eu') return t('adtechRegionEu', 'European Union / European Economic Area / United Kingdom / Switzerland');
    if (code === 'others') return t('adtechRegionOthers', 'Other countries');
    return fcCountryName(code);
}
function fcRenderAdTech(box, findings, tr, settingsUrl) {
    if (!box || !findings) return;
    var t = function (k, d) { return (tr && tr[k]) || d; };
    var companies = findings.companies || [], warnings = findings.warnings || [];
    var h = '<h6 style="margin-top:14px">' + fcEsc(t('adtechTitle', 'Ad partners on your site')) + '</h6>';
    if (!companies.length) {
        box.innerHTML = h + '<p class="text-muted" style="font-size:.85em">' + fcEsc(t('adtechNone', 'No ad partners found on your website yet. The list fills in after your website is scanned.')) + '</p>';
        return;
    }
    h += '<p class="text-muted" style="font-size:.85em">' + fcEsc(t('adtechIntro', "Ad and measurement services found on your website, and whether they can receive your visitors' consent choices.")) + '</p>';
    warnings.forEach(function (w) {
        var names = (w.companies || []).join(', '), text, fix = true, cls = 'alert alert-warning';
        if (w.kind === 'iab-off') {
            text = t('adtechWarnIabOff', 'These partners follow IAB TCF choices, but IAB TCF is off for visitors in: [regions]. There they are blocked after a visitor rejects, so no non-personalised ads can be shown. Turn on IAB TCF for these regions.')
                .replace('[regions]', (w.regions || []).map(function (r) { return fcAdTechRegion(r, t); }).join(', '));
        } else if (w.kind === 'consent-mode-off') {
            text = t('adtechWarnConsentModeOff', 'These tags on your site support Consent Mode, but Consent Mode v2 is off, so they are blocked until a visitor accepts. Turn on Consent Mode v2 so they can run without cookies until then.');
        } else {
            text = t('adtechInfoNoSignal', "These services cannot receive your visitors' choices, so they stay blocked after a visitor rejects.");
            fix = false; cls = 'text-muted';
        }
        h += '<div class="' + cls + '" style="font-size:.85em">' + fcEsc(text + ' (' + names + ') ')
            + (fix && settingsUrl ? '<a href="' + fcEsc(settingsUrl) + '">' + fcEsc(t('adtechFixLink', 'Open the settings')) + '</a>' : '') + '</div>';
    });
    h += '<div style="overflow-x:auto"><table class="table table-sm" style="font-size:.85em"><tbody>';
    companies.forEach(function (c) {
        var b = FC_ADTECH_BADGE[c.kind], hosts = (c.hosts || []);
        h += '<tr><td style="font-weight:600">' + fcEsc(c.name) + '</td><td>' + (b ? '<span class="badge bg-secondary">' + fcEsc(t(b[0], b[1])) + '</span>' : '')
            + '</td><td class="text-muted" style="overflow-wrap:anywhere">' + fcEsc(hosts.slice(0, 3).join(', ') + (hosts.length > 3 ? ' …' : '')) + '</td></tr>';
    });
    box.innerHTML = h + '</tbody></table></div>';
}
function fcLoadAdTech() {
    var box = document.getElementById('fc_adtech_card');
    if (!box || !flexyconsentData.projectId) return;
    jQuery.ajax({
        url: flexyconsentData.endpoint + 'cmp/adtech-findings',
        type: 'POST',
        data: JSON.stringify({ projectId: Number(flexyconsentData.projectId) }),
        contentType: "application/json; charset=utf-8",
        success: function (resp) {
            if (!resp || resp.statusCode !== 0 || !resp.findings) return;
            fcRenderAdTech(box, resp.findings, flexyconsentData, (flexyconsentData.redirectRoot || '') + 'projectSettingsPage#consent');
        }
    });
}

function fcLoadExperimentReport() {
    var box = document.getElementById('fc_experiment_report');
    if (!box || !flexyconsentData.projectId) return;
    var r = fcLast30();
    jQuery.ajax({
        url: flexyconsentData.endpoint + 'cmp/data-stats-experiment',
        type: 'POST',
        data: JSON.stringify({ email: flexyconsentData.email, apiKey: flexyconsentData.apiKey,
            projectId: Number(flexyconsentData.projectId), startDate: r.startDate, endDate: r.endDate }),
        contentType: "application/json; charset=utf-8",
        success: function (resp) { if (resp && resp.statusCode === 0) fcRenderExperimentReport(box, resp, flexyconsentData); }
    });
}

function fcCollectExperiment() {
    var text = (jQuery('#experiment_value_b').val() || '').trim();
    // No variant text means no test: B would be identical to A.
    if (!text) return {};
    var b = parseInt(jQuery('#experiment_weight').val(), 10) || 50;
    if (!fcExperimentId) fcExperimentId = 'exp-' + Date.now().toString(36);
    return {
        id: fcExperimentId,
        field: jQuery('#experiment_field').val(),
        status: jQuery('#experiment_running').prop('checked') ? 'running' : 'stopped',
        arms: [{ id: 'a', weight: 100 - b, value: null }, { id: 'b', weight: b, value: text }]
    };
}
