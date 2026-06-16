/* ── Dados brutos ── */
const RAW_DATA = [
  { id_entrega: 301, transportadora: 'RotaMax',  regiao: 'Sudeste',      prazo_dias: 3, dias_reais: 7  },
  { id_entrega: 302, transportadora: 'ViaCargo', regiao: 'Sul',          prazo_dias: 5, dias_reais: 5  },
  { id_entrega: 303, transportadora: 'FlashLog', regiao: 'Nordeste',     prazo_dias: 4, dias_reais: 9  },
  { id_entrega: 304, transportadora: 'RotaMax',  regiao: 'Norte',        prazo_dias: 6, dias_reais: 4  },
  { id_entrega: 305, transportadora: 'ViaCargo', regiao: 'Centro-Oeste', prazo_dias: 2, dias_reais: 6  },
  { id_entrega: 306, transportadora: 'FlashLog', regiao: 'Sul',          prazo_dias: 5, dias_reais: 12 },
  { id_entrega: 307, transportadora: 'RotaMax',  regiao: 'Sul',          prazo_dias: 6, dias_reais: 9  },
  { id_entrega: 308, transportadora: 'ViaCargo', regiao: 'Sudeste',      prazo_dias: 3, dias_reais: 4  },
  { id_entrega: 309, transportadora: 'FlashLog', regiao: 'Norte',        prazo_dias: 5, dias_reais: 5  },
  { id_entrega: 310, transportadora: 'ViaCargo', regiao: 'Nordeste',     prazo_dias: 4, dias_reais: 8  },
];

/* Calcula desvio e status para cada entrega */
RAW_DATA.forEach(d => {
  d.desvio = d.dias_reais - d.prazo_dias;
  d.status  = d.desvio > 0 ? 'Atrasado' : d.desvio < 0 ? 'Antecipado' : 'No prazo';
});

/* ── Estado global ── */
let filtered  = [...RAW_DATA];
let sortKey   = 'desvio';
let sortDir   = -1;
let barChartInst = null;

/* ── Paleta de cores por transportadora / região ── */
const CARRIER_COLORS = { RotaMax: '#7c6dff', ViaCargo: '#4da6ff', FlashLog: '#f0a030' };
const REGION_COLORS  = { Sudeste: '#7c6dff', Sul: '#4da6ff', Nordeste: '#f0a030', Norte: '#3dd68c', 'Centro-Oeste': '#e85555' };

/* ════════════════════════════════════
   FILTROS
════════════════════════════════════ */
function applyFilters() {
  const t = document.getElementById('filtTransportadora').value;
  const r = document.getElementById('filtRegiao').value;
  const s = document.getElementById('filtStatus').value;
  filtered = RAW_DATA.filter(d =>
    (!t || d.transportadora === t) &&
    (!r || d.regiao === r) &&
    (!s || d.status === s)
  );
  render();
}

function resetFilters() {
  document.getElementById('filtTransportadora').value = '';
  document.getElementById('filtRegiao').value         = '';
  document.getElementById('filtStatus').value         = '';
  filtered = [...RAW_DATA];
  render();
}

/* ════════════════════════════════════
   ORDENAÇÃO DA TABELA
════════════════════════════════════ */
function sortTable(key) {
  if (sortKey === key) sortDir *= -1;
  else { sortKey = key; sortDir = -1; }
  filtered.sort((a, b) => (a[key] - b[key]) * sortDir);
  renderTable();
}

/* ════════════════════════════════════
   RENDER PRINCIPAL — chama todos os blocos
════════════════════════════════════ */
function render() {
  renderKPIs();
  renderAlerts();
  renderCarrierBars();
  renderDonut();
  renderRegions();
  renderPriority();
  renderTable();
  renderBarChart();
}

/* ════════════════════════════════════
   KPI CARDS
════════════════════════════════════ */
function renderKPIs() {
  const total      = filtered.length;
  const atrasadas  = filtered.filter(d => d.status === 'Atrasado').length;
  const pct        = total ? Math.round(atrasadas / total * 100) : 0;
  const avgDesvio  = total ? +(filtered.reduce((s, d) => s + d.desvio, 0) / total).toFixed(1) : 0;
  const maxDesvio  = total ? Math.max(...filtered.map(d => d.desvio)) : 0;

  document.getElementById('kpiGrid').innerHTML = `
    <div class="kpi-card danger">
      <div class="kpi-label">🚨 Entregas atrasadas</div>
      <div class="kpi-value">${atrasadas}</div>
      <div class="kpi-sub">de ${total} no filtro atual</div>
    </div>
    <div class="kpi-card ${pct >= 60 ? 'danger' : pct >= 40 ? 'warning' : 'success'}">
      <div class="kpi-label">📈 Taxa de atraso</div>
      <div class="kpi-value">${pct}%</div>
      <div class="kpi-sub">${pct >= 60 ? 'Crítico' : pct >= 40 ? 'Atenção' : 'Aceitável'}</div>
    </div>
    <div class="kpi-card warning">
      <div class="kpi-label">⏱ Desvio médio</div>
      <div class="kpi-value">${avgDesvio > 0 ? '+' : ''}${avgDesvio}d</div>
      <div class="kpi-sub">dias além do prazo</div>
    </div>
    <div class="kpi-card ${maxDesvio > 5 ? 'danger' : 'warning'}">
      <div class="kpi-label">🔺 Maior atraso</div>
      <div class="kpi-value">+${maxDesvio}d</div>
      <div class="kpi-sub">pior caso no filtro</div>
    </div>
    <div class="kpi-card success">
      <div class="kpi-label">✅ No prazo / antec.</div>
      <div class="kpi-value">${total - atrasadas}</div>
      <div class="kpi-sub">${total ? Math.round((total - atrasadas) / total * 100) : 0}% das entregas</div>
    </div>
  `;
}

/* ════════════════════════════════════
   ALERTAS AUTOMÁTICOS
════════════════════════════════════ */
function renderAlerts() {
  const cont      = document.getElementById('alertContainer');
  const atrasadas = filtered.filter(d => d.status === 'Atrasado');
  const worsts    = [...atrasadas].sort((a, b) => b.desvio - a.desvio).slice(0, 2);
  let html = '';

  if (atrasadas.length > 0) {
    html += `<div class="alert alert-danger">
      <span class="alert-icon">⚠️</span>
      <strong>${atrasadas.length} entrega(s) atrasada(s)</strong> no conjunto filtrado.
      Maior desvio: <strong>+${worsts[0].desvio} dias</strong>
      (ID ${worsts[0].id_entrega} — ${worsts[0].transportadora}, ${worsts[0].regiao}).
    </div>`;
  }

  const flashlogLate = filtered.filter(d => d.transportadora === 'FlashLog' && d.status === 'Atrasado');
  if (flashlogLate.length >= 2) {
    html += `<div class="alert alert-warning">
      <span class="alert-icon">⚡</span>
      FlashLog apresenta <strong>${flashlogLate.length} atrasos</strong> no conjunto atual — monitoramento recomendado.
    </div>`;
  }

  cont.innerHTML = html;
}

/* ════════════════════════════════════
   BARRAS HORIZONTAIS — TRANSPORTADORAS
════════════════════════════════════ */
function renderCarrierBars() {
  const carriers = ['RotaMax', 'ViaCargo', 'FlashLog'];
  const el = document.getElementById('carrierBars');

  const rows = carriers.map(c => {
    const mine   = filtered.filter(d => d.transportadora === c);
    const late   = mine.filter(d => d.status === 'Atrasado');
    const pct    = mine.length ? Math.round(late.length / mine.length * 100) : 0;
    const avgDev = mine.length ? +(mine.reduce((s, d) => s + d.desvio, 0) / mine.length).toFixed(1) : 0;
    return { c, mine: mine.length, late: late.length, pct, avgDev };
  }).filter(r => r.mine > 0);

  if (!rows.length) { el.innerHTML = '<div class="no-data">Sem dados.</div>'; return; }

  const maxPct = Math.max(...rows.map(r => r.pct), 1);

  el.innerHTML = rows.sort((a, b) => b.pct - a.pct).map(r => {
    const col = r.pct >= 60 ? '#e85555' : r.pct >= 40 ? '#f0a030' : '#3dd68c';
    return `<div class="hbar-row">
      <div class="hbar-meta">
        <span class="hbar-label" style="color:${CARRIER_COLORS[r.c] || 'var(--text)'}">${r.c}</span>
        <span class="hbar-stat">${r.late}/${r.mine} atrasadas · desvio médio ${r.avgDev > 0 ? '+' : ''}${r.avgDev}d</span>
      </div>
      <div class="hbar-track">
        <div class="hbar-fill" style="width:${Math.round(r.pct / maxPct * 100)}%;background:${col}"></div>
      </div>
      <div style="font-size:11px;color:${col};font-weight:700;margin-top:2px">${r.pct}% de atraso</div>
    </div>`;
  }).join('');
}

/* ════════════════════════════════════
   DONUT — STATUS GERAL
════════════════════════════════════ */
function renderDonut() {
  const total = filtered.length || 1;
  const segments = [
    { label: 'Atrasado',   val: filtered.filter(d => d.status === 'Atrasado').length,   color: '#e85555' },
    { label: 'No prazo',   val: filtered.filter(d => d.status === 'No prazo').length,   color: '#4da6ff' },
    { label: 'Antecipado', val: filtered.filter(d => d.status === 'Antecipado').length, color: '#3dd68c' },
  ].filter(s => s.val > 0);

  const svg    = document.getElementById('donutSvg');
  const cx = 65, cy = 65, r = 52, inner = 34;
  let startAngle = -Math.PI / 2;
  let paths = '';
  const total2 = segments.reduce((s, x) => s + x.val, 0) || 1;

  segments.forEach(seg => {
    const angle = (seg.val / total2) * 2 * Math.PI;
    const x1  = cx + r     * Math.cos(startAngle);
    const y1  = cy + r     * Math.sin(startAngle);
    const x2  = cx + r     * Math.cos(startAngle + angle);
    const y2  = cy + r     * Math.sin(startAngle + angle);
    const xi1 = cx + inner * Math.cos(startAngle + angle);
    const yi1 = cy + inner * Math.sin(startAngle + angle);
    const xi2 = cx + inner * Math.cos(startAngle);
    const yi2 = cy + inner * Math.sin(startAngle);
    const large = angle > Math.PI ? 1 : 0;
    paths += `<path d="M${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${large},1 ${x2.toFixed(1)},${y2.toFixed(1)} L${xi1.toFixed(1)},${yi1.toFixed(1)} A${inner},${inner} 0 ${large},0 ${xi2.toFixed(1)},${yi2.toFixed(1)} Z" fill="${seg.color}" opacity="0.9"/>`;
    startAngle += angle;
  });

  const lateP = Math.round(filtered.filter(d => d.status === 'Atrasado').length / total * 100);
  svg.innerHTML = paths +
    `<text x="${cx}" y="${cy - 5}"  text-anchor="middle" font-size="20" font-weight="700" fill="#e8ecf4">${lateP}%</text>` +
    `<text x="${cx}" y="${cy + 11}" text-anchor="middle" font-size="10" fill="#8b96b0">atrasados</text>`;

  document.getElementById('donutLegend').innerHTML = segments.map(s => `
    <div class="legend-row">
      <span class="legend-dot" style="background:${s.color}"></span>
      <span style="color:var(--text2)">${s.label}</span>
      <span style="margin-left:auto;font-weight:600;color:var(--text)">${s.val}</span>
      <span style="color:var(--text3);font-size:10px;margin-left:4px">(${Math.round(s.val / total * 100)}%)</span>
    </div>`).join('');
}

/* ════════════════════════════════════
   CARDS DE REGIÃO
════════════════════════════════════ */
function renderRegions() {
  const regions = [...new Set(RAW_DATA.map(d => d.regiao))];
  const el      = document.getElementById('regionGrid');

  const rows = regions.map(r => {
    const mine   = filtered.filter(d => d.regiao === r);
    if (!mine.length) return null;
    const late   = mine.filter(d => d.status === 'Atrasado').length;
    const pct    = Math.round(late / mine.length * 100);
    const avgDev = +(mine.reduce((s, d) => s + d.desvio, 0) / mine.length).toFixed(1);
    return { r, mine: mine.length, late, pct, avgDev };
  }).filter(Boolean).sort((a, b) => b.pct - a.pct);

  if (!rows.length) { el.innerHTML = '<div class="no-data">Sem dados.</div>'; return; }

  el.innerHTML = rows.map((row, i) => {
    const col      = row.pct >= 60 ? '#e85555' : row.pct >= 40 ? '#f0a030' : '#3dd68c';
    const rankIcon = i === 0 ? '🔴' : i === 1 ? '🟠' : '🟢';
    return `<div class="region-card">
      <div class="region-name">${rankIcon} ${row.r}</div>
      <div class="region-stats">${row.mine} entrega(s) · ${row.late} atrasada(s)</div>
      <div class="region-rate" style="color:${col}">${row.pct}%</div>
      <div style="font-size:10px;color:var(--text3)">desvio médio ${row.avgDev > 0 ? '+' : ''}${row.avgDev}d</div>
      <div class="region-accent" style="background:${col}"></div>
    </div>`;
  }).join('');
}

/* ════════════════════════════════════
   LISTA DE PRIORIDADES
════════════════════════════════════ */
function renderPriority() {
  const el   = document.getElementById('priorityList');
  const late = filtered.filter(d => d.status === 'Atrasado').sort((a, b) => b.desvio - a.desvio).slice(0, 5);

  if (!late.length) {
    el.innerHTML = '<div class="no-data" style="padding:20px">Nenhuma entrega atrasada no filtro atual. ✅</div>';
    return;
  }

  const rankClass = ['rank-1', 'rank-2', 'rank-3'];

  el.innerHTML = late.map((d, i) => `
    <div class="priority-item">
      <div class="priority-rank ${rankClass[i] || 'rank-3'}">${i + 1}</div>
      <div class="priority-info">
        <div class="priority-main">Entrega #${d.id_entrega} — ${d.transportadora}</div>
        <div class="priority-sub">${d.regiao} · prazo: ${d.prazo_dias}d · realizado: ${d.dias_reais}d</div>
      </div>
      <div class="priority-badge">+${d.desvio} dias</div>
    </div>`).join('');
}

/* ════════════════════════════════════
   TABELA COMPLETA
════════════════════════════════════ */
function renderTable() {
  const tbody  = document.getElementById('tableBody');
  const noData = document.getElementById('noData');
  const sorted = [...filtered].sort((a, b) => (a[sortKey] - b[sortKey]) * sortDir);

  document.getElementById('tableCount').textContent = `${sorted.length} registro(s)`;

  if (!sorted.length) { tbody.innerHTML = ''; noData.style.display = 'block'; return; }
  noData.style.display = 'none';

  tbody.innerHTML = sorted.map(d => {
    const desvio = d.desvio;
    const barW   = Math.min(Math.abs(desvio) / 10 * 100, 100);

    const statusHtml = d.status === 'Atrasado'
      ? `<span class="status-badge badge-late">⚠ Atrasado</span>`
      : d.status === 'Antecipado'
        ? `<span class="status-badge badge-ok">↑ Antecipado</span>`
        : `<span class="status-badge badge-exact">✓ No prazo</span>`;

    const desvioHtml = desvio > 0
      ? `<span class="days-over">+${desvio}d</span>`
      : desvio < 0
        ? `<span class="days-under">${desvio}d</span>`
        : `<span style="color:var(--text3)">0d</span>`;

    const fillClass = desvio > 0 ? '' : 'ok';

    return `<tr>
      <td><span class="id-badge">#${d.id_entrega}</span></td>
      <td><span class="carrier-tag" style="color:${CARRIER_COLORS[d.transportadora] || 'var(--text)'}">${d.transportadora}</span></td>
      <td style="color:var(--text2)">${d.regiao}</td>
      <td class="days-val">${d.prazo_dias}d</td>
      <td class="days-val">${d.dias_reais}d</td>
      <td>${desvioHtml}<span class="delay-bar"><span class="delay-fill ${fillClass}" style="width:${barW}%"></span></span></td>
      <td>${statusHtml}</td>
    </tr>`;
  }).join('');
}

/* ════════════════════════════════════
   GRÁFICO DE BARRAS — Chart.js
════════════════════════════════════ */
function renderBarChart() {
  const ids    = filtered.map(d => `#${d.id_entrega}`);
  const prazos = filtered.map(d => d.prazo_dias);
  const reais  = filtered.map(d => d.dias_reais);
  const colors = filtered.map(d =>
    d.status === 'Atrasado'   ? 'rgba(232,85,85,0.85)'  :
    d.status === 'Antecipado' ? 'rgba(61,214,140,0.85)' :
                                 'rgba(77,166,255,0.85)'
  );

  if (barChartInst) barChartInst.destroy();
  if (!filtered.length) return;

  barChartInst = new Chart(document.getElementById('barChart'), {
    type: 'bar',
    data: {
      labels: ids,
      datasets: [
        {
          label: 'Prazo (dias)',
          data: prazos,
          backgroundColor: 'rgba(124,109,255,0.5)',
          borderColor: 'rgba(124,109,255,0.8)',
          borderWidth: 1, borderRadius: 4, borderSkipped: false
        },
        {
          label: 'Dias reais',
          data: reais,
          backgroundColor: colors,
          borderColor: colors.map(c => c.replace('0.85', '1')),
          borderWidth: 1, borderRadius: 4, borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1c2230',
          borderColor: '#3a4560',
          borderWidth: 1,
          titleColor: '#e8ecf4',
          bodyColor: '#8b96b0',
          callbacks: {
            label: ctx => {
              const d = filtered[ctx.dataIndex];
              if (ctx.datasetIndex === 1) {
                const dev = d.desvio;
                return `Dias reais: ${d.dias_reais} (${dev > 0 ? '+' + dev : dev}d vs prazo)`;
              }
              return `Prazo: ${d.prazo_dias} dias`;
            }
          }
        }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#8b96b0', font: { size: 11 } }, border: { color: 'rgba(255,255,255,.1)' } },
        y: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#8b96b0', font: { size: 11 }, stepSize: 2 }, border: { color: 'rgba(255,255,255,.1)' }, beginAtZero: true }
      }
    }
  });

  /* Legenda customizada */
  const existingLegend = document.getElementById('chartLegend');
  if (existingLegend) existingLegend.remove();

  const legendDiv = document.createElement('div');
  legendDiv.id = 'chartLegend';
  legendDiv.style.cssText = 'display:flex;gap:16px;flex-wrap:wrap;margin-bottom:10px;font-size:12px;color:#8b96b0';
  legendDiv.innerHTML = `
    <span style="display:flex;align-items:center;gap:5px"><span style="width:10px;height:10px;border-radius:2px;background:rgba(124,109,255,0.7);display:inline-block"></span>Prazo prometido</span>
    <span style="display:flex;align-items:center;gap:5px"><span style="width:10px;height:10px;border-radius:2px;background:#e85555;display:inline-block"></span>Atrasado</span>
    <span style="display:flex;align-items:center;gap:5px"><span style="width:10px;height:10px;border-radius:2px;background:#4da6ff;display:inline-block"></span>No prazo</span>
    <span style="display:flex;align-items:center;gap:5px"><span style="width:10px;height:10px;border-radius:2px;background:#3dd68c;display:inline-block"></span>Antecipado</span>
  `;

  const chartCard = document.getElementById('barChart').closest('.card');
  chartCard.querySelector('.card-title').insertAdjacentElement('afterend', legendDiv);
}

/* ════════════════════════════════════
   EXPORTAR CSV
════════════════════════════════════ */
function exportData() {
  const headers = ['id_entrega', 'transportadora', 'regiao', 'prazo_dias', 'dias_reais', 'desvio', 'status'];
  const csv = [headers.join(','), ...filtered.map(d => headers.map(h => d[h]).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'entregas_filtradas.csv'; a.click();
  URL.revokeObjectURL(url);
}

/* ── Inicialização ── */
render();