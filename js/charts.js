/* ============================================================================
   NEST Interactive SVG Charting Library (100% offline, zero CDN dependency)
   Cohesive dusty-blue & soft-grey palette, hover tooltips, clickable segments
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  let tooltipEl = null;

  function ensureTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.createElement('div');
      tooltipEl.className = 'chart-tooltip';
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function showTooltip(e, html) {
    const t = ensureTooltip();
    t.innerHTML = html;
    t.style.left = `${e.clientX}px`;
    t.style.top = `${e.clientY}px`;
    t.classList.add('show');
  }

  function hideTooltip() {
    if (tooltipEl) tooltipEl.classList.remove('show');
  }

  function polarToCartesian(cx, cy, r, angleDeg) {
    const rad = (angleDeg - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function arcPath(cx, cy, rOuter, rInner, startAngle, endAngle) {
    const clampedEnd = Math.min(endAngle, startAngle + 359.95);
    const largeArc = (clampedEnd - startAngle) > 180 ? 1 : 0;
    const o1 = polarToCartesian(cx, cy, rOuter, clampedEnd);
    const o2 = polarToCartesian(cx, cy, rOuter, startAngle);
    const i1 = polarToCartesian(cx, cy, rInner, startAngle);
    const i2 = polarToCartesian(cx, cy, rInner, clampedEnd);
    return [
      `M ${o1.x.toFixed(2)} ${o1.y.toFixed(2)}`,
      `A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${o2.x.toFixed(2)} ${o2.y.toFixed(2)}`,
      `L ${i1.x.toFixed(2)} ${i1.y.toFixed(2)}`,
      `A ${rInner} ${rInner} 0 ${largeArc} 1 ${i2.x.toFixed(2)} ${i2.y.toFixed(2)}`,
      'Z'
    ].join(' ');
  }

  function niceMax(val) {
    if (!val || val <= 0) return 1000;
    const exp = Math.floor(Math.log10(val));
    const base = Math.pow(10, exp);
    const frac = val / base;
    if (frac <= 1.2) return 1.2 * base;
    if (frac <= 1.5) return 1.5 * base;
    if (frac <= 2) return 2 * base;
    if (frac <= 2.5) return 2.5 * base;
    if (frac <= 4) return 4 * base;
    if (frac <= 5) return 5 * base;
    if (frac <= 7.5) return 7.5 * base;
    return 10 * base;
  }

  // ---- 1. Grouped Bar Chart (e.g. Monthly Income vs Expenses) ----
  function renderGroupedBar(container, { labels, series, height = 270 }) {
    const W = 680;
    const H = height;
    const pad = { top: 20, right: 20, bottom: 40, left: 62 };
    const cw = W - pad.left - pad.right;
    const ch = H - pad.top - pad.bottom;

    const allVals = series.flatMap(s => s.values);
    const maxVal = niceMax(Math.max(...allVals, 100));
    const ticks = 4;

    const groupW = cw / Math.max(labels.length, 1);
    const barGap = 5;
    const innerW = Math.min(groupW * 0.68, 64);
    const barW = Math.max(10, (innerW - barGap * (series.length - 1)) / series.length);

    let gridSvg = '';
    for (let i = 0; i <= ticks; i++) {
      const v = (maxVal / ticks) * i;
      const y = pad.top + ch - (v / maxVal) * ch;
      const lbl = NEST.state.privacyMasked ? '•••' : NEST.ui.moneyShort(v);
      gridSvg += `
        <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#E6ECEF" stroke-width="1" />
        <text x="${pad.left - 10}" y="${y + 4}" text-anchor="end" fill="#7E929F" font-size="11" font-weight="500">${NEST.ui.esc(lbl)}</text>
      `;
    }

    let barsSvg = '';
    labels.forEach((lbl, gi) => {
      const gx = pad.left + gi * groupW + (groupW - (barW * series.length + barGap * (series.length - 1))) / 2;
      series.forEach((s, si) => {
        const val = s.values[gi] || 0;
        const bh = Math.max(val > 0 ? 3 : 0, (val / maxVal) * ch);
        const x = gx + si * (barW + barGap);
        const y = pad.top + ch - bh;
        barsSvg += `
          <rect class="chart-bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${s.color}"
            data-tip-title="${NEST.ui.esc(lbl + ' · ' + s.name)}"
            data-tip-val="${NEST.ui.esc(NEST.state.privacyMasked ? '••••••' : NEST.ui.moneyPlain(val))}"
            style="transition: opacity 0.14s ease; cursor: pointer;" />
        `;
      });
      const cx = pad.left + gi * groupW + groupW / 2;
      barsSvg += `<text x="${cx.toFixed(1)}" y="${H - 14}" text-anchor="middle" fill="#5C7280" font-size="11.5" font-weight="560">${NEST.ui.esc(lbl)}</text>`;
    });

    container.innerHTML = `
      <div class="inline-legend" style="margin-bottom:10px">
        ${series.map(s => `<span class="inline-legend-item"><span class="legend-dot" style="background:${s.color}"></span><span>${NEST.ui.esc(s.name)}</span></span>`).join('')}
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" style="height:auto;display:block;overflow:visible" role="img" aria-label="Grouped bar chart">
        ${gridSvg}
        ${barsSvg}
      </svg>
    `;

    container.querySelectorAll('.chart-bar').forEach(el => {
      el.addEventListener('mousemove', (e) => {
        el.style.opacity = '0.82';
        showTooltip(e, `<div style="font-weight:600;margin-bottom:2px">${el.dataset.tipTitle}</div><div style="font-size:0.88rem">${el.dataset.tipVal}</div>`);
      });
      el.addEventListener('mouseleave', () => {
        el.style.opacity = '1';
        hideTooltip();
      });
    });
  }

  // ---- 2. Interactive Doughnut Chart (clickable segments!) ----
  function renderDonut(container, { items, centerLabel = 'Total', onSegmentClick = null, size = 200 }) {
    const total = items.reduce((s, it) => s + (Number(it.value) || 0), 0);
    if (!items.length || total <= 0) {
      container.innerHTML = `<div class="empty-state" style="padding:26px 12px"><p style="margin:0">No recorded data for the selected filters.</p></div>`;
      return;
    }
    const cx = 110;
    const cy = 110;
    const rOuter = 94;
    const rInner = 62;
    let angle = 0;

    const slices = items.map((it, idx) => {
      const val = Number(it.value) || 0;
      const pct = (val / total) * 100;
      const sweep = (val / total) * 360;
      const path = arcPath(cx, cy, rOuter, rInner, angle, angle + sweep);
      angle += sweep;
      return { ...it, idx, val, pct, path };
    });

    const centerVal = NEST.state.privacyMasked ? '••••' : NEST.ui.moneyShort(total);

    container.innerHTML = `
      <div class="donut-layout">
        <div style="position:relative;width:${size}px;height:${size}px;margin:0 auto">
          <svg viewBox="0 0 220 220" width="${size}" height="${size}" role="img" aria-label="Distribution doughnut chart">
            ${slices.map(s => `
              <path class="donut-slice" d="${s.path}" fill="${s.color}" stroke="#FFFFFF" stroke-width="2"
                data-idx="${s.idx}"
                data-tip-title="${NEST.ui.esc(s.label)}"
                data-tip-val="${NEST.ui.esc((NEST.state.privacyMasked ? '••••••' : NEST.ui.moneyPlain(s.val)) + ' (' + s.pct.toFixed(1) + '%)')}"
                style="cursor:pointer;transition:transform 0.16s ease, opacity 0.16s ease;transform-origin:${cx}px ${cy}px" />
            `).join('')}
          </svg>
          <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center;padding:0 18px">
            <span style="font-size:0.7rem;font-weight:600;color:var(--text-tertiary);text-transform:uppercase;letter-spacing:0.05em">${NEST.ui.esc(centerLabel)}</span>
            <span style="font-size:1.15rem;font-weight:700;color:var(--text-primary);font-variant-numeric:tabular-nums">${NEST.ui.esc(centerVal)}</span>
          </div>
        </div>
        <div class="chart-legend">
          ${slices.map(s => `
            <div class="legend-row" data-legend-idx="${s.idx}" title="${onSegmentClick ? 'Click to view transactions' : ''}">
              <span class="legend-left">
                <span class="legend-dot" style="background:${s.color}"></span>
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${NEST.ui.esc(s.label)}</span>
              </span>
              <span class="legend-val">
                ${NEST.ui.money(s.val)}<span class="legend-pct">${s.pct.toFixed(1)}%</span>
              </span>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    const sliceEls = container.querySelectorAll('.donut-slice');
    sliceEls.forEach(el => {
      el.addEventListener('mousemove', (e) => {
        el.style.transform = 'scale(1.035)';
        showTooltip(e, `<div style="font-weight:600">${el.dataset.tipTitle}</div><div>${el.dataset.tipVal}</div>${onSegmentClick ? '<div style="font-size:0.7rem;opacity:0.8;margin-top:2px">Click to inspect</div>' : ''}`);
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = 'scale(1)';
        hideTooltip();
      });
      if (onSegmentClick) {
        el.addEventListener('click', () => {
          hideTooltip();
          const s = slices[Number(el.dataset.idx)];
          if (s) onSegmentClick(s);
        });
      }
    });
    if (onSegmentClick) {
      container.querySelectorAll('.legend-row').forEach(row => {
        row.addEventListener('click', () => {
          const s = slices[Number(row.dataset.legendIdx)];
          if (s) onSegmentClick(s);
        });
      });
    }
  }

  // ---- 3. Line / Area Chart (Monthly Surplus / Deficit or Investment Value History) ----
  function renderLineArea(container, { labels, values, color = '#526D7D', seriesName = 'Value', height = 240, showZeroLine = false }) {
    if (!labels.length) {
      container.innerHTML = `<div class="empty-state" style="padding:26px"><p style="margin:0">No historical points available yet.</p></div>`;
      return;
    }
    const W = 680;
    const H = height;
    const pad = { top: 22, right: 24, bottom: 38, left: 64 };
    const cw = W - pad.left - pad.right;
    const ch = H - pad.top - pad.bottom;

    let minV = Math.min(...values, showZeroLine ? 0 : Math.min(...values));
    let maxV = Math.max(...values, showZeroLine ? 0 : Math.max(...values));
    if (minV === maxV) { maxV += 1000; minV = Math.max(0, minV - 1000); }
    const range = maxV - minV;
    const paddedMin = showZeroLine ? Math.min(0, minV - range * 0.1) : Math.max(0, minV - range * 0.15);
    const paddedMax = maxV + range * 0.12;
    const span = paddedMax - paddedMin || 1;

    const xOf = (i) => pad.left + (labels.length === 1 ? cw / 2 : (i / (labels.length - 1)) * cw);
    const yOf = (v) => pad.top + ch - ((v - paddedMin) / span) * ch;

    const pts = values.map((v, i) => ({ x: xOf(i), y: yOf(v), v, lbl: labels[i] }));
    const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const baseY = showZeroLine ? yOf(0) : (pad.top + ch);
    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;

    const ticks = 4;
    let gridSvg = '';
    for (let i = 0; i <= ticks; i++) {
      const v = paddedMin + (span / ticks) * i;
      const y = yOf(v);
      const txt = NEST.state.privacyMasked ? '•••' : NEST.ui.moneyShort(v);
      gridSvg += `
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" stroke="#E6ECEF" stroke-width="1" />
        <text x="${pad.left - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#7E929F" font-size="11">${NEST.ui.esc(txt)}</text>
      `;
    }

    const zeroSvg = showZeroLine && paddedMin < 0 && paddedMax > 0
      ? `<line x1="${pad.left}" y1="${yOf(0).toFixed(1)}" x2="${W - pad.right}" y2="${yOf(0).toFixed(1)}" stroke="#AABBC5" stroke-width="1.5" stroke-dasharray="4 4" />`
      : '';

    const gradId = `grad_${Math.random().toString(36).slice(2, 8)}`;

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" style="height:auto;display:block;overflow:visible" role="img" aria-label="Trend line chart">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="${color}" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        ${gridSvg}
        ${zeroSvg}
        <path d="${areaD}" fill="url(#${gradId})" />
        <path d="${lineD}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        ${pts.map(p => `
          <circle class="chart-pt" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#FFFFFF" stroke="${p.v < 0 ? '#9E5E5E' : color}" stroke-width="2.4"
            data-tip-title="${NEST.ui.esc(p.lbl + ' · ' + seriesName)}"
            data-tip-val="${NEST.ui.esc(NEST.state.privacyMasked ? '••••••' : NEST.ui.moneyPlain(p.v, { showPlus: showZeroLine }))}"
            style="cursor:pointer" />
          <text x="${p.x.toFixed(1)}" y="${H - 12}" text-anchor="middle" fill="#5C7280" font-size="11.5" font-weight="550">${NEST.ui.esc(p.lbl)}</text>
        `).join('')}
      </svg>
    `;

    container.querySelectorAll('.chart-pt').forEach(el => {
      el.addEventListener('mousemove', (e) => {
        el.setAttribute('r', '6.5');
        showTooltip(e, `<div style="font-weight:600;margin-bottom:2px">${el.dataset.tipTitle}</div><div style="font-size:0.88rem">${el.dataset.tipVal}</div>`);
      });
      el.addEventListener('mouseleave', () => {
        el.setAttribute('r', '4.5');
        hideTooltip();
      });
    });
  }

  // Static inline SVG donut string for printable PDF reports
  function buildStaticDonutSvg(items, size = 160) {
    const total = items.reduce((s, it) => s + (Number(it.value) || 0), 0);
    if (!total) return '';
    let angle = 0;
    const paths = items.map(it => {
      const sweep = (it.value / total) * 360;
      const d = arcPath(90, 90, 76, 48, angle, angle + sweep);
      angle += sweep;
      return `<path d="${d}" fill="${it.color}" stroke="#fff" stroke-width="1.5"/>`;
    }).join('');
    return `<svg viewBox="0 0 180 180" width="${size}" height="${size}">${paths}<text x="90" y="94" text-anchor="middle" font-size="13" font-weight="700" fill="#354B59">${NEST.ui.esc(NEST.ui.moneyShort(total))}</text></svg>`;
  }

  NEST.charts = {
    renderGroupedBar,
    renderDonut,
    renderLineArea,
    buildStaticDonutSvg
  };
})();

