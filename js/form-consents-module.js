/* Thin transport and tab adapter for the shared FlexyConsent form editor. */
(function (root, factory) {
    'use strict';
    var api = factory(root);
    root.FlexyFormConsentsModule = api;
    if (typeof define === 'function' && define.amd) define([], function () { return api; });
    else if (typeof module === 'object' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis, function (root) {
    'use strict';
    var COMMANDS = {
        'form-consents-config': 'formConsentsConfig',
        'form-consents-save': 'formConsentsSave',
        'form-consents-records': 'formConsentsRecords'
    };

    function request(options, command, payload) {
        if (!Object.prototype.hasOwnProperty.call(COMMANDS, command)) return Promise.reject(new Error('Unknown form consent command'));
        return new Promise(function (resolve, reject) {
            var xhr = new root.XMLHttpRequest();
            var json = options.transport === 'json';
            var body, url = options.endpoint;
            if (json) {
                url += 'cmp/' + command;
                body = JSON.stringify(Object.assign({}, payload, { projectId: options.projectId }));
            } else {
                var fields = { action: COMMANDS[command], payload: JSON.stringify(payload || {}) };
                if (options.formKey) fields.form_key = options.formKey;
                if (options.ajax) fields.ajax = '1';
                body = Object.keys(fields).map(function (key) { return encodeURIComponent(key) + '=' + encodeURIComponent(fields[key]); }).join('&');
            }
            xhr.open('POST', url, true);
            xhr.timeout = 25000;
            xhr.setRequestHeader('Content-Type', json ? 'application/json; charset=utf-8' : 'application/x-www-form-urlencoded; charset=utf-8');
            if (json && options.nonce) xhr.setRequestHeader('X-WP-Nonce', options.nonce);
            xhr.onload = function () {
                var response;
                try { response = JSON.parse(xhr.responseText); } catch (error) { reject(new Error('Unreadable form consent response')); return; }
                // WordPress wraps a non-2xx upstream response in WP_Error.data.upstream.
                // Retain CONFIG_CONFLICT so the editor can offer a deliberate reload.
                if (response && response.data && response.data.upstream && typeof response.data.upstream.statusCode === 'number') response = response.data.upstream;
                if (response && typeof response.statusCode === 'number') { resolve(response); return; }
                reject(new Error('Form consent request failed'));
            };
            xhr.onerror = xhr.ontimeout = function () { reject(new Error('Form consent request failed')); };
            xhr.send(body);
        });
    }

    async function collectPrivacyExport(post) {
        var complete = null, beforeId = null;
        while (true) {
            var body = await post(beforeId);
            if (!body || body.statusCode !== 0 || !body.found || !body.export || !body.export.record) throw new Error('Privacy export failed');
            var record = body.export.record;
            if (!complete) complete = JSON.parse(JSON.stringify(body.export));
            else {
                if (!Array.isArray(record.formConsents)) throw new Error('Missing receipt page');
                complete.record.formConsents = complete.record.formConsents.concat(record.formConsents);
            }
            if (record.formConsents === undefined && beforeId === null) return complete; // Older API, no form receipts.
            if (!Array.isArray(record.formConsents) || typeof record.formConsentsHasMore !== 'boolean') throw new Error('Incomplete receipt page');
            if (!record.formConsentsHasMore) {
                complete.record.formConsentsHasMore = false;
                complete.record.nextFormBeforeId = null;
                return complete;
            }
            var next = record.nextFormBeforeId;
            if (!Number.isSafeInteger(next) || next <= 0 || (beforeId !== null && next >= beforeId) || record.formConsents.length === 0) throw new Error('Invalid receipt cursor');
            beforeId = next;
        }
    }

    function setup(container, options) {
        if (!container || !options) return null;
        if (container.__fcFormModule) return container.__fcFormModule;
        var doc = container.ownerDocument;
        var pane = doc.querySelector(options.pane);
        var footer = doc.querySelector(options.footer);
        var parentForm = doc.querySelector(options.parentForm);
        var display = footer ? footer.style.getPropertyValue('display') : '';
        var priority = footer ? footer.style.getPropertyPriority('display') : '';
        var mounted = null, active = false;
        function activate(isActive) {
            active = isActive;
            if (footer) {
                footer.hidden = active;
                if (active) footer.style.setProperty('display', 'none', 'important');
                else if (display) footer.style.setProperty('display', display, priority);
                else footer.style.removeProperty('display');
            }
            if (active && !mounted) {
                mounted = root.FlexyFormConsentsAdmin.mount(container, {
                    projectId: options.projectId,
                    strings: options.strings || {},
                    locale: options.locale || 'en',
                    sdkUrl: options.sdkUrl || 'https://flexyconsent.com/d/lts/cmp/js/form-consents.js',
                    publicApiBase: options.publicApiBase || 'https://app1.flexyconsent.com/rest/cmp/',
                    api: function (command, payload) { return request(options, command, payload); }
                });
            }
        }
        function clicked(event) {
            var tab = event.target.closest('[data-tab], [data-toggle="tab"], [data-bs-toggle="tab"]');
            if (tab) activate(tab.matches(options.tab));
        }
        function submitting(event) {
            if (active) { event.preventDefault(); event.stopImmediatePropagation(); }
        }
        doc.addEventListener('click', clicked);
        if (parentForm) parentForm.addEventListener('submit', submitting, true);
        activate(!!(pane && pane.classList.contains('active')));
        container.__fcFormModule = {
            destroy: function () {
                if (mounted) mounted.destroy();
                doc.removeEventListener('click', clicked);
                if (parentForm) parentForm.removeEventListener('submit', submitting, true);
                activate(false);
                delete container.__fcFormModule;
            }
        };
        return container.__fcFormModule;
    }
    return { setup: setup, request: request, collectPrivacyExport: collectPrivacyExport };
}));
