(function () {
// This function is also embedded verbatim before the downloaded SDK. Keep it self-contained.
function installEarlyFormConsentGate(selectors) {
    var old = window.__fcformsGate;
    if (old && old.vendor === 'FlexyConsent' && old.version === 1) {
        if (Array.isArray(selectors)) old.setSelectors(selectors);
        return old;
    }
    var current = [];
    var gate = {
        vendor: 'FlexyConsent', version: 1, ready: null,
        setSelectors: function (values) {
            current = Array.isArray(values) ? values.filter(function (value) {
                return typeof value === 'string' && value.trim() && value.length <= 500;
            }).slice(0, 20) : [];
        }
    };
    gate.setSelectors(selectors);
    document.addEventListener('submit', function (event) {
        var form = event.target;
        if (!form || form.tagName !== 'FORM') return;
        var matches = current.some(function (selector) {
            try { return form.matches(selector); } catch (_) { return false; }
        });
        if (!matches) return;
        var ready = false;
        try { ready = typeof gate.ready === 'function' && gate.ready(form) === true; } catch (_) {}
        if (ready) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        var status = form.querySelector('[data-fc-forms-gate-status]');
        if (!status) {
            status = document.createElement('p');
            status.setAttribute('data-fc-forms-gate-status', '');
            status.setAttribute('role', 'alert');
            form.appendChild(status);
        }
        status.hidden = false;
        status.textContent = /^tr(?:-|$)/i.test(document.documentElement.lang || '')
            ? 'Onay seçenekleri yüklenemedi. Lütfen tekrar deneyin.'
            : 'Consent choices could not be loaded. Please try again.';
        try { form.dispatchEvent(new CustomEvent('fc:form-consent-error', { bubbles: true, detail: { code: 'CONSENT_NOT_READY' } })); } catch (_) {}
    }, true);
    window.__fcformsGate = gate;
    return gate;
}

window.FlexyConsentInstallEarlyGate = installEarlyFormConsentGate;
})();
