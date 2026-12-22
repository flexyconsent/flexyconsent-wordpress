/*
 * FlexyConsent — "Consent over time": the publisher panel's trend card (script.js renderConsentTrend), as one standalone
 * file the store apps (WordPress, PrestaShop, Magento) ship byte for byte. Capability audit 2026-10-22. The master copy is
 * this file in cmp-flexyconsent-web (src/main/webapp/consent/panel/js/fc-consent-trend.js); each app's test checks its
 * copy against it when both checkouts are present.
 *
 * An accept RATE chart and a decision VOLUME chart — never one chart with a second y-axis — and a table view, so no
 * reading depends on colour alone. A partial accept counts as an accept in the rate (the visitor allowed something); a
 * day with no decisions has no rate (a gap, not 0%). No dependencies: DOM, SVG and Intl only; every text goes in as
 * text (textContent), never as markup.
 *
 * Use: FcConsentTrend.render(container, body, { startDate, endDate, labels, locale })
 *   body   = the answer of POST /rest/cmp/data-stats: { Projects: { <name>: { consentAccepts: { Days: [...] },
 *            consentPartiallyAccepts: {...}, consentRejects: {...} } }, startDate }; the days are summed over every entry
 *   labels = the panel's catalogue keys (trendTitle, trendShowTable, trendShowChart, trendNoDecisions, acceptRate,
 *            trendAcceptRateAria, trendDecisions, trendDecisionsAria, accepts, partiallyAccepts, rejects, date); a missing
 *            key reads its English text
 *   Returns the series it drew (null when the answer holds no day).
 */
(function (root) {
    'use strict';
    var NS = 'http://www.w3.org/2000/svg';
    var COLORS = { a: '#2a78d6', p: '#eb6834', r: '#1baf7a', grid: '#e3e3e0', axis: '#6b6b66', muted: '#616161', surface: '#fff' };
    var EN = {
        trendTitle: 'Consent over time', trendShowTable: 'Show table', trendShowChart: 'Show chart',
        trendNoDecisions: 'No consent decisions were recorded in this period.', acceptRate: 'Accept rate',
        trendAcceptRateAria: 'Accept rate over time', trendDecisions: 'Decisions per day',
        trendDecisionsAria: 'Consent decisions per day', accepts: 'Accepted', partiallyAccepts: 'Partially accepted',
        rejects: 'Rejected', date: 'Date'
    };

    // A YYYY-MM-DD day as a local date: new Date('2026-09-24') is UTC midnight, the previous day west of UTC.
    function parseDay(day) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day || ''));
        return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
    }
    function isoDay(d) {
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }

    /** The decisions per day, summed over every entry of the answer. Pure. */
    function seriesFrom(body, startDate) {
        if (!body || !body.Projects) return null;
        var s = { days: [], accepts: [], partials: [], rejects: [] };
        var add = function (target, metric) {
            ((metric && metric.Days) || []).forEach(function (v, i) { target[i] = (target[i] || 0) + (Number(v) || 0); });
        };
        Object.keys(body.Projects).forEach(function (name) {
            var p = body.Projects[name] || {};
            add(s.accepts, p.consentAccepts);
            add(s.partials, p.consentPartiallyAccepts);
            add(s.rejects, p.consentRejects);
        });
        var n = Math.max(s.accepts.length, s.partials.length, s.rejects.length);
        var first = parseDay(body.startDate || startDate);
        if (!n || !first) return null;
        for (var i = 0; i < n; i++) {
            var d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
            s.days.push(isoDay(d));
        }
        return s;
    }

    /** One row per day: accepts, partials, rejects, total, rate (null on a day with no decisions). Pure. */
    function rowsFrom(series) {
        return series.days.map(function (day, i) {
            var a = series.accepts[i] || 0, p = series.partials[i] || 0, r = series.rejects[i] || 0, total = a + p + r;
            return { day: day, a: a, p: p, r: r, total: total, rate: total > 0 ? (a + p) / total * 100 : null };
        });
    }

    function el(tag, style, text) {
        var e = document.createElement(tag);
        if (style) e.setAttribute('style', style);
        if (text !== undefined) e.textContent = text;
        return e;
    }
    function svgEl(tag, attrs, text) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
        if (text !== undefined) e.textContent = text;
        return e;
    }

    function render(container, body, opts) {
        if (!container) return null;
        opts = opts || {};
        var labels = opts.labels || {};
        var t = function (k) { return labels[k] || EN[k]; };
        var locale = opts.locale || (typeof navigator !== 'undefined' && navigator.language) || 'en';
        var fmt = function (v, o) { try { return new Intl.NumberFormat(locale, o).format(v); } catch (e) { return String(v); } };
        var num = function (v) { return fmt(v); };
        var pct = function (v) { return fmt(v / 100, { style: 'percent', maximumFractionDigits: 0 }); };
        var dateStr = function (day) {
            var d = parseDay(day);
            try { return d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return day; }
        };
        var series = seriesFrom(body, opts.startDate);
        while (container.firstChild) container.removeChild(container.firstChild);
        if (!series) return null;
        var rows = rowsFrom(series);

        // Drawn at the container's own width, so the 11px axis labels stay 11px on a phone and on a wide screen.
        var W = Math.round(Math.max(320, (container.clientWidth || 720) - 32)), H = W >= 600 ? 210 : 170;
        var PAD = { l: 44, r: 14, t: 12, b: 26 }, plotW = W - PAD.l - PAD.r, plotH = H - PAD.t - PAD.b;
        var peak = Math.max.apply(null, [1].concat(rows.map(function (x) { return x.total; })));
        var magnitude = Math.pow(10, Math.floor(Math.log(peak) / Math.LN10));
        var maxTotal = Math.ceil(peak / magnitude) * magnitude;
        if (maxTotal % 2) maxTotal += 1;   // the middle gridline is maxTotal / 2, labelled as a whole number
        var n = rows.length, bandW = Math.max(1, Math.min(28, plotW / n * 0.7)), innerW = plotW - bandW;
        var xOf = function (i) { return PAD.l + bandW / 2 + (n === 1 ? innerW / 2 : i * innerW / (n - 1)); };
        var slotW = n > 1 ? innerW / (n - 1) : plotW;
        var hitL = function (i) { return Math.max(PAD.l, xOf(i) - slotW / 2); };
        var hitR = function (i) { return Math.min(W - PAD.r, xOf(i) + slotW / 2); };
        var tickEvery = Math.max(1, Math.ceil(n / 7));
        var tickFormat = null;
        try { tickFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric' }); } catch (e) { /* DD/MM below */ }
        var tickLabel = function (day) {
            var parts = day.split('-');
            return tickFormat ? tickFormat.format(parseDay(day)) : parts[2] + '/' + parts[1];
        };
        var axisStyle = 'fill:' + COLORS.axis + ';font:11px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
        var addTicks = function (svg) {
            rows.forEach(function (r, i) {
                if (i % tickEvery === 0) svg.appendChild(svgEl('text', { style: axisStyle, x: xOf(i), y: H - 8, 'text-anchor': 'middle' }, tickLabel(r.day)));
            });
        };
        var legend = [['a', t('accepts'), COLORS.a], ['p', t('partiallyAccepts'), COLORS.p], ['r', t('rejects'), COLORS.r]];
        var swatch = function (color) { return el('span', 'display:inline-block;width:10px;height:10px;border-radius:2px;background:' + color); };
        var svgStyle = 'display:block;width:100%;height:auto;overflow:visible';

        var card = el('div', 'display:flex;flex-direction:column;gap:12px;margin-top:14px');
        card.className = 'fc-consent-trend';
        var head = el('div', 'display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap');
        var toggle = el('button', 'background:none;border:0;padding:0;color:' + COLORS.a + ';cursor:pointer;font-size:.9em', t('trendShowTable'));
        toggle.type = 'button';
        head.appendChild(el('h6', 'margin:0', t('trendTitle')));
        head.appendChild(toggle);
        card.appendChild(head);

        if (!rows.some(function (x) { return x.total > 0; })) {
            toggle.hidden = true;
            card.appendChild(el('p', 'margin:0;color:' + COLORS.muted + ';font-size:.85em', t('trendNoDecisions')));
        } else {
            var chart = el('div', 'display:flex;flex-direction:column;gap:20px');

            // Accept rate: one series, so the heading names it instead of a legend.
            var rateBox = el('div');
            rateBox.appendChild(el('div', 'color:' + COLORS.muted + ';font-size:.85em;font-weight:600;margin-bottom:4px', t('acceptRate')));
            var rateSvg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': t('trendAcceptRateAria'), style: svgStyle });
            [0, 25, 50, 75, 100].forEach(function (g) {
                var y = PAD.t + plotH - g / 100 * plotH;
                rateSvg.appendChild(svgEl('line', { stroke: COLORS.grid, 'stroke-width': 1, x1: PAD.l, x2: W - PAD.r, y1: y, y2: y }));
                rateSvg.appendChild(svgEl('text', { style: axisStyle, x: PAD.l - 8, y: y + 4, 'text-anchor': 'end' }, pct(g)));
            });
            // The line breaks across days with no decisions; a lone day between two gaps is a dot.
            var points = rows.map(function (r, i) { return { r: r, x: xOf(i), y: r.rate === null ? null : PAD.t + plotH - r.rate / 100 * plotH }; });
            var segment = [];
            var flush = function () {
                if (segment.length === 1) rateSvg.appendChild(svgEl('circle', { cx: segment[0].x, cy: segment[0].y, r: 2, fill: COLORS.a }));
                else if (segment.length > 1) rateSvg.appendChild(svgEl('polyline', { fill: 'none', stroke: COLORS.a, 'stroke-width': 2,
                    'stroke-linecap': 'round', 'stroke-linejoin': 'round', points: segment.map(function (p) { return p.x + ',' + p.y; }).join(' ') }));
                segment = [];
            };
            points.forEach(function (p) { if (p.y === null) flush(); else segment.push(p); });
            flush();
            var last = points.slice().reverse().filter(function (p) { return p.y !== null; })[0];
            if (last) {
                rateSvg.appendChild(svgEl('circle', { cx: last.x, cy: last.y, r: 4, fill: COLORS.a, stroke: COLORS.surface, 'stroke-width': 2 }));
                rateSvg.appendChild(svgEl('text', { style: axisStyle + ';font-weight:600', x: Math.min(last.x + 8, W - PAD.r), y: last.y - 8,
                    'text-anchor': 'end' }, pct(last.r.rate)));
            }
            addTicks(rateSvg);
            rateBox.appendChild(rateSvg);

            // Decision volume: three series, so a legend is always present.
            var volumeBox = el('div');
            var volumeHead = el('div', 'display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:4px');
            var legendEl = el('div', 'display:flex;flex-wrap:wrap;gap:12px');
            legend.forEach(function (l) {
                var item = el('span', 'display:inline-flex;align-items:center;gap:6px;color:' + COLORS.muted + ';font-size:.85em');
                item.appendChild(swatch(l[2]));
                item.appendChild(document.createTextNode(l[1]));
                legendEl.appendChild(item);
            });
            volumeHead.appendChild(el('div', 'color:' + COLORS.muted + ';font-size:.85em;font-weight:600', t('trendDecisions')));
            volumeHead.appendChild(legendEl);
            var plot = el('div', 'position:relative');
            var volumeSvg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': t('trendDecisionsAria'), style: svgStyle });
            [0, 0.5, 1].forEach(function (f) {
                var y = PAD.t + plotH - f * plotH;
                volumeSvg.appendChild(svgEl('line', { stroke: COLORS.grid, 'stroke-width': 1, x1: PAD.l, x2: W - PAD.r, y1: y, y2: y }));
                volumeSvg.appendChild(svgEl('text', { style: axisStyle, x: PAD.l - 8, y: y + 4, 'text-anchor': 'end' }, num(Math.round(maxTotal * f))));
            });
            var tip = el('div', 'position:absolute;top:0;z-index:2;padding:8px 10px;border:1px solid ' + COLORS.grid + ';border-radius:6px;background:'
                + COLORS.surface + ';box-shadow:0 2px 8px rgba(0,0,0,.12);font-size:.85em;pointer-events:none;white-space:nowrap');
            tip.hidden = true;
            var showTip = function (i) {
                var r = rows[i], at = xOf(i) / W;
                while (tip.firstChild) tip.removeChild(tip.firstChild);
                tip.appendChild(el('div', 'font-weight:600;margin-bottom:4px', dateStr(r.day)));
                legend.forEach(function (l) {
                    var line = el('div', 'display:flex;align-items:center;gap:6px');
                    var text = el('span', null, l[1] + ': ');
                    text.appendChild(el('b', null, num(r[l[0]])));
                    line.appendChild(swatch(l[2]));
                    line.appendChild(text);
                    tip.appendChild(line);
                });
                // Kept inside the card at both ends: a tip centred over the first or last day would hang off the page.
                tip.style.left = (at * 100) + '%';
                tip.style.transform = at < 0.15 ? 'translate(0,-100%)' : at > 0.85 ? 'translate(-100%,-100%)' : 'translate(-50%,-100%)';
                tip.hidden = false;
            };
            rows.forEach(function (r, i) {
                var x = xOf(i) - bandW / 2, y = PAD.t + plotH;
                [[r.a, COLORS.a], [r.p, COLORS.p], [r.r, COLORS.r]].forEach(function (seg) {
                    if (seg[0] <= 0) return;
                    var h = Math.max(1, seg[0] / maxTotal * plotH - 2);
                    y -= h;
                    volumeSvg.appendChild(svgEl('rect', { x: x, y: y, width: bandW, height: h, fill: seg[1], rx: 2 }));
                    y -= 2;
                });
                var hit = svgEl('rect', { x: hitL(i), y: PAD.t, width: hitR(i) - hitL(i), height: plotH, fill: 'transparent', style: 'cursor:pointer' });
                hit.addEventListener('mouseenter', function () { showTip(i); });
                hit.addEventListener('click', function () { showTip(i); });
                volumeSvg.appendChild(hit);
            });
            addTicks(volumeSvg);
            volumeSvg.addEventListener('mouseleave', function () { tip.hidden = true; });
            plot.appendChild(volumeSvg);
            plot.appendChild(tip);
            volumeBox.appendChild(volumeHead);
            volumeBox.appendChild(plot);
            chart.appendChild(rateBox);
            chart.appendChild(volumeBox);

            var tableWrap = el('div', 'overflow-x:auto');
            var table = el('table', 'border-collapse:collapse;width:100%;font-size:.85em');
            var thead = el('thead'), htr = el('tr');
            [t('date'), legend[0][1], legend[1][1], legend[2][1], t('acceptRate')].forEach(function (h, i) {
                htr.appendChild(el('th', 'padding:6px 10px;border-bottom:1px solid ' + COLORS.grid + ';text-align:' + (i ? 'right' : 'left'), h));
            });
            thead.appendChild(htr);
            table.appendChild(thead);
            var tbody = el('tbody');
            rows.forEach(function (r) {
                var tr = el('tr');
                [dateStr(r.day), num(r.a), num(r.p), num(r.r), r.rate === null ? '—' : pct(r.rate)].forEach(function (v, i) {
                    tr.appendChild(el('td', 'padding:6px 10px;border-bottom:1px solid ' + COLORS.grid + ';text-align:' + (i ? 'right' : 'left')
                        + ';font-variant-numeric:tabular-nums', v));
                });
                tbody.appendChild(tr);
            });
            table.appendChild(tbody);
            tableWrap.appendChild(table);
            tableWrap.hidden = true;
            toggle.addEventListener('click', function () {
                var showTable = tableWrap.hidden;
                tableWrap.hidden = !showTable;
                chart.hidden = showTable;
                tip.hidden = true;
                toggle.textContent = showTable ? t('trendShowChart') : t('trendShowTable');
            });
            card.appendChild(chart);
            card.appendChild(tableWrap);
        }
        var start = opts.startDate || series.days[0], end = opts.endDate || series.days[series.days.length - 1];
        card.appendChild(el('p', 'margin:0;color:' + COLORS.muted + ';font-size:.85em', dateStr(start) + ' – ' + dateStr(end)));
        container.appendChild(card);
        return series;
    }

    var api = { render: render, seriesFrom: seriesFrom, rowsFrom: rowsFrom, version: 1 };
    root.FcConsentTrend = api;
    if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
