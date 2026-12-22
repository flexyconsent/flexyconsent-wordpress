/*
 * FlexyConsent — the Documents page (pages/documentsPage.php): the publisher panel's Document Generator
 * (cmp-flexyconsent-web docs/document-generator-render.md). A Privacy Policy, Terms of Use, Data Processing Agreement
 * or Cookie Policy for one website, filled with the website's company details, in the language chosen.
 *
 * The FlexyConsent server does the work: POST document/render fills the template (the company values escaped, the
 * dates in the document's language, the cookie policy's tracker list) and answers a complete page with its print CSS.
 * This script is the form, the preview, the download and the print button:
 *   - the websites and languages: project-domain/list (as Cookie Manager), the admin's language chosen first;
 *   - the company details: document/getCompany prefills the form for the website chosen;
 *   - Generate: the fields the document needs (the panel's lists), then document/render with the company (the server
 *     saves it first) -> the page in a sandboxed frame (no script runs in it);
 *   - Download HTML: the same render with save:true (the server records the document) -> the file under its name;
 *   - Print / Save as PDF: the browser's print dialog on the rendered page, from a hidden sandboxed frame.
 * Every call goes to this site's proxy (flexyconsentData.endpoint), which adds the account's credentials server-side.
 * Every text goes in as text (textContent), never as markup.
 */
(function (root) {
    'use strict';

    var TYPES = ['privacyPolicy', 'termsOfUse', 'dpa', 'cookiePolicy'];
    // The fields each document needs: the panel's document types (script.js, `fields: [...]`).
    var REQUIRED = {
        privacyPolicy: ['lastUpdated', 'effectiveDate', 'name', 'address', 'country', 'email', 'phone', 'websiteUrl'],
        termsOfUse: ['lastUpdated', 'effectiveDate', 'name', 'serviceName', 'address', 'country', 'email', 'phone',
            'companyRegNo', 'websiteUrl', 'privacyUrl', 'pricingUrl'],
        dpa: ['lastUpdated', 'effectiveDate', 'name', 'legalEntity', 'address', 'country', 'termsUrl'],
        cookiePolicy: ['lastUpdated', 'effectiveDate', 'name', 'address', 'country', 'email', 'websiteUrl']
    };
    // The company the server saves (DocumentCommands.upsertCompany): all twelve are sent, so none is blanked.
    var COMPANY = ['name', 'address', 'country', 'email', 'phone', 'websiteUrl', 'serviceName', 'pricingUrl',
        'privacyUrl', 'termsUrl', 'companyRegNo', 'legalEntity'];
    var DATES = ['lastUpdated', 'effectiveDate'];
    var FIELDS = DATES.concat(COMPANY);
    var URL_FIELDS = { websiteUrl: 1, privacyUrl: 1, termsUrl: 1, pricingUrl: 1 };
    // The language row of English (LanguageDs.V_ENGLISH): the server's template when it has none in the language asked.
    var ENGLISH_LANGUAGE_ID = 2;
    // A WordPress language whose banner code differs.
    var LANGUAGE_ALIASES = { nb: 'no', nn: 'no', tl: 'fil', fil: 'tl', he: 'iw', iw: 'he' };
    var EN = {
        generating: 'Generating...',
        downloading: 'Downloading...',
        generated: 'Document generated successfully.',
        saved: 'Document saved and download started successfully.',
        fixIssues: 'Please fix the following issues:',
        invalidEmail: 'Please enter a valid email address',
        invalidUrl: 'Please enter a valid URL starting with http:// or https://',
        invalidPhone: 'Please enter a valid phone number',
        missingRequired: 'Fill in all required fields marked with *',
        failed: 'Unable to complete the request. Please try again.',
        noWebsites: 'No websites yet. Add one to start collecting consent.'
    };

    // --- the panel's validators (script.js isValidEmail / isValidUrl / isValidPhoneNumber) ---
    function isValidEmail(v) {
        return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v);
    }
    function isValidUrl(v) {
        try {
            var u = new URL(v);
            return u.protocol === 'http:' || u.protocol === 'https:';
        } catch (e) {
            return false;
        }
    }
    // any grouping of the digits (+90 212 555 00 00, +33 1 23 45 67 89), 6 to 15 of them — the panel's rule since 2026-10-23
    function isValidPhone(v) {
        return /^(?=(?:\D*\d){6,15}\D*$)\+?(?:\(\d{1,5}\)[ .\/-]?)?\d+(?:[ .\/-]\d+|[ .\/-]?\(\d{1,5}\)[ .\/-]?\d+)*$/.test(String(v == null ? '' : v).trim());
    }
    function isValidDay(v) {
        return /^\d{4}-\d{2}-\d{2}$/.test(v);
    }

    /**
     * What stands between these values and the document: field -> 'missing' | 'email' | 'url' | 'phone' | 'date'.
     * A field the document needs must be filled; any filled field must be valid (every company field is saved).
     */
    function validate(values, type) {
        var needed = REQUIRED[type] || REQUIRED.privacyPolicy;
        var errors = {};
        FIELDS.forEach(function (f) {
            var v = String(values[f] == null ? '' : values[f]).trim();
            if (!v) {
                if (needed.indexOf(f) >= 0) errors[f] = 'missing';
                return;
            }
            if (f === 'email' && !isValidEmail(v)) errors[f] = 'email';
            else if (URL_FIELDS[f] && !isValidUrl(v)) errors[f] = 'url';
            else if (f === 'phone' && !isValidPhone(v)) errors[f] = 'phone';
            else if (DATES.indexOf(f) >= 0 && !isValidDay(v)) errors[f] = 'date';
        });
        return errors;
    }

    /** The messages for a set of errors, in the panel's order (one line per kind). */
    function errorMessages(errors, t) {
        var kinds = {};
        Object.keys(errors).forEach(function (f) { kinds[errors[f]] = 1; });
        var out = [];
        if (kinds.email) out.push(t('invalidEmail'));
        if (kinds.url) out.push(t('invalidUrl'));
        if (kinds.phone) out.push(t('invalidPhone'));
        if (kinds.missing || kinds.date) out.push(t('missingRequired'));
        return out;
    }

    /** The banner language to start with for an admin language (de_DE -> de, pt_BR -> pt-br); English otherwise. */
    function pickLanguage(codes, locale) {
        var lower = codes.map(function (c) { return String(c).toLowerCase(); });
        var want = String(locale || '').toLowerCase().replace(/_/g, '-');
        var base = want.split('-')[0];
        var tries = [want, base, LANGUAGE_ALIASES[base]];
        for (var i = 0; i < tries.length; i++) {
            var at = tries[i] ? lower.indexOf(tries[i]) : -1;
            if (at >= 0) return codes[at];
        }
        for (var j = 0; j < lower.length; j++) {
            if (base && lower[j].split('-')[0] === base) return codes[j];
        }
        var en = lower.indexOf('en');
        return en >= 0 ? codes[en] : (codes[0] || 'en');
    }

    /** Today as yyyy-MM-dd in the admin's own time zone (toISOString would give UTC's day). */
    function todayIso(d) {
        d = d || new Date();
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }

    function isEnglish(code) {
        return String(code || '').toLowerCase().split('-')[0] === 'en';
    }

    /** Whether the server stood in its English template for the language asked. */
    function inEnglishInstead(rendered, languageCode) {
        if (!rendered) return false;
        if (rendered.usingDefaultLanguage === true) return true;
        // A language the server does not know at all is answered in English without the flag.
        return Number(rendered.languageId) === ENGLISH_LANGUAGE_ID && !isEnglish(languageCode);
    }

    function renderedOk(answer) {
        return !!answer && answer.statusCode === 0 && typeof answer.html === 'string' && answer.html !== '';
    }

    /** The error to show for an answer: the translated failure, with the server's own words when it gave some. */
    function failureText(answer, t) {
        var detail = answer && typeof answer.statusMessage === 'string' ? answer.statusMessage.trim() : '';
        return t('failed') + (detail ? ' (' + detail + ')' : '');
    }

    function init(doc) {
        doc = doc || root.document;
        var page = doc && doc.getElementById('documentsPage');
        if (!page || page.getAttribute('data-fc-bound') === '1') return null;
        page.setAttribute('data-fc-bound', '1');

        var D = root.flexyconsentData || {};
        var L = D.documentsLabels || {};
        var t = function (key) { return L[key] || EN[key] || key; };
        var el = function (id) { return doc.getElementById(id); };
        var domainSel = el('fc_docs_domain');
        var languageSel = el('fc_docs_language');
        var form = el('fc_docs_form');
        var generateBtn = el('fc_docs_generate');
        var downloadBtn = el('fc_docs_download');
        var downloadText = el('fc_docs_download_text');
        var printBtn = el('fc_docs_print');
        var statusEl = el('fc_docs_status');
        var alertEl = el('fc_docs_alert');
        var resultEl = el('fc_docs_result');
        var titleEl = el('fc_docs_result_title');
        var fallbackEl = el('fc_docs_fallback');
        var preview = el('fc_docs_preview');
        var domainNameEl = el('fc_docs_domain_name');
        var generateLabel = generateBtn ? generateBtn.textContent : '';
        var downloadLabel = downloadText ? downloadText.textContent : '';
        var params = new URLSearchParams(root.location ? root.location.search : '');

        var state = { domains: [], ready: false, busy: false, companySeq: 0, request: null, rendered: null, language: '' };

        function post(path, body) {
            return root.fetch(D.endpoint + path, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-WP-Nonce': D.nonce },
                body: JSON.stringify(body)
            }).then(function (r) {
                return r.json().catch(function () { return null; });
            }).catch(function () { return null; });
        }

        function field(f) { return el('fc_doc_' + f); }

        function selectedType() {
            var radios = doc.getElementsByName('fc_doc_type');
            for (var i = 0; i < radios.length; i++) {
                if (radios[i].checked && TYPES.indexOf(radios[i].value) >= 0) return radios[i].value;
            }
            return 'privacyPolicy';
        }

        function typeTitle(type) {
            var label = el('fc_doc_type_label_' + type);
            return label ? label.textContent.trim() : type;
        }

        function status(text, kind) {
            if (!statusEl) return;
            statusEl.textContent = text || '';
            statusEl.className = kind === 'error' ? 'text-danger' : kind === 'success' ? 'text-success' : '';
        }

        function showAlert(lines) {
            if (!alertEl) return;
            while (alertEl.firstChild) alertEl.removeChild(alertEl.firstChild);
            if (!lines || !lines.length) {
                alertEl.classList.add('d-none');
                return;
            }
            if (lines.length === 1) {
                alertEl.appendChild(doc.createTextNode(lines[0]));
            } else {
                var head = doc.createElement('div');
                head.textContent = lines[0];
                alertEl.appendChild(head);
                var ul = doc.createElement('ul');
                ul.className = 'mb-0 ps-4';
                ul.style.listStyle = 'disc'; // WordPress admin takes the bullets off
                lines.slice(1).forEach(function (line) {
                    var li = doc.createElement('li');
                    li.textContent = line;
                    ul.appendChild(li);
                });
                alertEl.appendChild(ul);
            }
            alertEl.classList.remove('d-none');
            if (alertEl.scrollIntoView) alertEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        function markRequired() {
            var needed = REQUIRED[selectedType()];
            FIELDS.forEach(function (f) {
                var star = el('fc_doc_req_' + f);
                var input = field(f);
                var on = needed.indexOf(f) >= 0;
                if (star) star.classList.toggle('d-none', !on);
                if (input) {
                    if (on) input.setAttribute('aria-required', 'true');
                    else input.removeAttribute('aria-required');
                }
            });
        }

        function markErrors(errors) {
            var text = { missing: t('missingRequired'), date: t('missingRequired'), email: t('invalidEmail'),
                url: t('invalidUrl'), phone: t('invalidPhone') };
            FIELDS.forEach(function (f) {
                var input = field(f);
                var feedback = el('fc_doc_err_' + f);
                var kind = errors[f];
                if (input) {
                    input.classList.toggle('is-invalid', !!kind);
                    if (kind) input.setAttribute('aria-invalid', 'true');
                    else input.removeAttribute('aria-invalid');
                }
                if (feedback) feedback.textContent = kind ? text[kind] : '';
            });
        }

        function values() {
            var out = {};
            FIELDS.forEach(function (f) {
                var input = field(f);
                out[f] = input ? String(input.value || '').trim() : '';
            });
            return out;
        }

        function setBusy(on) {
            state.busy = on;
            if (generateBtn) generateBtn.disabled = on || !state.ready;
            if (downloadBtn) downloadBtn.disabled = on;
            if (printBtn) printBtn.disabled = on;
        }

        function hideResult() {
            state.request = null;
            state.rendered = null;
            if (resultEl) resultEl.classList.add('d-none');
            if (fallbackEl) fallbackEl.classList.add('d-none');
            if (preview) preview.srcdoc = '';
        }

        function fitPreview() {
            try {
                var h = preview.contentDocument.documentElement.scrollHeight;
                if (h) preview.style.height = (h + 24) + 'px';
            } catch (e) { /* the frame keeps its minimum height */ }
        }

        function showResult(rendered, request) {
            state.rendered = rendered;
            state.request = request;
            var title = typeTitle(request.documentTypeCode);
            if (titleEl) titleEl.textContent = title;
            if (fallbackEl) fallbackEl.classList.toggle('d-none', !inEnglishInstead(rendered, request.languageCode));
            if (preview) {
                preview.setAttribute('title', title);
                preview.srcdoc = rendered.html;
            }
            if (resultEl) {
                resultEl.classList.remove('d-none');
                if (resultEl.scrollIntoView) resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }

        function fillCompany(company, domainName) {
            COMPANY.forEach(function (f) {
                var input = field(f);
                if (!input) return;
                var v = company && company[f] != null ? String(company[f]) : '';
                // The website's own address until one is saved.
                if (f === 'websiteUrl' && !v && domainName) v = 'https://' + domainName;
                input.value = v;
            });
            markErrors({});
        }

        function onDomain() {
            hideResult();
            showAlert(null);
            status('');
            var id = domainSel ? domainSel.value : '';
            var domain = null;
            state.domains.forEach(function (d) { if (String(d.id) === String(id)) domain = d; });
            if (domainNameEl) domainNameEl.textContent = domain ? domain.domainName : '';
            state.ready = false;
            setBusy(state.busy);
            if (!domain) return Promise.resolve();
            var seq = ++state.companySeq;
            return post('document/getCompany', { projectDomainId: Number(domain.id) }).then(function (answer) {
                if (seq !== state.companySeq) return;
                var known = !!answer && answer.statusCode === 0;
                var company = known && answer.company && typeof answer.company === 'object' ? answer.company : null;
                fillCompany(company, domain.domainName);
                // The saved details did not load: the merchant sees an empty form and is told why.
                if (!known) showAlert([failureText(answer, t)]);
                state.ready = true;
                setBusy(state.busy);
            });
        }

        function loadWebsites() {
            return post('project-domain/list', { projectTypeId: 2, method: 1, languages: true }).then(function (answer) {
                if (!answer || answer.statusCode !== 0) {
                    showAlert([failureText(answer, t)]);
                    return;
                }
                var langs = (answer.languages || []).filter(function (l) { return l && l.shortCode; });
                if (!langs.length) langs = [{ shortCode: 'en', name: 'English' }];
                if (languageSel) {
                    while (languageSel.firstChild) languageSel.removeChild(languageSel.firstChild);
                    langs.forEach(function (l) {
                        var o = doc.createElement('option');
                        o.value = l.shortCode;
                        o.textContent = l.name || l.shortCode;
                        languageSel.appendChild(o);
                    });
                    languageSel.value = pickLanguage(langs.map(function (l) { return l.shortCode; }), D.documentsLocale);
                }
                state.domains = (answer.domains || []).filter(function (d) { return d && !d.deleted && d.id != null; });
                if (domainSel) {
                    while (domainSel.firstChild) domainSel.removeChild(domainSel.firstChild);
                    state.domains.forEach(function (d) {
                        var o = doc.createElement('option');
                        o.value = String(d.id);
                        o.textContent = d.domainName;
                        domainSel.appendChild(o);
                    });
                }
                if (!state.domains.length) {
                    showAlert([t('noWebsites')]);
                    return;
                }
                // Cookie Manager's link opens the website (and the document) chosen there.
                var wanted = params.get('id');
                var first = state.domains.some(function (d) { return String(d.id) === wanted; }) ? wanted : String(state.domains[0].id);
                if (domainSel) domainSel.value = first;
                return onDomain();
            });
        }

        function generate() {
            if (state.busy || !state.ready) return Promise.resolve();
            var type = selectedType();
            var v = values();
            var errors = validate(v, type);
            markErrors(errors);
            if (Object.keys(errors).length) {
                showAlert([t('fixIssues')].concat(errorMessages(errors, t)));
                status('');
                return Promise.resolve();
            }
            showAlert(null);
            var request = {
                projectDomainId: Number(domainSel.value),
                documentTypeCode: type,
                languageCode: languageSel ? languageSel.value : 'en',
                lastUpdated: v.lastUpdated,
                effectiveDate: v.effectiveDate
            };
            var company = {};
            COMPANY.forEach(function (f) { company[f] = v[f]; });
            var body = {};
            Object.keys(request).forEach(function (k) { body[k] = request[k]; });
            body.company = company;
            setBusy(true);
            if (generateBtn) generateBtn.textContent = t('generating');
            status('');
            return post('document/render', body).then(function (answer) {
                if (renderedOk(answer)) {
                    showResult(answer, request);
                    status(t('generated'), 'success');
                } else {
                    showAlert([failureText(answer, t)]);
                }
            }).then(function () {
                if (generateBtn) generateBtn.textContent = generateLabel;
                setBusy(false);
            });
        }

        function saveFile(html, name) {
            var url = root.URL.createObjectURL(new root.Blob([html], { type: 'text/html;charset=utf-8' }));
            var a = doc.createElement('a');
            a.href = url;
            a.download = name || 'document.html';
            doc.body.appendChild(a);
            a.click();
            doc.body.removeChild(a);
            root.setTimeout(function () { root.URL.revokeObjectURL(url); }, 1000);
        }

        // The document as it was generated (type, language, dates on screen then), recorded by the server.
        function download() {
            if (state.busy || !state.request) return Promise.resolve();
            var body = {};
            Object.keys(state.request).forEach(function (k) { body[k] = state.request[k]; });
            body.save = true;
            setBusy(true);
            if (downloadText) downloadText.textContent = t('downloading');
            status('');
            return post('document/render', body).then(function (answer) {
                if (renderedOk(answer)) {
                    state.rendered = answer;
                    saveFile(answer.html, answer.fileName);
                    status(t('saved'), 'success');
                } else {
                    showAlert([failureText(answer, t)]);
                }
            }).then(function () {
                if (downloadText) downloadText.textContent = downloadLabel;
                setBusy(false);
            });
        }

        // The panel's fcPrintRendered: no script of the document runs (sandboxed; modals only, for the dialog). "Save as
        // PDF" there gives a text PDF in every script; the page carries its own print rules.
        function print() {
            var html = state.rendered && state.rendered.html;
            if (!html) return null;
            var frame = doc.createElement('iframe');
            frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
            frame.setAttribute('aria-hidden', 'true');
            frame.setAttribute('tabindex', '-1');
            frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
            var done = function () { if (frame.parentNode) frame.parentNode.removeChild(frame); };
            frame.addEventListener('load', function () {
                try {
                    frame.contentWindow.addEventListener('afterprint', function () { root.setTimeout(done, 0); });
                    frame.contentWindow.focus();
                    frame.contentWindow.print();
                } catch (e) {
                    done();
                    return;
                }
                root.setTimeout(done, 120000);
            }, { once: true });
            frame.srcdoc = html;
            doc.body.appendChild(frame);
            return frame;
        }

        // --- wiring ---
        DATES.forEach(function (f) {
            var input = field(f);
            if (input && !input.value) input.value = todayIso();
        });
        var wantedType = params.get('type');
        if (wantedType && TYPES.indexOf(wantedType) >= 0) {
            var radio = el('fc_doc_type_' + wantedType);
            if (radio) radio.checked = true;
        }
        var radios = doc.getElementsByName('fc_doc_type');
        for (var i = 0; i < radios.length; i++) {
            radios[i].addEventListener('change', function () { markRequired(); hideResult(); });
        }
        markRequired();
        setBusy(false);
        if (preview) preview.addEventListener('load', fitPreview);
        if (languageSel) languageSel.addEventListener('change', hideResult);
        if (domainSel) domainSel.addEventListener('change', onDomain);
        if (form) form.addEventListener('submit', function (e) { e.preventDefault(); generate(); });
        if (downloadBtn) downloadBtn.addEventListener('click', function () { download(); });
        if (printBtn) printBtn.addEventListener('click', function () { print(); });

        var loaded = loadWebsites();
        return { loaded: loaded, generate: generate, download: download, print: print, state: state };
    }

    root.FcDocuments = {
        init: init,
        validate: validate,
        errorMessages: errorMessages,
        pickLanguage: pickLanguage,
        todayIso: todayIso,
        inEnglishInstead: inEnglishInstead,
        REQUIRED: REQUIRED,
        COMPANY: COMPANY
    };

    if (root.document && root.document.getElementById) {
        if (root.document.readyState === 'loading') {
            root.document.addEventListener('DOMContentLoaded', function () { init(root.document); });
        } else {
            init(root.document);
        }
    }
}(typeof window !== 'undefined' ? window : this));
