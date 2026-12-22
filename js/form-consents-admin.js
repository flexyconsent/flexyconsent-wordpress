(function (root) {
  'use strict';
  var serial = 0;
  var DEFAULTS = {
    title: 'Form consents', description: 'Collect separate permissions on contact, newsletter and registration forms.',
    enabled: 'Enable form consent collection', forms: 'Forms', records: 'Consent records', addForm: 'Add form',
    formName: 'Form name', formSelector: 'Form CSS selector', formSelectorHelp: 'Select the form element, for example #newsletter-form or form.contact.',
    purposeName: 'Purpose name', consentText: 'Consent wording', required: 'Required before submission', addPurpose: 'Add purpose',
    remove: 'Remove', edit: 'Edit', save: 'Save', cancel: 'Cancel', deleteForm: 'Delete form',
    deleteConfirm: 'Delete this form? Existing consent records will be preserved.', saved: 'Form settings saved.',
    error: 'Unable to complete the request. Please try again.', loading: 'Loading…', noForms: 'No forms configured yet.',
    noRecords: 'No form consent records yet.', allForms: 'All forms', refresh: 'Refresh', loadMore: 'Load more',
    exportCsv: 'Export loaded records', recordedAt: 'Recorded at', receiptId: 'Receipt ID', formVersion: 'Wording version',
    visitorReference: 'Visitor reference', status: 'Choice', granted: 'Granted', notGranted: 'Not granted',
    viewDetails: 'View receipt', close: 'Close', wordingNote: 'Your consent wording is shown exactly as written. It is not translated automatically.',
    submissionNote: 'Records capture the choices when a form submission starts. Your site handles delivery to the form provider.',
    integration: 'Custom form integration', copy: 'Copy', copied: 'Copied',
    validationError: 'Enter a form name, a valid form selector and a name and wording for every purpose.',
    maxForms: 'You can configure up to 20 forms.', maxPurposes: 'You can add up to 10 purposes per form.',
    showing: 'Showing {count} records', unsaved: 'Save or cancel your changes before leaving this form.',
    configConflict: 'These settings changed in another window. Reload before saving again.', reload: 'Reload settings'
  };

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

  function mount(container, options) {
    if (!container || typeof options.api !== 'function') throw new Error('A container and API adapter are required');
    if (container.__fcFormAdmin) container.__fcFormAdmin.destroy();
    var doc = container.ownerDocument, win = doc.defaultView;
    var prefix = 'fcforms-' + (++serial) + '-';
    var state = { config: { enabled: false, forms: [] }, revision: null, records: [], more: false,
      before: null, filter: '', draft: null, draftIndex: -1, savedConfig: null, busy: false, loading: true, notice: '', error: '', receipt: null };
    var destroyed = false, generation = 0, recordGeneration = 0, editGeneration = 0, lastState = null;
    var strings = options.strings || {};
    var labels = {};
    Object.keys(DEFAULTS).forEach(function (key) { labels[key] = typeof strings[key] === 'string' && strings[key].trim() ? strings[key] : DEFAULTS[key]; });
    function t(key, values) {
      var text = labels[key] || key;
      Object.keys(values || {}).forEach(function (name) { text = text.split('{' + name + '}').join(String(values[name])); });
      return text;
    }
    function el(tag, cls, text) {
      var node = doc.createElement(tag);
      if (cls) node.className = cls;
      if (text != null) node.textContent = String(text);
      return node;
    }
    function button(key, onClick, secondary) {
      var node = el('button', 'fcforms-button' + (secondary ? ' fcforms-button-secondary' : ''), t(key));
      node.type = 'button'; node.disabled = state.busy;
      node.addEventListener('click', onClick);
      return node;
    }
    function clone(value) { return JSON.parse(JSON.stringify(value)); }
    function canonical(value) {
      if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
      if (value && typeof value === 'object') return '{' + Object.keys(value).filter(function (key) { return key !== 'version'; }).sort().map(function (key) { return JSON.stringify(key) + ':' + canonical(value[key]); }).join(',') + '}';
      return JSON.stringify(value);
    }
    function pendingConfig(normalize) {
      var config = clone(state.config);
      if (state.draft) {
        if (normalize && !validate(state.draft)) throw new Error(t('validationError'));
        var draft = clone(state.draft); delete draft.version;
        if (normalize) {
          draft.name = draft.name.trim(); draft.formSelector = draft.formSelector.trim();
          draft.purposes.forEach(function (purpose) { purpose.label = purpose.label.trim(); purpose.text = purpose.text.trim(); });
        }
        if (state.draftIndex >= 0) config.forms[state.draftIndex] = draft; else config.forms.push(draft);
      }
      return config;
    }
    function isDirty() { return !!state.savedConfig && canonical(pendingConfig(false)) !== canonical(state.savedConfig); }
    function notifyState() {
      var next = { dirty: isDirty(), loading: state.loading, saving: state.busy };
      var key = JSON.stringify(next);
      if (key === lastState) return;
      lastState = key;
      if (typeof options.onStateChange === 'function') { try { options.onStateChange(next); } catch (_) {} }
    }
    function changed() {
      editGeneration++; state.notice = ''; notifyState();
      container.querySelectorAll('[data-fcforms-action]').forEach(function (button) { button.disabled = state.busy || !isDirty(); });
    }
    function discard() {
      if (state.busy || state.loading || !state.savedConfig) return false;
      state.config = clone(state.savedConfig); state.draft = null; state.draftIndex = -1;
      state.error = ''; state.notice = ''; editGeneration++; render(); return true;
    }
    function saveAction() { save().catch(function () {}); }

    function id(type) {
      var crypto = win.crypto;
      if (crypto && typeof crypto.randomUUID === 'function') return type + '-' + crypto.randomUUID();
      var bytes = new Uint8Array(16);
      if (!crypto || typeof crypto.getRandomValues !== 'function') throw new Error('Secure randomness is unavailable');
      crypto.getRandomValues(bytes);
      return type + '-' + Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    async function api(command, payload) {
      var result = await options.api(command, payload || {});
      if (!result || result.statusCode !== 0) {
        var error = new Error(result && result.error === 'CONFIG_CONFLICT' ? t('configConflict') : t('error'));
        error.conflict = result && result.error === 'CONFIG_CONFLICT';
        throw error;
      }
      return result;
    }
    function message(error) { return error && error.conflict ? t('configConflict') : t('error'); }
    function validConfig(config) { return config && typeof config.enabled === 'boolean' && Array.isArray(config.forms); }
    async function load() {
      if (state.busy || (isDirty() && !win.confirm(t('unsaved')))) return;
      var current = ++generation;
      state.loading = true; state.error = ''; render();
      try {
        var result = await api('form-consents-config');
        if (destroyed || current !== generation) return;
        if (!validConfig(result.cmpFormConsents)) throw new Error('Malformed configuration');
        state.config = clone(result.cmpFormConsents); state.savedConfig = clone(result.cmpFormConsents); state.revision = result.revision || null;
        state.draft = null; state.draftIndex = -1; state.notice = ''; editGeneration++;
      } catch (error) {
        if (destroyed || current !== generation) return;
        state.error = message(error);
      }
      if (destroyed || current !== generation) return;
      state.loading = false; render();
      if (!state.error) await loadRecords(true);
    }
    async function save() {
      if (state.busy || state.loading || !state.savedConfig) throw new Error(t('error'));
      if (!isDirty()) return clone(state.savedConfig);
      var config;
      try { config = pendingConfig(true); }
      catch (error) { state.error = t('validationError'); render(); throw error; }
      var savedEditGeneration = editGeneration;
      state.busy = true; state.error = ''; state.notice = ''; render();
      try {
        var payload = { cmpFormConsents: config };
        if (state.revision) payload.expectedRevision = state.revision;
        var result = await api('form-consents-save', payload);
        if (destroyed) return;
        if (!validConfig(result.cmpFormConsents)) throw new Error(t('error'));
        state.savedConfig = clone(result.cmpFormConsents); state.revision = result.revision || null;
        if (editGeneration === savedEditGeneration) {
          state.config = clone(result.cmpFormConsents); state.draft = null; state.draftIndex = -1;
        }
        state.notice = t('saved');
        if (typeof options.onSaved === 'function') { try { options.onSaved(clone(state.savedConfig)); } catch (_) {} }
        return clone(state.savedConfig);
      } catch (error) {
        if (!destroyed) state.error = message(error);
        var safeError = new Error(message(error)); safeError.conflict = !!(error && error.conflict);
        throw safeError;
      } finally {
        if (!destroyed) { state.busy = false; render(); }
      }
    }
    async function loadRecords(reset) {
      var current = ++recordGeneration;
      if (reset) { state.records = []; state.before = null; state.more = false; }
      state.recordLoading = true; state.recordError = ''; render();
      var payload = { limit: 40 };
      if (state.filter) payload.formId = state.filter;
      if (!reset && state.before) payload.beforeId = state.before;
      try {
        var result = await api('form-consents-records', payload);
        if (destroyed || current !== recordGeneration) return;
        if (!Array.isArray(result.records)) throw new Error('Malformed record page');
        var seen = new Set(state.records.map(function (r) { return String(r.id); }));
        result.records.forEach(function (record) { if (!seen.has(String(record.id))) { state.records.push(record); seen.add(String(record.id)); } });
        state.more = result.hasMore === true;
        state.before = result.nextBeforeId || null;
      } catch (error) {
        if (!destroyed && current === recordGeneration) state.recordError = message(error);
      } finally {
        if (!destroyed && current === recordGeneration) { state.recordLoading = false; render(); }
      }
    }
    function begin(index) {
      if (state.draft) { state.error = t('unsaved'); render(); return; }
      if (index < 0 && state.config.forms.length >= 20) { state.error = t('maxForms'); render(); return; }
      state.error = ''; state.notice = ''; state.draftIndex = index;
      state.draft = index >= 0 ? clone(state.config.forms[index]) : { id: id('form'), name: '', formSelector: '', purposes: [{ id: id('purpose'), label: '', text: '', required: false }] };
      changed(); render();
      var field = container.querySelector('[data-fcforms-field="name"]');
      if (field) field.focus();
    }
    function field(label, value, onInput, multiline, fieldName) {
      var wrap = el('div', 'fcforms-field'), inputId = prefix + 'field-' + (++serial);
      var caption = el('label', '', t(label)); caption.htmlFor = inputId;
      var input = el(multiline ? 'textarea' : 'input', 'fcforms-input');
      if (!multiline) input.type = 'text';
      input.id = inputId; input.value = value || ''; input.disabled = state.busy;
      input.maxLength = multiline ? 2000 : (label === 'formSelector' ? 500 : 160);
      if (multiline) input.rows = 3;
      if (fieldName) input.dataset.fcformsField = fieldName;
      input.addEventListener('input', function () { onInput(input.value); changed(); });
      wrap.append(caption, input); return wrap;
    }
    function checkbox(label, checked, onChange) {
      var wrap = el('label', 'fcforms-checkbox'), input = el('input'); input.type = 'checkbox';
      input.checked = checked === true; input.disabled = state.busy;
      input.addEventListener('change', function () { onChange(input.checked); changed(); });
      wrap.append(input, el('span', '', t(label))); return wrap;
    }
    function validate(draft) {
      if (!draft.name.trim() || !draft.formSelector.trim() || !draft.purposes.length || draft.purposes.length > 10) return false;
      try { doc.createDocumentFragment().querySelector(draft.formSelector); } catch (_) { return false; }
      return draft.purposes.every(function (purpose) { return purpose.label.trim() && purpose.text.trim() && typeof purpose.required === 'boolean'; });
    }
    function renderEditor(parent) {
      var draft = state.draft, editor = el('section', 'fcforms-card fcforms-editor');
      editor.append(el('h3', '', t(state.draftIndex >= 0 ? 'edit' : 'addForm')));
      var pair = el('div', 'fcforms-grid');
      pair.append(field('formName', draft.name, function (value) { draft.name = value; }, false, 'name'));
      pair.append(field('formSelector', draft.formSelector, function (value) { draft.formSelector = value; }, false, 'selector'));
      editor.append(pair, el('p', 'fcforms-muted', t('formSelectorHelp')));
      draft.purposes.forEach(function (purpose, index) {
        var row = el('section', 'fcforms-purpose'); row.dataset.fcformsPurpose = purpose.id;
        var header = el('div', 'fcforms-toolbar'); header.append(el('h4', '', t('purposeName') + ' ' + (index + 1)));
        if (draft.purposes.length > 1) header.append(button('remove', function () { draft.purposes.splice(index, 1); changed(); render(); }, true));
        row.append(header, field('purposeName', purpose.label, function (value) { purpose.label = value; }, false, 'purpose-label'));
        row.append(field('consentText', purpose.text, function (value) { purpose.text = value; }, true, 'purpose-text'));
        row.append(checkbox('required', purpose.required, function (value) { purpose.required = value; })); editor.append(row);
      });
      var actions = el('div', 'fcforms-toolbar');
      var add = button('addPurpose', function () { if (draft.purposes.length >= 10) return; draft.purposes.push({ id: id('purpose'), label: '', text: '', required: false }); changed(); render(); }, true);
      add.disabled = state.busy || draft.purposes.length >= 10;
      actions.append(add); editor.append(actions, el('p', 'fcforms-warning', t('wordingNote')));
      var footer = el('div', 'fcforms-toolbar');
      if (!options.externalSave) footer.append(button('save', saveAction));
      footer.append(button('cancel', function () { state.draft = null; state.draftIndex = -1; state.error = ''; changed(); render(); }, true));
      editor.append(footer); parent.append(editor);
    }
    function date(value) {
      var parsed = new Date(value);
      if (!Number.isFinite(parsed.getTime())) return String(value || '');
      try { return new Intl.DateTimeFormat(options.locale || undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed); }
      catch (_) { return parsed.toISOString(); }
    }
    function purposeList(record, parent) {
      var purposes = record.snapshot && Array.isArray(record.snapshot.purposes) ? record.snapshot.purposes : [];
      purposes.forEach(function (purpose) {
        var row = el('section', 'fcforms-purpose');
        var granted = record.choices && record.choices[purpose.id] === true;
        row.append(el('h4', '', purpose.label), el('span', 'fcforms-badge' + (granted ? ' fcforms-badge-granted' : ''), t(granted ? 'granted' : 'notGranted')));
        row.append(el('p', 'fcforms-wording', purpose.text)); parent.append(row);
      });
    }
    function renderReceipt(parent) {
      if (!state.receipt) return;
      var record = state.receipt, section = el('section', 'fcforms-card fcforms-receipt'); section.tabIndex = -1;
      var toolbar = el('div', 'fcforms-toolbar'); toolbar.append(el('h3', '', t('viewDetails')), button('close', function () { state.receipt = null; render(); }, true));
      section.append(toolbar);
      [['receiptId', record.receiptId], ['formName', record.formName], ['recordedAt', record.recordedAt], ['formVersion', record.version], ['visitorReference', record.clientKey]].forEach(function (pair) {
        var row = el('p', 'fcforms-metadata'); row.append(el('strong', '', t(pair[0]) + ': '), el('span', '', pair[1])); section.append(row);
      });
      purposeList(record, section); parent.append(section);
    }
    function csvCell(value) {
      var text = String(value == null ? '' : value);
      if (/^[\s\uFEFF]*[=+\-@]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    }
    function exportCsv() {
      var rows = [[t('receiptId'), t('formName'), t('recordedAt'), t('formVersion'), t('visitorReference'), t('purposeName'), t('consentText'), t('status')]];
      state.records.forEach(function (record) {
        var purposes = record.snapshot && Array.isArray(record.snapshot.purposes) ? record.snapshot.purposes : [];
        purposes.forEach(function (purpose) { rows.push([record.receiptId, record.formName, record.recordedAt, record.version, record.clientKey, purpose.label, purpose.text, t(record.choices && record.choices[purpose.id] === true ? 'granted' : 'notGranted')]); });
      });
      var blob = new win.Blob(['\uFEFF' + rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var url = win.URL.createObjectURL(blob), link = el('a'); link.href = url; link.download = 'form-consents-' + options.projectId + '.csv';
      doc.body.append(link); link.click(); link.remove(); win.setTimeout(function () { win.URL.revokeObjectURL(url); }, 1000);
    }
    function renderRecords(parent) {
      var section = el('section', 'fcforms-card fcforms-records'), toolbar = el('div', 'fcforms-toolbar');
      toolbar.append(el('h3', '', t('records')));
      var select = el('select', 'fcforms-input fcforms-filter'); select.setAttribute('aria-label', t('forms'));
      var all = el('option', '', t('allForms')); all.value = ''; select.append(all);
      state.config.forms.forEach(function (form) { var option = el('option', '', form.name); option.value = form.id; select.append(option); });
      select.value = state.filter; select.disabled = state.recordLoading === true;
      select.addEventListener('change', function () { state.filter = select.value; state.receipt = null; loadRecords(true); });
      toolbar.append(select, button('refresh', function () { loadRecords(true); }, true));
      var exportButton = button('exportCsv', exportCsv, true); exportButton.disabled = !state.records.length;
      toolbar.append(exportButton); section.append(toolbar, el('p', 'fcforms-muted', t('submissionNote')));
      if (state.recordError) section.append(el('p', 'fcforms-error', state.recordError));
      if (state.recordLoading) section.append(el('p', 'fcforms-muted', t('loading')));
      if (!state.records.length && !state.recordLoading && !state.recordError) section.append(el('p', 'fcforms-empty', t('noRecords')));
      if (state.records.length) {
        section.append(el('p', 'fcforms-muted', t('showing', { count: state.records.length })));
        var scroll = el('div', 'fcforms-table-wrap'), table = el('table', 'fcforms-table'), head = el('thead'), header = el('tr');
        ['recordedAt', 'formName', 'status', 'receiptId', 'viewDetails'].forEach(function (key) { var th = el('th', '', t(key)); th.scope = 'col'; header.append(th); });
        head.append(header); table.append(head); var body = el('tbody');
        state.records.forEach(function (record) {
          var row = el('tr'), purposes = record.snapshot && Array.isArray(record.snapshot.purposes) ? record.snapshot.purposes : [];
          var choices = purposes.map(function (purpose) { return purpose.label + ': ' + t(record.choices && record.choices[purpose.id] === true ? 'granted' : 'notGranted'); });
          row.append(el('td', '', date(record.recordedAt)), el('td', '', record.formName), el('td', '', choices.join(' · ')), el('td', 'fcforms-monospace', record.receiptId));
          var detail = el('td'); detail.append(button('viewDetails', function () { state.receipt = record; render(); var target = container.querySelector('.fcforms-receipt'); if (target) target.focus(); }, true));
          row.append(detail); body.append(row);
        });
        table.append(body); scroll.append(table); section.append(scroll);
      }
      if (state.more && state.before) {
        var more = button('loadMore', function () { loadRecords(false); }, true); more.disabled = state.recordLoading === true; section.append(more);
      }
      parent.append(section); renderReceipt(parent);
    }
    function integration(parent) {
      if (!options.sdkUrl || !options.publicApiBase) return;
      var section = el('details', 'fcforms-card fcforms-integration'); section.append(el('summary', '', t('integration')));
      var selectors = state.savedConfig && state.savedConfig.enabled ? state.savedConfig.forms.map(function (form) { return form.formSelector; }) : [];
      var selectorJson = JSON.stringify(selectors);
      function attribute(value) {
        return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      }
      var inlineSelectors = selectorJson.replace(/[<>&\u2028\u2029]/g, function (character) {
        return '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0');
      });
      var snippet = '<script>(' + installEarlyFormConsentGate.toString() + ')(' + inlineSelectors + ');</script>\n'
        + '<script src="' + attribute(options.sdkUrl) + '" data-flexy-project="' + Number(options.projectId) + '" data-flexy-api="' + attribute(options.publicApiBase)
        + '" data-flexy-selectors="' + attribute(selectorJson) + '" defer></script>';
      section.append(el('pre', 'fcforms-code', snippet));
      var copyButton = button('copy', async function () {
        try { await win.navigator.clipboard.writeText(snippet); copyButton.textContent = t('copied'); }
        catch (_) { var range = doc.createRange(); range.selectNodeContents(section.querySelector('pre')); var selection = win.getSelection(); selection.removeAllRanges(); selection.addRange(range); }
      }, true);
      section.append(copyButton); parent.append(section);
    }
    function render() {
      if (destroyed) return;
      notifyState();
      var active = doc.activeElement, focus = null;
      if (active && container.contains(active) && active.dataset.fcformsField) {
        var purpose = active.closest('[data-fcforms-purpose]');
        focus = { field: active.dataset.fcformsField, purpose: purpose && purpose.dataset.fcformsPurpose,
          start: active.selectionStart, end: active.selectionEnd };
      }
      container.replaceChildren(); container.classList.add('fcforms-admin'); container.setAttribute('aria-busy', String(state.loading || state.busy));
      container.append(el('h2', '', t('title')), el('p', 'fcforms-muted', t('description')));
      if (state.error) { var error = el('div', 'fcforms-error', state.error); error.setAttribute('role', 'alert'); error.append(button('reload', load, true)); container.append(error); }
      if (state.notice) { var notice = el('p', 'fcforms-success', state.notice); notice.setAttribute('role', 'status'); container.append(notice); }
      if (state.loading) { container.append(el('p', '', t('loading'))); return; }
      if (state.error && !state.revision) return;
      var top = el('section', 'fcforms-card');
      var enabled = checkbox('enabled', state.config.enabled, function (value) {
        state.config.enabled = value; changed(); render();
      });
      top.append(enabled);
      if (!options.externalSave) {
        var settingsActions = el('div', 'fcforms-toolbar');
        var saveButton = button('save', saveAction), discardButton = button('cancel', discard, true);
        saveButton.dataset.fcformsAction = 'save'; discardButton.dataset.fcformsAction = 'discard';
        saveButton.disabled = discardButton.disabled = state.busy || !isDirty();
        settingsActions.append(saveButton, discardButton); top.append(settingsActions);
      }
      container.append(top);
      var formList = el('section', 'fcforms-card'), header = el('div', 'fcforms-toolbar');
      header.append(el('h3', '', t('forms')), button('addForm', function () { begin(-1); })); formList.append(header);
      if (!state.config.forms.length) formList.append(el('p', 'fcforms-empty', t('noForms')));
      state.config.forms.forEach(function (form, index) {
        var row = el('div', 'fcforms-form-row'), copy = el('div');
        copy.append(el('strong', '', form.name), el('code', 'fcforms-selector', form.formSelector)); row.append(copy);
        var actions = el('div', 'fcforms-toolbar');
        actions.append(button('edit', function () { begin(index); }, true), button('deleteForm', function () {
          if (state.draft) { state.error = t('unsaved'); render(); return; }
          if (!win.confirm(t('deleteConfirm'))) return;
          state.config.forms.splice(index, 1); changed(); render();
        }, true)); row.append(actions); formList.append(row);
      });
      container.append(formList); if (state.draft) renderEditor(container); renderRecords(container); integration(container);
      if (focus && !state.busy) {
        var candidates = container.querySelectorAll('[data-fcforms-field]');
        var target = Array.from(candidates).find(function (input) {
          var purpose = input.closest('[data-fcforms-purpose]');
          return input.dataset.fcformsField === focus.field && (purpose && purpose.dataset.fcformsPurpose) === focus.purpose;
        });
        if (target) { target.focus(); if (focus.start != null) target.setSelectionRange(focus.start, focus.end); }
      }
    }
    function onKeydown(event) { if (event.key === 'Enter' && event.target.tagName === 'INPUT' && event.target.type !== 'checkbox') event.preventDefault(); }
    function onBeforeUnload(event) {
      if (!isDirty()) return;
      event.preventDefault(); event.returnValue = '';
    }
    container.addEventListener('keydown', onKeydown);
    win.addEventListener('beforeunload', onBeforeUnload);
    var instance = { reload: load, save: save, discard: discard, isDirty: isDirty, destroy: function () {
      destroyed = true; generation++; recordGeneration++;
      container.removeEventListener('keydown', onKeydown); win.removeEventListener('beforeunload', onBeforeUnload); container.replaceChildren(); container.classList.remove('fcforms-admin'); delete container.__fcFormAdmin;
    } };
    container.__fcFormAdmin = instance;
    load(); return instance;
  }
  root.FlexyFormConsentsAdmin = { mount: mount, defaults: Object.assign({}, DEFAULTS) };
})(typeof window === 'undefined' ? globalThis : window);
