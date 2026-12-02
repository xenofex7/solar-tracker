const CHART_COLORS = {
  actual: 'rgba(245, 166, 35, 0.85)',
  actualLine: '#f5a623',
  target: 'rgba(52, 152, 219, 0.75)',
  targetLine: '#3498db',
  good: '#4caf50',
  bad: '#e74c3c',
  grid: 'rgba(255,255,255,0.08)',
  text: '#e4ecf2',
  muted: '#8a9aac',
  emptyCell: 'rgba(255,255,255,0.04)',
  heatmapText: 'rgba(255,255,255,0.92)',
};

function refreshChartTheme() {
  const cs = getComputedStyle(document.documentElement);
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const text = cs.getPropertyValue('--text').trim() || CHART_COLORS.text;
  const muted = cs.getPropertyValue('--muted').trim() || CHART_COLORS.muted;
  CHART_COLORS.text = text;
  CHART_COLORS.muted = muted;
  CHART_COLORS.grid = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
  CHART_COLORS.emptyCell = isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
  CHART_COLORS.heatmapText = isLight ? 'rgba(26,32,41,0.95)' : 'rgba(255,255,255,0.92)';
  Chart.defaults.color = CHART_COLORS.text;
  Chart.defaults.borderColor = CHART_COLORS.grid;
}

refreshChartTheme();
Chart.defaults.font.family = '-apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif';
Chart.defaults.maintainAspectRatio = false;

window.addEventListener('themechange', () => {
  refreshChartTheme();
  Object.values(charts).forEach(c => { try { c.update(); } catch (e) {} });
});

const CUR = () => window.CURRENCY || 'CHF';
const LANG_LOC = () => window.T?.locale || 'de-CH';
const CURRENCY_LOCALES = {
  CHF: 'de-CH', EUR: 'de-DE', USD: 'en-US', GBP: 'en-GB',
  JPY: 'ja-JP', CNY: 'zh-CN', AUD: 'en-AU', CAD: 'en-CA',
  SEK: 'sv-SE', NOK: 'nb-NO', DKK: 'da-DK', PLN: 'pl-PL', CZK: 'cs-CZ',
};
const MONEY_LOC = () => CURRENCY_LOCALES[CUR()] || LANG_LOC();
// Per-kWh prices are shown in subunits (Rappen/cents) where the currency has one.
const PRICE_SUBUNIT = { CHF: 'Rp', EUR: 'ct', USD: '¢', GBP: 'p' };
const fmtInt = (v) => Math.round(Number(v) || 0).toLocaleString(MONEY_LOC());
const fmtKwh = (v) => `${fmtInt(v)} kWh`;
const fmtMoney = (v) => `${Math.round(Number(v) || 0).toLocaleString(MONEY_LOC())} ${CUR()}`;
const fmtDate = (iso) => {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const charts = {};

function destroy(id) {
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
}

const todayIso = () => {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
};

const todayMarker = (xIndex) => ({
  id: 'todayMarker',
  afterDatasetsDraw(chart) {
    if (xIndex == null || xIndex < 0) return;
    const { ctx, chartArea, scales: { x } } = chart;
    const px = x.getPixelForValue(xIndex);
    if (px < chartArea.left - 1 || px > chartArea.right + 1) return;
    ctx.save();
    ctx.strokeStyle = CHART_COLORS.muted;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, chartArea.top);
    ctx.lineTo(px, chartArea.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = CHART_COLORS.text;
    ctx.font = '11px -apple-system, Segoe UI, Roboto, sans-serif';
    const label = window.T?.label_today || 'today';
    const tw = ctx.measureText(label).width;
    const lx = Math.min(px + 4, chartArea.right - tw - 2);
    ctx.fillText(label, lx, chartArea.top + 12);
    ctx.restore();
  },
});

function localizeMonths(months) {
  const names = window.T?.months_short;
  if (!names) return months;
  return months.map(m => names[m - 1] || m);
}

function periodLabel(p) {
  const names = window.T?.months_short || [];
  return `${names[p.month - 1] || p.month} ${p.year}`;
}

function bucketLabels(data) {
  if (!data.month_keys) return localizeMonths(data.months);
  const names = window.T?.months_short || [];
  return data.month_keys.map(([y, m]) => `${names[m - 1] || m} ${String(y).slice(2)}`);
}

function renderMonthly(data) {
  destroy('monthly');
  const ctx = document.getElementById('chart-monthly');
  charts.monthly = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: bucketLabels(data),
      datasets: [
        { label: window.T?.chart_actual_kwh || 'Actual (kWh)',  data: data.monthly_actual,  backgroundColor: CHART_COLORS.actual },
        { label: window.T?.chart_target_kwh || 'Target (kWh)', data: data.monthly_target, backgroundColor: CHART_COLORS.target },
      ],
    },
    options: {
      responsive: true,
      scales: { y: { beginAtZero: true, ticks: { callback: v => fmtKwh(v) } } },
    },
  });
}

function renderDeviation(data) {
  destroy('deviation');
  const ctx = document.getElementById('chart-deviation');
  const colors = data.deviation_pct.map(v => v === null ? CHART_COLORS.muted : (v >= 0 ? CHART_COLORS.good : CHART_COLORS.bad));
  charts.deviation = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: bucketLabels(data),
      datasets: [{ label: window.T?.chart_deviation_pct || 'Deviation %', data: data.deviation_pct, backgroundColor: colors }],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: { y: { ticks: { callback: v => `${v} %` } } },
    },
  });
}

function renderCumulative(data) {
  destroy('cumulative');
  const ctx = document.getElementById('chart-cumulative');
  const now = new Date();
  const monthIdx = (typeof data.year === 'number' && data.year === now.getFullYear())
    ? now.getMonth() + (now.getDate() - 1) / 30
    : null;
  charts.cumulative = new Chart(ctx, {
    type: 'line',
    data: {
      labels: bucketLabels(data),
      datasets: [
        { label: window.T?.chart_cumulative_actual || 'Actual cumul.',  data: data.cumulative_actual, borderColor: CHART_COLORS.actualLine, backgroundColor: 'rgba(245,166,35,0.15)', fill: true, tension: 0.2 },
        { label: window.T?.chart_cumulative_target || 'Target cumul.', data: data.cumulative_target, borderColor: CHART_COLORS.targetLine, borderDash: [6,4], fill: false, tension: 0.2 },
      ],
    },
    options: { scales: { y: { beginAtZero: true, ticks: { callback: v => fmtKwh(v) } } } },
    plugins: monthIdx !== null ? [todayMarker(monthIdx)] : [],
  });
}

function renderDaily(data) {
  destroy('daily');
  const ctx = document.getElementById('chart-daily');
  const labels = data.daily.map(d => d.date);
  const values = data.daily.map(d => d.kwh);
  const t = todayIso();
  const isCurrentYear = typeof data.year === 'number' && data.year === new Date().getFullYear();
  let todayIdx = labels.indexOf(t);
  if (todayIdx < 0 && isCurrentYear && labels.length) {
    todayIdx = labels.findIndex(l => l > t);
    if (todayIdx < 0) todayIdx = labels.length - 1;
  }
  charts.daily = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: window.T?.chart_daily_value || 'Daily value', data: values, borderColor: CHART_COLORS.actualLine, backgroundColor: 'rgba(245,166,35,0.15)', pointRadius: 1.5, fill: true, tension: 0.1 },
        { label: window.T?.chart_7d_avg || '7-day avg', data: data.rolling_avg_7d, borderColor: CHART_COLORS.targetLine, pointRadius: 0, borderWidth: 2, fill: false, tension: 0.2 },
      ],
    },
    options: {
      plugins: {
        tooltip: { callbacks: {
          title: items => fmtDate(items[0].label),
          label: item => `${item.dataset.label}: ${fmtKwh(item.parsed.y)}`,
        } },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 12, callback(v) { return fmtDate(this.getLabelForValue(v)); } } },
        y: { beginAtZero: true, ticks: { callback: v => fmtKwh(v) } },
      },
    },
    plugins: (todayIdx >= 0 && isCurrentYear) ? [todayMarker(todayIdx)] : [],
  });
}

function renderHeatmap(data) {
  destroy('heatmap');
  const ctx = document.getElementById('chart-heatmap');
  const maxKwh = Math.max(1, ...data.heatmap.map(d => d.kwh));
  const [oy, om, od] = (data.heatmap[0]?.date || '1970-01-01').split('-').map(Number);
  const origin = new Date(oy, om - 1, od);
  const firstDow = (origin.getDay() + 6) % 7;
  const points = data.heatmap.map(d => {
    // Parse date components locally: new Date('YYYY-MM-DD') is UTC midnight
    // and shifts the day in timezones west of UTC.
    const [yy, mm, dd] = d.date.split('-').map(Number);
    const dt = new Date(yy, mm - 1, dd);
    const dayIndex = Math.round((dt - origin) / 86400000);
    const week = Math.floor((dayIndex + firstDow) / 7);
    const dow = (dt.getDay() + 6) % 7;
    return { x: week, y: dow, v: d.kwh, date: d.date };
  });

  const weekdays = window.T?.weekdays_short || ['Mo','Tu','We','Th','Fr','Sa','Su'];

  charts.heatmap = new Chart(ctx, {
    type: 'matrix',
    data: {
      datasets: [{
        label: window.T?.chart_daily_kwh || 'Daily kWh',
        data: points,
        backgroundColor(ctx) {
          const v = ctx.dataset.data[ctx.dataIndex].v;
          if (!v) return CHART_COLORS.emptyCell;
          const alpha = 0.15 + 0.85 * (v / maxKwh);
          return `rgba(245, 166, 35, ${alpha})`;
        },
        borderWidth: 0,
        width: ({ chart }) => (chart.chartArea || {}).width ? (chart.chartArea.width / 54) - 2 : 10,
        height: ({ chart }) => (chart.chartArea || {}).height ? (chart.chartArea.height / 7) - 2 : 10,
      }],
    },
    options: {
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { title: items => fmtDate(items[0].raw.date), label: item => fmtKwh(item.raw.v) } },
      },
      scales: {
        x: { type: 'linear', min: -0.5, max: 53.5, display: false, grid: { display: false } },
        y: {
          type: 'linear',
          min: -0.5,
          max: 6.5,
          reverse: true,
          ticks: {
            stepSize: 1,
            autoSkip: false,
            callback: v => weekdays[Math.round(v)] ?? '',
          },
          grid: { display: false },
        },
      },
    },
  });
}

function renderDistribution(data) {
  destroy('distribution');
  const ctx = document.getElementById('chart-distribution');
  const dist = data.monthly_distribution;
  const T = window.T || {};
  charts.distribution = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: bucketLabels(data),
      datasets: [
        { label: `${T.label_min || 'Min'}-${T.label_max || 'Max'}`, data: dist.map(d => d.count ? [d.min, d.max] : null), backgroundColor: 'rgba(138,154,172,0.35)', barPercentage: 0.18, grouped: false, order: 3 },
        { label: 'Q1-Q3', data: dist.map(d => d.count ? [d.q1, d.q3] : null), backgroundColor: CHART_COLORS.actual, barPercentage: 0.55, grouped: false, order: 2 },
        { label: T.label_median || 'Median', data: dist.map(d => d.count ? d.median : null), type: 'line', showLine: false, pointRadius: 5, pointStyle: 'rectRounded', pointBackgroundColor: CHART_COLORS.text, borderColor: CHART_COLORS.text, order: 1 },
      ],
    },
    options: {
      plugins: {
        tooltip: { callbacks: { label: (i) => {
          const d = dist[i.dataIndex];
          if (i.datasetIndex === 0) return `${T.label_min || 'Min'} ${fmtKwh(d.min)} · ${T.label_max || 'Max'} ${fmtKwh(d.max)}`;
          if (i.datasetIndex === 1) return `Q1 ${fmtKwh(d.q1)} · Q3 ${fmtKwh(d.q3)} · ${d.count} ${T.label_days || 'days'}`;
          return `${T.label_median || 'Median'} ${fmtKwh(d.median)}`;
        } } },
      },
      scales: { y: { beginAtZero: true, ticks: { callback: v => fmtKwh(v) } } },
    },
  });
}

function renderYearComparison(data) {
  destroy('yearcomp');
  const ctx = document.getElementById('chart-yearcomp');
  const sortedYears = Object.keys(data.year_comparison).sort();
  const currentYear = String(new Date().getFullYear());
  const ordered = [...sortedYears.filter(y => y !== currentYear), currentYear].filter(y => sortedYears.includes(y));
  const currentMonth = new Date().getMonth(); // 0-based
  const datasets = ordered.map((year, i) => {
    const isCurrent = year === currentYear;
    const color = isCurrent ? CHART_COLORS.actualLine : CHART_COLORS.targetLine;
    const vals = data.year_comparison[year];
    const firstNonZero = vals.findIndex(v => v > 0);
    const chartData = vals.map((v, mi) => {
      if (firstNonZero >= 0 && mi < firstNonZero) return null;
      if (isCurrent && mi > currentMonth) return null;
      return v;
    });
    return {
      label: year,
      data: chartData,
      borderColor: color,
      backgroundColor: color + (isCurrent ? '22' : '18'),
      borderWidth: isCurrent ? 2.5 : 1.5,
      tension: 0.25,
      fill: false,
      order: isCurrent ? 0 : ordered.length - i,
    };
  });
  charts.yearcomp = new Chart(ctx, {
    type: 'line',
    data: { labels: localizeMonths(data.months), datasets },
    options: { scales: { y: { beginAtZero: true, ticks: { callback: v => fmtKwh(v) } } } },
  });
}

function renderTopDays(data) {
  const top = document.querySelector('#top-table tbody');
  if (!top) return;
  top.innerHTML = '';
  (data.top_days || []).forEach(r => {
    top.insertAdjacentHTML('beforeend', `<tr><td>${fmtDate(r.date)}</td><td>${fmtKwh(r.kwh)}</td></tr>`);
  });
}

function renderDayQuality(data) {
  destroy('day-quality');
  const ctx = document.getElementById('chart-day-quality');
  if (!ctx) return;
  const dist = data.day_quality;
  const buckets = dist?.buckets || [];
  if (!buckets.length) {
    _hideIfEmpty(ctx, false);
    return;
  }
  _hideIfEmpty(ctx, true);

  const colors = ['#e74c3c', '#e67e22', '#f39c12', '#2ecc71', '#27ae60', '#1a6b3a'];
  const labels = buckets.map(b => b.label);
  const counts = buckets.map(b => b.count);
  const total = counts.reduce((s, c) => s + c, 0);

  const centerText = {
    id: 'centerText',
    beforeDraw(chart) {
      const { chartArea, ctx: c } = chart;
      c.save();
      const cx = (chartArea.left + chartArea.right) / 2;
      const cy = (chartArea.top + chartArea.bottom) / 2;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `bold 22px -apple-system, Segoe UI, Roboto, sans-serif`;
      c.fillStyle = CHART_COLORS.text;
      c.fillText(total, cx, cy - 10);
      c.font = `12px -apple-system, Segoe UI, Roboto, sans-serif`;
      c.fillStyle = CHART_COLORS.muted;
      c.fillText(window.T?.label_days || 'days', cx, cy + 10);
      c.restore();
    },
  };

  const segmentLabels = {
    id: 'segmentLabels',
    afterDatasetsDraw(chart) {
      const { ctx: c, data: d } = chart;
      const meta = chart.getDatasetMeta(0);
      const dataset = d.datasets[0].data;
      const sum = dataset.reduce((a, b) => a + b, 0);
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      meta.data.forEach((arc, i) => {
        const pct = sum > 0 ? dataset[i] / sum : 0;
        if (pct < 0.04) return;
        const midAngle = arc.startAngle + (arc.endAngle - arc.startAngle) / 2;
        const r = (arc.innerRadius + arc.outerRadius) / 2;
        const x = arc.x + Math.cos(midAngle) * r;
        const y = arc.y + Math.sin(midAngle) * r;
        c.font = `bold 11px -apple-system, Segoe UI, Roboto, sans-serif`;
        c.fillStyle = CHART_COLORS.heatmapText;
        c.fillText(`${Math.round(pct * 100)} %`, x, y);
      });
      c.restore();
    },
  };

  charts['day-quality'] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data: counts, backgroundColor: colors, borderColor: 'rgba(0,0,0,0.25)', borderWidth: 1 }],
    },
    options: {
      cutout: '52%',
      plugins: {
        legend: { position: 'right', labels: { boxWidth: 14, font: { size: 11 } } },
        tooltip: { callbacks: { label: item => `${item.label}: ${item.parsed} ${window.T?.label_days || 'days'}` } },
      },
    },
    plugins: [centerText, segmentLabels],
  });
}

function renderKpis(data) {
  const T = window.T || {};
  const s = data.summary;
  const delta = s.delta_kwh ?? 0;
  const pct = s.delta_pct;
  const deltaCls = delta >= 0 ? 'good' : 'bad';
  const best = s.best_day ? `${fmtDate(s.best_day.date)}<br><span class="sub">${fmtKwh(s.best_day.kwh)}</span>` : '-';
  const pctStr = pct === null ? '-' : `${pct.toLocaleString(MONEY_LOC(), {maximumFractionDigits: 1})} %`;
  let spec = '-';
  if (s.specific_yield !== null) {
    spec = `${fmtInt(s.specific_yield)} kWh/kWp`;
    if (s.year === 'all' && s.specific_yield_annual !== null) {
      const sub = `${T.kpi_specific_yield_per_year || 'per year (avg)'} \u00b7 ${fmtInt(s.specific_yield)} ${T.kpi_specific_yield_total || 'total'}`;
      spec = `${fmtInt(s.specific_yield_annual)} kWh/kWp<br><span class="sub">${esc(sub)}</span>`;
    }
  }

  const scopeLabel = s.year === 'all'
    ? (T.label_total || 'total')
    : s.year === 'rolling' ? (T.label_rolling || 'last 12 mo.') : `YTD ${s.year}`;
  const production = [
    { label: `${T.kpi_actual || 'Actual'} ${scopeLabel}`, value: fmtKwh(s.ytd_actual) },
    { label: `${T.kpi_target || 'Target'} ${scopeLabel}`, value: fmtKwh(s.ytd_target) },
    { label: T.kpi_delta_abs || 'Δ absolute', value: `${delta >= 0 ? '+' : '-'}${fmtKwh(Math.abs(delta))}`, cls: deltaCls },
    { label: T.kpi_delta_pct || 'Δ in %', value: pctStr, cls: deltaCls },
    { label: T.kpi_best_day || 'Best day', value: best },
    { label: T.kpi_specific_yield || 'Spec. yield', value: spec },
    { label: T.kpi_days_recorded || 'Days recorded', value: fmtInt(s.days_recorded) },
  ];

  const finance = [];
  const fin = data.finance;
  if (fin && fin.payback && fin.payback.invested > 0) {
    const p = fin.payback;
    const remainingStr = (iso) => {
      if (!iso) return '';
      const target = new Date(iso);
      const now = new Date();
      if (target <= now) return T.kpi_payback_reached || 'reached';
      let months = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
      if (target.getDate() < now.getDate()) months -= 1;
      if (months < 0) months = 0;
      const y = Math.floor(months / 12);
      const m = months % 12;
      const fmt = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
      if (y === 0) return fmt(T.kpi_remaining_months || '{m} mo. left', { m });
      if (m === 0) return fmt(T.kpi_remaining_years || '{y} yr. left', { y });
      return fmt(T.kpi_remaining_years_months || '{y} yr. {m} mo. left', { y, m });
    };
    const basisLabel = p.projection_basis === 'targets'
      ? (T.kpi_basis_targets || 'Annual target')
      : (T.kpi_basis_history || 'History');
    const paybackVal = p.payback_date
      ? `${fmtDate(p.payback_date)}<br><span class="sub">${remainingStr(p.payback_date)} · ${basisLabel}</span>`
      : '-';
    const totalDurationStr = (startIso, endIso) => {
      if (!startIso || !endIso) return '';
      const s = new Date(startIso);
      const e = new Date(endIso);
      let months = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
      if (e.getDate() < s.getDate()) months -= 1;
      if (months < 0) months = 0;
      const y = Math.floor(months / 12);
      const m = months % 12;
      const fmt = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
      if (y === 0) return fmt(T.kpi_payback_total_months || '{m} mo.', { m });
      if (m === 0) return fmt(T.kpi_payback_total_years || '{y} yr.', { y });
      return fmt(T.kpi_payback_total_years_months || '{y} yr. {m} mo.', { y, m });
    };
    let paybackInfo = null;
    if (p.payback_date && p.start_date) {
      paybackInfo = `<h4>${esc(T.kpi_payback_info_title || 'Total runtime')}</h4>`
        + `<ul>`
        + `<li>${esc(T.kpi_payback_info_start || 'Commissioning:')} <strong>${esc(fmtDate(p.start_date))}</strong></li>`
        + `<li>${esc(T.kpi_payback_info_end || 'Payback date:')} <strong>${esc(fmtDate(p.payback_date))}</strong></li>`
        + `<li>${esc(T.kpi_payback_info_total || 'Total runtime:')} <strong>${esc(totalDurationStr(p.start_date, p.payback_date))}</strong></li>`
        + `</ul>`;
    }
    const progressCls = p.progress_pct >= 100 ? 'good' : '';
    const b = p.breakdown || {};
    const parts = [];
    if (b.self_consumption_savings > 0) parts.push(`${T.kpi_breakdown_self || 'SC'} ${fmtMoney(b.self_consumption_savings)}`);
    if (b.export_credit > 0) parts.push(`${T.kpi_breakdown_export || 'Exp.'} ${fmtMoney(b.export_credit)}`);
    if (b.estimated_other > 0) parts.push(`${T.kpi_breakdown_estimated || 'est.'} ${fmtMoney(b.estimated_other)}`);
    const revSub = parts.length ? `<br><span class="sub">${parts.join(' · ')}</span>` : '';
    const revInfo = `<h4>${esc(T.kpi_revenue_info_title || 'Composition')}</h4><ul>`
      + `<li><strong>${esc(T.kpi_breakdown_self || 'SC')}</strong> - ${esc(T.kpi_revenue_info_self || 'Self-consumed kWh valued at the import tariff.')}</li>`
      + `<li><strong>${esc(T.kpi_breakdown_export || 'Exp.')}</strong> - ${esc(T.kpi_revenue_info_export || 'Surplus exported to the grid per utility invoice.')}</li>`
      + `<li><strong>${esc(T.kpi_breakdown_estimated || 'est.')}</strong> - ${esc(T.kpi_revenue_info_estimated || 'Periods without invoice modelled at the configured PV price × production.')}</li>`
      + `</ul>`;
    finance.push(
      { label: T.kpi_investment || 'Investment', value: fmtMoney(p.invested) },
      { label: T.kpi_revenue_total || 'Revenue to date', value: `${fmtMoney(p.revenue_total)}${revSub}`, info: revInfo },
      { label: T.kpi_progress || 'Progress', value: `${p.progress_pct.toLocaleString(MONEY_LOC(), {maximumFractionDigits: 1})} %`, cls: progressCls },
      { label: T.kpi_payback || 'Payback', value: paybackVal, info: paybackInfo },
    );
    if (p.avg_daily_revenue > 0) {
      const fmtMoney2 = (v) => `${(Number(v) || 0).toLocaleString(MONEY_LOC(), {minimumFractionDigits: 2, maximumFractionDigits: 2})} ${CUR()}`;
      const sub = PRICE_SUBUNIT[CUR()];
      const blended = ((p.blended_price || 0) * (sub ? 100 : 1)).toLocaleString(MONEY_LOC(), {maximumFractionDigits: 1});
      finance.push(
        { label: T.kpi_revenue_per_day || 'Revenue per day', value: `${fmtMoney2(p.avg_daily_revenue)}<br><span class="sub">${blended} ${sub || CUR()}/kWh · ${basisLabel}</span>` },
        { label: T.kpi_projected_year || 'Projected per year', value: fmtMoney2(p.avg_daily_revenue * 365) },
      );
    }
    if (p.yearly_yield_estimate > 0 && p.annual_return_pct) {
      finance.push(
        { label: T.kpi_annual_return || 'Return p.a.', value: `${p.annual_return_pct.toLocaleString(MONEY_LOC(), {maximumFractionDigits: 1})} %` },
      );
    }
    if (p.lcoe) {
      const lcoeSub = PRICE_SUBUNIT[CUR()];
      const lcoeUnit = lcoeSub || CUR();
      const lcoeDigits = lcoeSub ? 1 : 3;
      const lcoeNum = (v) => ((Number(v) || 0) * (lcoeSub ? 100 : 1)).toLocaleString(MONEY_LOC(), {minimumFractionDigits: lcoeDigits, maximumFractionDigits: lcoeDigits});
      const gridPrice = data.grid?.totals?.import?.avg_price ?? 0;
      const lcoeInfo = `<h4>${esc(T.kpi_lcoe_info_title || 'How this is calculated')}</h4>`
        + `<ul>`
        + `<li>${esc(T.kpi_lcoe_info_invested || 'Investment:')} <strong>${fmtMoney(p.invested)}</strong></li>`
        + `<li>${esc((T.kpi_lcoe_info_lifetime || 'Expected yield over {years} years:').replace('{years}', p.lifetime_years))} <strong>${fmtKwh(p.lifetime_yield_kwh)}</strong></li>`
        + `<li>${esc(T.kpi_lcoe_info_formula || 'Investment / (annual target × service life)')}</li>`
        + `</ul>`
        + (gridPrice > 0 ? `<p class="muted">${esc((T.kpi_lcoe_info_note || 'Current import price: {tariff} {currency}/kWh.').replace('{tariff}', lcoeNum(gridPrice)).replace('{currency}', lcoeUnit))}</p>` : '');
      finance.push(
        { label: T.kpi_lcoe || 'LCOE', value: `${lcoeNum(p.lcoe)} ${lcoeUnit}/kWh`, cls: (p.lcoe < gridPrice && gridPrice > 0) ? 'good' : '', info: lcoeInfo },
      );
    }
  }

  const energy = [];
  const grid = data.grid;
  if (grid && grid.totals && (grid.totals['import'].amount > 0 || grid.totals['export'].amount > 0)) {
    const sc = grid.self_consumption || {};
    const net = grid.totals.net_cost || 0;
    const scPct = sc.self_consumption_pct ?? 0;
    const pctCls = scPct >= 30 ? 'good' : '';
    const pvBase = sc.pv_in_export_periods ?? 0;
    const ratioInfo = `<h4>${esc(T.kpi_self_ratio_info_title || 'How this is calculated')}</h4>`
      + `<ul>`
      + `<li>${esc(T.kpi_self_ratio_info_self || 'Self-consumed kWh:')} <strong>${fmtKwh(sc.self_consumed_kwh ?? 0)}</strong></li>`
      + `<li>${esc(T.kpi_self_ratio_info_base || 'PV in billed periods:')} <strong>${fmtKwh(pvBase)}</strong></li>`
      + `<li>${esc(T.kpi_self_ratio_info_formula || 'Self-cons. / PV in billed periods × 100')}</li>`
      + `</ul>`
      + `<p class="muted">${esc(T.kpi_self_ratio_info_note || 'Only periods with a grid bill are counted - days without invoice (e.g. the current quarter) are excluded so the ratio is not inflated.')}</p>`;
    const effPrice = sc.effective_price_per_kwh ?? 0;
    const importPrice = grid.totals.import?.avg_price ?? 0;
    const totalCons = sc.total_consumption_kwh ?? 0;
    const priceSub = PRICE_SUBUNIT[CUR()];
    const priceUnit = priceSub || CUR();
    const priceFactor = priceSub ? 100 : 1;
    const priceDigits = priceSub ? 1 : 3;
    const fmtPriceNum = (v) => ((Number(v) || 0) * priceFactor).toLocaleString(MONEY_LOC(), {minimumFractionDigits: priceDigits, maximumFractionDigits: priceDigits});
    const fmtPrice = (v) => `${fmtPriceNum(v)} ${priceUnit}/kWh`;
    const effPriceInfo = `<h4>${esc(T.kpi_effective_price_info_title || 'How this is calculated')}</h4>`
      + `<ul>`
      + `<li>${esc(T.kpi_effective_price_info_net || 'Net cost:')} <strong>${fmtMoney(net)}</strong></li>`
      + `<li>${esc(T.kpi_effective_price_info_cons || 'Total consumption:')} <strong>${fmtKwh(totalCons)}</strong></li>`
      + `<li>${esc(T.kpi_effective_price_info_formula || 'Net cost / (self-consumed + imported)')}</li>`
      + `</ul>`
      + `<p class="muted">${esc((T.kpi_effective_price_info_note || 'Without PV you would pay {tariff} {currency}/kWh.').replace('{tariff}', fmtPriceNum(importPrice)).replace('{currency}', priceUnit))}</p>`;
    energy.push(
      { label: T.kpi_net_cost || 'Net electricity cost', value: fmtMoney(net) },
      { label: T.kpi_savings_vs_no_pv || 'Savings vs. no PV', value: fmtMoney(sc.savings_vs_no_pv ?? 0), cls: (sc.savings_vs_no_pv ?? 0) > 0 ? 'good' : '' },
      { label: T.kpi_effective_price || 'Effective electricity price', value: fmtPrice(effPrice), cls: (effPrice < importPrice && importPrice > 0) ? 'good' : '', info: effPriceInfo },
      { label: T.kpi_self_consumed || 'Self-consumed', value: fmtKwh(sc.self_consumed_kwh ?? 0) },
      { label: T.kpi_self_ratio || 'Self-cons. rate', value: `${scPct.toLocaleString(MONEY_LOC(), {maximumFractionDigits: 1})} %`, cls: pctCls, info: ratioInfo },
    );
  }

  const groups = [
    { title: T.kpi_group_production || 'Production', kpis: production },
    { title: T.kpi_group_finance || 'Finances', kpis: finance },
    { title: T.kpi_group_energy || 'Self-consumption & Grid', kpis: energy },
  ].filter(g => g.kpis.length);

  const el = document.getElementById('kpis');
  const infoBtn = `<button type="button" class="kpi-info" aria-label="${esc(T.kpi_info_aria || 'Details')}" aria-expanded="false">i</button>`;
  el.innerHTML = groups.map(g =>
    `<div class="kpi-group"><h3>${esc(g.title)}</h3><div class="kpis">${g.kpis.map(k =>
      `<div class="kpi">${k.info ? infoBtn : ''}<div class="label">${esc(k.label)}</div><div class="value ${esc(k.cls || '')}">${k.value}</div>${k.info ? `<div class="kpi-popover" role="tooltip">${k.info}</div>` : ''}</div>`
    ).join('')}</div></div>`
  ).join('');
}

function renderPayback(data) {
  destroy('payback');
  const ctx = document.getElementById('chart-payback');
  if (!ctx) return;
  const fin = data.finance;
  const invested = fin?.payback?.invested || 0;
  const series = fin?.cumulative_revenue || [];
  if (invested <= 0 || !series.length) {
    _hideIfEmpty(ctx, false);
    return;
  }
  _hideIfEmpty(ctx, true);

  const labels = series.map(r => r.date);
  const actual = series.map(r => r.revenue);
  const forecast = new Array(labels.length).fill(null);

  // Monthly forecast steps from the last real data point to the payback date.
  const avgDaily = fin.payback?.avg_daily_revenue || 0;
  if (avgDaily > 0 && actual[actual.length - 1] < invested) {
    forecast[forecast.length - 1] = actual[actual.length - 1];
    let cum = actual[actual.length - 1];
    let [y, m] = labels[labels.length - 1].split('-').map(Number);
    let guard = 0;
    while (cum < invested && guard < 600) {
      m += 1;
      if (m > 12) { m = 1; y += 1; }
      cum = Math.min(cum + avgDaily * 30.44, invested);
      labels.push(`${y}-${String(m).padStart(2, '0')}-01`);
      actual.push(null);
      forecast.push(cum);
      guard += 1;
    }
  }

  charts.payback = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: (window.T?.chart_cumulative_revenue || 'Revenue ({currency})').replace('{currency}', CUR()), data: actual, borderColor: CHART_COLORS.actualLine, backgroundColor: 'rgba(245,166,35,0.15)', fill: true, pointRadius: 0, borderWidth: 2 },
        { label: (window.T?.chart_forecast || 'Forecast ({currency})').replace('{currency}', CUR()), data: forecast, borderColor: CHART_COLORS.actualLine, borderDash: [5, 5], pointRadius: 0, borderWidth: 1.5, fill: false },
        { label: (window.T?.chart_investment || 'Investment ({currency})').replace('{currency}', CUR()), data: labels.map(() => invested), borderColor: CHART_COLORS.targetLine, borderDash: [6, 4], pointRadius: 0, fill: false },
      ],
    },
    options: {
      plugins: {
        tooltip: { callbacks: {
          title: items => fmtDate(items[0].label),
          label: item => `${item.dataset.label}: ${fmtMoney(item.parsed.y)}`,
        } },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 14, callback(v) { return fmtDate(this.getLabelForValue(v)); } } },
        y: { beginAtZero: true, ticks: { callback: v => fmtMoney(v) } },
      },
    },
  });
}

function renderTariffTrend(data) {
  destroy('tariff');
  const ctx = document.getElementById('chart-tariff');
  if (!ctx) return;
  const bills = data.grid?.bills || {};
  let imps = (bills.import || []).filter(b => b.kwh > 0);
  let exps = (bills.export || []).filter(b => b.kwh > 0);
  if (typeof data.year === 'number') {
    const ys = String(data.year);
    const inYear = (b) => b.period_start.slice(0, 4) <= ys && ys <= b.period_end.slice(0, 4);
    imps = imps.filter(inYear);
    exps = exps.filter(inYear);
  } else if (data.period) {
    const inPeriod = (b) => b.period_start <= data.period.to && data.period.from <= b.period_end;
    imps = imps.filter(inPeriod);
    exps = exps.filter(inPeriod);
  }
  if (!_hideIfEmpty(ctx, imps.length + exps.length > 0)) return;

  // One step per billing period: the price is constant within a bill.
  const keyOf = (b) => `${b.period_start}|${b.period_end}`;
  const periods = [...new Map([...imps, ...exps].map(b => [keyOf(b), b])).values()]
    .sort((a, b) => (a.period_start < b.period_start ? -1 : 1));
  const names = window.T?.months_short || ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const labelOf = (b) => {
    const sm = names[parseInt(b.period_start.slice(5, 7), 10) - 1];
    const em = names[parseInt(b.period_end.slice(5, 7), 10) - 1];
    const yy = b.period_end.slice(2, 4);
    return sm === em ? `${sm} ${yy}` : `${sm}-${em} ${yy}`;
  };
  const sub = PRICE_SUBUNIT[CUR()];
  const factor = sub ? 100 : 1;
  const unit = sub || CUR();
  const priceIn = (pool) => periods.map(p => {
    const bill = pool.find(b => keyOf(b) === keyOf(p));
    return bill ? bill.amount / bill.kwh * factor : null;
  });

  charts.tariff = new Chart(ctx, {
    type: 'line',
    data: {
      labels: periods.map(labelOf),
      datasets: [
        { label: `${window.T?.chart_import || 'Grid import'} (${unit}/kWh)`, data: priceIn(imps), borderColor: CHART_COLORS.targetLine, backgroundColor: 'rgba(52,152,219,0.12)', stepped: true, spanGaps: true },
        { label: `${window.T?.chart_export || 'Grid export'} (${unit}/kWh)`, data: priceIn(exps), borderColor: CHART_COLORS.actualLine, backgroundColor: 'rgba(245,166,35,0.12)', stepped: true, spanGaps: true },
      ],
    },
    options: {
      plugins: {
        tooltip: { callbacks: { label: i => `${i.dataset.label}: ${i.parsed.y.toLocaleString(MONEY_LOC(), { maximumFractionDigits: 1 })} ${unit}/kWh` } },
      },
      scales: { y: { beginAtZero: true, ticks: { callback: v => `${v} ${unit}` } } },
    },
  });
}

function _hideIfEmpty(ctx, show) {
  if (!ctx) return false;
  const card = ctx.closest('.card');
  if (card) card.style.display = show ? '' : 'none';
  return show;
}

function renderEnergyFlows(data) {
  destroy('energy-flows');
  const ctx = document.getElementById('chart-energy-flows');
  const periods = data.grid?.periods || [];
  if (!_hideIfEmpty(ctx, periods.length > 0)) return;
  const labels = periods.map(periodLabel);
  charts['energy-flows'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: window.T?.chart_self_consumption || 'Self-consumption', data: periods.map(p => p.self_consumed_kwh), backgroundColor: CHART_COLORS.actual, stack: 'pv' },
        { label: window.T?.chart_export || 'Grid export', data: periods.map(p => p.exported_kwh), backgroundColor: CHART_COLORS.good, stack: 'pv' },
        { label: window.T?.chart_import || 'Grid import', data: periods.map(p => p.imported_kwh), backgroundColor: 'rgba(52,152,219,0.75)', stack: 'grid' },
      ],
    },
    options: {
      plugins: {
        tooltip: { callbacks: { label: item => `${item.dataset.label}: ${fmtKwh(item.parsed.y)}` } },
      },
      scales: {
        x: { stacked: true },
        y: { stacked: true, beginAtZero: true, ticks: { callback: v => fmtKwh(v) } },
      },
    },
  });
}

function renderSelfRatio(data) {
  destroy('self-ratio');
  const ctx = document.getElementById('chart-self-ratio');
  const periods = data.grid?.periods || [];
  if (!_hideIfEmpty(ctx, periods.length > 0)) return;
  const labels = periods.map(periodLabel);
  const values = periods.map(p => p.self_consumption_pct);
  charts['self-ratio'] = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: window.T?.chart_self_ratio || 'Self-consumption rate', data: values,
        borderColor: CHART_COLORS.actualLine,
        backgroundColor: 'rgba(245,166,35,0.18)',
        fill: true, tension: 0.25, pointRadius: 4,
      }],
    },
    options: {
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: item => `${item.parsed.y.toLocaleString(MONEY_LOC(), {maximumFractionDigits: 1})} %` } },
      },
      scales: { y: { beginAtZero: true, suggestedMax: 100, ticks: { callback: v => `${v} %` } } },
    },
  });
}

function renderAutarky(data) {
  destroy('autarky');
  const ctx = document.getElementById('chart-autarky');
  if (!ctx) return;
  const periods = data.grid?.periods || [];
  if (!_hideIfEmpty(ctx, periods.length > 0)) return;
  const autarky = periods.map(p => {
    const cons = p.self_consumed_kwh + p.imported_kwh;
    return cons > 0 ? p.self_consumed_kwh / cons * 100 : null;
  });
  charts.autarky = new Chart(ctx, {
    type: 'line',
    data: {
      labels: periods.map(periodLabel),
      datasets: [
        { label: window.T?.chart_autarky_self_sufficiency || 'Self-sufficiency (share of consumption)', data: autarky, borderColor: CHART_COLORS.good, backgroundColor: 'rgba(76,175,80,0.12)', fill: true, tension: 0.25 },
        { label: window.T?.chart_autarky_self_consumption || 'Self-consumption (share of production)', data: periods.map(p => p.self_consumption_pct), borderColor: CHART_COLORS.actualLine, tension: 0.25, fill: false },
      ],
    },
    options: {
      plugins: { tooltip: { callbacks: { label: i => `${i.dataset.label}: ${i.parsed.y.toLocaleString(MONEY_LOC(), { maximumFractionDigits: 1 })} %` } } },
      scales: { y: { beginAtZero: true, suggestedMax: 100, ticks: { callback: v => `${v} %` } } },
    },
  });
}

function renderFinanceFlow(data) {
  destroy('finance-flow');
  const ctx = document.getElementById('chart-finance-flow');
  const periods = data.grid?.periods || [];
  if (!_hideIfEmpty(ctx, periods.length > 0)) return;
  const labels = periods.map(periodLabel);
  charts['finance-flow'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: window.T?.chart_import_costs || 'Import costs', data: periods.map(p => -p.import_cost), backgroundColor: 'rgba(231,76,60,0.8)' },
        { label: window.T?.chart_self_consumption_saved || 'Self-consumption saved', data: periods.map(p => p.self_consumption_savings), backgroundColor: CHART_COLORS.actual },
        { label: window.T?.chart_export || 'Grid export', data: periods.map(p => p.export_credit), backgroundColor: CHART_COLORS.good },
      ],
    },
    options: {
      plugins: {
        tooltip: { callbacks: { label: item => `${item.dataset.label}: ${fmtMoney(Math.abs(item.parsed.y))}` } },
      },
      scales: {
        x: { stacked: true },
        y: { stacked: true, ticks: { callback: v => fmtMoney(v) } },
      },
    },
  });
}

function renderSavingsVsNoPv(data) {
  destroy('savings-vs-nopv');
  const ctx = document.getElementById('chart-savings-vs-nopv');
  if (!ctx) return;
  const periods = data.grid?.periods || [];
  if (!_hideIfEmpty(ctx, periods.length > 0)) return;
  const labels = periods.map(periodLabel);
  const withoutPv = periods.map(p => p.import_cost + p.self_consumption_savings);
  const withPvNet = periods.map(p => Math.max(0, p.import_cost - p.export_credit));
  const savings = periods.map(p => p.self_consumption_savings + p.export_credit);
  charts['savings-vs-nopv'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: window.T?.chart_without_pv || 'Without PV', data: withoutPv, backgroundColor: 'rgba(231,76,60,0.75)' },
        { label: window.T?.chart_with_pv_net || 'With PV (net)', data: withPvNet, backgroundColor: CHART_COLORS.actual },
        { label: window.T?.chart_savings || 'Savings', data: savings, backgroundColor: CHART_COLORS.good },
      ],
    },
    options: {
      plugins: {
        tooltip: { callbacks: { label: item => `${item.dataset.label}: ${fmtMoney(item.parsed.y)}` } },
      },
      scales: { y: { beginAtZero: true, ticks: { callback: v => fmtMoney(v) } } },
    },
  });
}

function renderSpecificYield(data) {
  destroy('spec-yield');
  const ctx = document.getElementById('chart-spec-yield');
  if (!ctx) return;
  const cmp = data.specific_yield_comparison;
  if (!cmp || !Object.keys(cmp).length) { _hideIfEmpty(ctx, false); return; }
  _hideIfEmpty(ctx, true);

  const sortedYears = Object.keys(cmp).sort();
  const currentYear = String(new Date().getFullYear());
  const currentMonth = new Date().getMonth();
  const ordered = [...sortedYears.filter(y => y !== currentYear), currentYear].filter(y => sortedYears.includes(y));

  const datasets = ordered.map((year, i) => {
    const isCurrent = year === currentYear;
    const color = isCurrent ? CHART_COLORS.actualLine : CHART_COLORS.targetLine;
    const vals = cmp[year];
    const firstNonZero = vals.findIndex(v => v > 0);
    const chartData = vals.map((v, mi) => {
      if (firstNonZero >= 0 && mi < firstNonZero) return null;
      if (isCurrent && mi > currentMonth) return null;
      return v;
    });
    return {
      label: year,
      data: chartData,
      borderColor: color,
      backgroundColor: color + (isCurrent ? '22' : '18'),
      borderWidth: isCurrent ? 2.5 : 1.5,
      tension: 0.25,
      fill: false,
      order: isCurrent ? 0 : ordered.length - i,
    };
  });

  charts['spec-yield'] = new Chart(ctx, {
    type: 'line',
    data: { labels: localizeMonths(data.months), datasets },
    options: {
      plugins: {
        tooltip: { callbacks: { label: item => `${item.dataset.label}: ${item.parsed.y} kWh/kWp` } },
      },
      scales: { y: { beginAtZero: true, ticks: { callback: v => `${v} kWh/kWp` } } },
    },
  });
}

function renderMonthlyBand(data) {
  destroy('monthly-band');
  const ctx = document.getElementById('chart-monthly-band');
  if (!ctx) return;
  const note = document.getElementById('degradation-note');
  if (note) note.innerHTML = '';
  const band = data.monthly_band;
  if (!band || !band.months.length) { _hideIfEmpty(ctx, false); return; }
  _hideIfEmpty(ctx, true);

  const T = window.T || {};
  const years = band.prior_years;
  const span = years.length > 1 ? `${years[0]}-${years[years.length - 1]}` : String(years[0]);
  const bandLabel = (T.chart_band_range || 'Previous years {years} (min-max)').replace('{years}', span);

  charts['monthly-band'] = new Chart(ctx, {
    type: 'line',
    data: {
      labels: localizeMonths(band.months),
      datasets: [
        { label: bandLabel, data: band.max, borderColor: CHART_COLORS.targetLine + '55', backgroundColor: CHART_COLORS.targetLine + '2e', borderWidth: 1, pointRadius: 0, fill: '+1', tension: 0.25, order: 4 },
        { label: bandLabel, data: band.min, borderColor: CHART_COLORS.targetLine + '55', backgroundColor: CHART_COLORS.targetLine + '2e', borderWidth: 1, pointRadius: 0, fill: false, tension: 0.25, order: 3 },
        { label: T.label_median || 'Median', data: band.median, borderColor: CHART_COLORS.muted, borderWidth: 1, borderDash: [4, 3], pointRadius: 0, fill: false, tension: 0.25, order: 2 },
        { label: String(band.current_year), data: band.current, borderColor: CHART_COLORS.actualLine, backgroundColor: CHART_COLORS.actualLine + '22', borderWidth: 2.5, fill: false, tension: 0.25, order: 1 },
      ],
    },
    options: {
      plugins: {
        legend: { labels: { filter: item => item.datasetIndex !== 1 } },
        tooltip: { callbacks: { label: item => `${item.dataset.label}: ${fmtKwh(item.parsed.y)}` } },
      },
      scales: { y: { beginAtZero: true, ticks: { callback: v => fmtKwh(v) } } },
    },
  });

  const deg = data.degradation;
  if (note && deg) {
    const down = deg.pct_per_year < 0;
    const pct = Math.abs(deg.pct_per_year).toLocaleString(MONEY_LOC(), { maximumFractionDigits: 1 });
    const tpl = T.chart_degradation_note
      || 'Specific yield {from} vs {to}: {pct} per year, based on {months} shared full months.';
    note.innerHTML = tpl
      .replace('{from}', deg.from_year)
      .replace('{to}', deg.to_year)
      .replace('{pct}', `<span class="${down ? 'bad' : 'good'}">${down ? '-' : '+'}${pct} %</span>`)
      .replace('{months}', deg.month_count);
  }
}

function renderForecast(data) {
  destroy('forecast');
  const ctx = document.getElementById('chart-forecast');
  if (!ctx) return;
  const f = data.forecast;
  if (!f) { _hideIfEmpty(ctx, false); return; }
  _hideIfEmpty(ctx, true);

  const T = window.T || {};
  const lastClosed = f.from_month - 2;
  const projection = f.cumulative.map((v, i) => (i >= Math.max(lastClosed, 0) ? v : null));
  const actualCum = data.cumulative_actual.map((v, i) => (i < f.from_month ? v : null));
  const now = new Date();
  const monthIdx = now.getMonth() + (now.getDate() - 1) / 30;

  charts.forecast = new Chart(ctx, {
    type: 'line',
    data: {
      labels: localizeMonths(data.months),
      datasets: [
        { label: T.chart_cumulative_actual || 'Actual cumul.', data: actualCum, borderColor: CHART_COLORS.actualLine, backgroundColor: 'rgba(245,166,35,0.15)', fill: true, tension: 0.2 },
        { label: T.chart_forecast_projection || 'Projection', data: projection, borderColor: CHART_COLORS.actualLine, borderDash: [5, 4], pointRadius: 0, fill: false, tension: 0.2 },
        { label: T.chart_forecast_year_target || 'Annual target', data: f.cumulative_target, borderColor: CHART_COLORS.targetLine, borderDash: [2, 3], pointRadius: 0, fill: false, tension: 0.2 },
      ],
    },
    options: {
      plugins: {
        tooltip: { callbacks: { label: item => `${item.dataset.label}: ${fmtKwh(item.parsed.y)}` } },
      },
      scales: { y: { beginAtZero: true, ticks: { callback: v => fmtKwh(v) } } },
    },
    plugins: [todayMarker(monthIdx)],
  });

  const out = document.getElementById('forecast-note');
  if (out) {
    const delta = f.year_end_kwh - f.year_end_target;
    const cls = delta >= 0 ? 'good' : 'bad';
    const pace = f.pace_pct.toLocaleString(MONEY_LOC(), { maximumFractionDigits: 0 });
    const tpl = T.chart_forecast_note || 'Year-end projection {kwh}, target {target} ({delta}). Pace so far: {pace} % of target.';
    const html = tpl
      .replace('{kwh}', `<strong>${fmtKwh(f.year_end_kwh)}</strong>`)
      .replace('{target}', fmtKwh(f.year_end_target))
      .replace('{delta}', `<span class="${cls}">${delta >= 0 ? '+' : '-'}${fmtKwh(Math.abs(delta))}</span>`)
      .replace('{pace}', pace);
    out.innerHTML = html;
  }
}

function renderDurationCurve(data) {
  destroy('duration');
  const ctx = document.getElementById('chart-duration');
  if (!ctx) return;
  const days = (data.daily || []).filter(d => d.kwh > 0).sort((a, b) => b.kwh - a.kwh);
  if (days.length < 14) { _hideIfEmpty(ctx, false); return; }
  _hideIfEmpty(ctx, true);

  const T = window.T || {};
  const total = days.reduce((s, d) => s + d.kwh, 0);
  let run = 0;
  const share = days.map(d => { run += d.kwh; return total > 0 ? (run / total) * 100 : 0; });

  charts.duration = new Chart(ctx, {
    type: 'line',
    data: {
      labels: days.map((_, i) => i + 1),
      datasets: [
        { label: T.chart_daily_kwh || 'Daily kWh', data: days.map(d => d.kwh), borderColor: CHART_COLORS.actualLine, backgroundColor: 'rgba(245,166,35,0.15)', pointRadius: 0, fill: true, tension: 0.1, yAxisID: 'y' },
        { label: T.chart_duration_share || 'Cumulative share', data: share, borderColor: CHART_COLORS.targetLine, pointRadius: 0, borderWidth: 2, fill: false, tension: 0.1, yAxisID: 'y1' },
      ],
    },
    options: {
      interaction: { mode: 'index', intersect: false },
      plugins: {
        tooltip: { callbacks: {
          title: items => `${T.chart_duration_rank || 'Day'} ${items[0].label} · ${fmtDate(days[items[0].dataIndex].date)}`,
          label: item => (item.dataset.yAxisID === 'y1'
            ? `${item.dataset.label}: ${item.parsed.y.toLocaleString(MONEY_LOC(), { maximumFractionDigits: 1 })} %`
            : `${item.dataset.label}: ${fmtKwh(item.parsed.y)}`),
        } },
      },
      scales: {
        x: { title: { display: true, text: T.chart_duration_x || 'Days sorted by yield' }, ticks: { maxTicksLimit: 12 } },
        y: { beginAtZero: true, position: 'left', ticks: { callback: v => fmtKwh(v) } },
        y1: { beginAtZero: true, max: 100, position: 'right', grid: { drawOnChartArea: false }, ticks: { callback: v => `${v} %` } },
      },
    },
  });
}

window.SolarCharts = {
  renderKpis, renderMonthly, renderDeviation, renderCumulative,
  renderDaily, renderHeatmap, renderDistribution, renderYearComparison,
  renderTopDays, renderDayQuality, renderSpecificYield, renderMonthlyBand,
  renderForecast, renderDurationCurve,
  renderPayback, renderEnergyFlows, renderSelfRatio, renderFinanceFlow,
  renderSavingsVsNoPv, renderTariffTrend, renderAutarky,
};
