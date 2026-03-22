'use strict';

const HOUSTON = [-95.3698, 29.7604];
let map, crashData, intersectionData;
let activeCrashFilters = { year: 'all', severity: 'all', tier: 'all' };

// ── DANGER INDEX → COLOR ──────────────────────────────────────────────────
function dangerColor(idx) {
  if (idx >= 75) return '#ff2020';
  if (idx >= 50) return '#ff7b00';
  if (idx >= 25) return '#ffd700';
  return '#44cc44';
}

function severityColor(sev) {
  if (sev === 'fatal') return '#e84141';
  if (sev === 'incapacitating injury') return '#ff7b00';
  if (sev === 'non-incapacitating injury') return '#ffd700';
  return '#8891a4';
}

// ── FORMAT HELPERS ────────────────────────────────────────────────────────
function fmtNum(n) { return n.toLocaleString(); }
function capitalize(s) { return s.replace(/\b\w/g, c => c.toUpperCase()); }

// ── MAP INIT ─────────────────────────────────────────────────────────────
map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      'carto-dark': {
        type: 'raster',
        tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors © CARTO'
      }
    },
    layers: [{ id: 'carto-dark', type: 'raster', source: 'carto-dark' }]
  },
  center: HOUSTON,
  zoom: 10.5
});

map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

// ── LOAD DATA ─────────────────────────────────────────────────────────────
map.on('load', () => {
  Promise.all([
    fetch('data/pedestrian_crashes.geojson').then(r => r.json()),
    fetch('data/intersections_danger.geojson').then(r => r.json())
  ]).then(([crashes, intersections]) => {
    crashData = crashes;
    intersectionData = intersections;
    addSources(crashes, intersections);
    addLayers();
    updateStats();
    setupFilters();
    setupInteractions();
  });
});

function addSources(crashes, intersections) {
  map.addSource('crashes', { type: 'geojson', data: crashes });
  map.addSource('intersections', { type: 'geojson', data: intersections });
}

function addLayers() {
  // Crash dots
  map.addLayer({
    id: 'crashes-layer',
    type: 'circle',
    source: 'crashes',
    paint: {
      'circle-radius': ['case', ['==', ['get','severity'],'fatal'], 5, 3],
      'circle-color': [
        'match', ['get','severity'],
        'fatal', '#e84141',
        'incapacitating injury', '#ff7b00',
        'non-incapacitating injury', '#ffd700',
        '#8891a4'
      ],
      'circle-opacity': 0.75,
      'circle-stroke-width': 0.5,
      'circle-stroke-color': 'rgba(0,0,0,0.4)'
    }
  });

  // Intersection halos
  map.addLayer({
    id: 'intersections-halo',
    type: 'circle',
    source: 'intersections',
    paint: {
      'circle-radius': ['interpolate',['linear'],['get','danger_index'],0,12,100,32],
      'circle-color': [
        'interpolate',['linear'],['get','danger_index'],
        0,'#44cc44', 25,'#ffd700', 50,'#ff7b00', 75,'#ff2020'
      ],
      'circle-opacity': 0.15,
      'circle-blur': 0.8
    }
  });

  // Intersection main circles
  map.addLayer({
    id: 'intersections-layer',
    type: 'circle',
    source: 'intersections',
    paint: {
      'circle-radius': ['interpolate',['linear'],['get','danger_index'],0,8,100,22],
      'circle-color': [
        'interpolate',['linear'],['get','danger_index'],
        0,'#44cc44', 25,'#ffd700', 50,'#ff7b00', 75,'#ff2020'
      ],
      'circle-opacity': 0.9,
      'circle-stroke-width': 1.5,
      'circle-stroke-color': 'rgba(0,0,0,0.5)'
    }
  });

  // Intersection labels
  map.addLayer({
    id: 'intersections-labels',
    type: 'symbol',
    source: 'intersections',
    minzoom: 11,
    layout: {
      'text-field': ['get','danger_index'],
      'text-size': 9,
      'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
      'text-offset': [0, 0]
    },
    paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(0,0,0,0.6)', 'text-halo-width': 1 }
  });
}

// ── STATS ────────────────────────────────────────────────────────────────
function updateStats() {
  if (!crashData) return;
  const filter = getActiveFilter();
  const filtered = crashData.features.filter(filter);
  const fatalities = filtered.filter(f => f.properties.severity === 'fatal').length;
  const nightCrashes = filtered.filter(f => f.properties.lighting && f.properties.lighting.includes('dark')).length;
  const nightPct = filtered.length ? Math.round(nightCrashes / filtered.length * 100) : 0;

  animateNum('stat-fatalities', fatalities);
  animateNum('stat-crashes', filtered.length);
  animateNum('stat-intersections', intersectionData ? intersectionData.features.length : 0);
  document.getElementById('stat-night').textContent = nightPct + '%';
}

function animateNum(id, target) {
  const el = document.getElementById(id);
  const start = 0;
  const duration = 600;
  const startTime = performance.now();
  function step(now) {
    const t = Math.min((now - startTime) / duration, 1);
    el.textContent = fmtNum(Math.round(start + (target - start) * easeOut(t)));
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

// ── FILTER LOGIC ─────────────────────────────────────────────────────────
function getActiveFilter() {
  return f => {
    const p = f.properties;
    if (activeCrashFilters.year !== 'all' && String(p.year) !== activeCrashFilters.year) return false;
    if (activeCrashFilters.severity !== 'all') {
      if (activeCrashFilters.severity === 'fatal' && p.severity !== 'fatal') return false;
      if (activeCrashFilters.severity === 'incapacitating injury' && !['fatal','incapacitating injury'].includes(p.severity)) return false;
    }
    return true;
  };
}

function applyFilters() {
  if (!crashData || !intersectionData) return;
  const yearVal = document.getElementById('filter-year').value;
  const sevVal = document.getElementById('filter-severity').value;
  const tierVal = document.getElementById('filter-tier').value;
  activeCrashFilters = { year: yearVal, severity: sevVal, tier: tierVal };

  // Crash filter
  const crashFilter = ['all'];
  if (yearVal !== 'all') crashFilter.push(['==', ['get','year'], parseInt(yearVal)]);
  if (sevVal === 'fatal') crashFilter.push(['==', ['get','severity'], 'fatal']);
  if (sevVal === 'incapacitating injury') crashFilter.push(['in', ['get','severity'], ['literal',['fatal','incapacitating injury']]]);
  map.setFilter('crashes-layer', crashFilter.length > 1 ? crashFilter : null);

  // Intersection tier filter
  const intFilter = tierVal !== 'all' ? ['==', ['get','tier'], tierVal] : null;
  map.setFilter('intersections-layer', intFilter);
  map.setFilter('intersections-halo', intFilter);
  map.setFilter('intersections-labels', intFilter);

  updateStats();
}

function setupFilters() {
  document.getElementById('filter-year').addEventListener('change', applyFilters);
  document.getElementById('filter-severity').addEventListener('change', applyFilters);
  document.getElementById('filter-tier').addEventListener('change', applyFilters);
  document.getElementById('toggle-crashes').addEventListener('change', e => {
    map.setLayoutProperty('crashes-layer', 'visibility', e.target.checked ? 'visible' : 'none');
  });
  document.getElementById('toggle-intersections').addEventListener('change', e => {
    ['intersections-layer','intersections-halo','intersections-labels'].forEach(l =>
      map.setLayoutProperty(l, 'visibility', e.target.checked ? 'visible' : 'none'));
  });
}

// ── INTERACTIONS ──────────────────────────────────────────────────────────
function setupInteractions() {
  // Hover cursor
  map.on('mouseenter', 'intersections-layer', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'intersections-layer', () => map.getCanvas().style.cursor = '');
  map.on('mouseenter', 'crashes-layer', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'crashes-layer', () => map.getCanvas().style.cursor = '');

  // Click intersection
  map.on('click', 'intersections-layer', e => {
    const p = e.features[0].properties;
    showIntersectionDetail(p);
  });

  // Click crash
  map.on('click', 'crashes-layer', e => {
    const p = e.features[0].properties;
    showCrashDetail(p, e.lngLat);
  });

  document.getElementById('popup-close').addEventListener('click', () => {
    document.getElementById('popup-container').className = 'popup-hidden';
  });
  document.getElementById('info-close').addEventListener('click', () => {
    document.getElementById('info-panel').style.display = 'none';
    document.getElementById('about-panel').style.display = '';
  });
}

function showIntersectionDetail(p) {
  const panel = document.getElementById('info-panel');
  const about = document.getElementById('about-panel');
  panel.style.display = '';
  about.style.display = 'none';

  document.getElementById('info-title').textContent = p.name;
  const tierClass = 'tier-' + p.tier;
  document.getElementById('info-content').innerHTML = `
    <div style="margin-bottom:12px">
      <span class="tier-badge ${tierClass}">${capitalize(p.tier)} Risk</span>
    </div>
    <div class="danger-meter">
      <div class="danger-meter-label">
        <span>Danger Index</span>
        <span style="color:var(--text);font-weight:700">${p.danger_index}/100</span>
      </div>
      <div class="danger-meter-track">
        <div class="danger-meter-fill" style="width:${p.danger_index}%"></div>
      </div>
    </div>
    <div class="info-row"><span class="info-key">Total crashes (5 yr)</span><span class="info-value">${p.crash_count}</span></div>
    <div class="info-row"><span class="info-key">Fatalities</span><span class="info-value" style="color:#e84141">${p.fatality_count}</span></div>
    <div class="info-row"><span class="info-key">Serious injuries</span><span class="info-value">${p.serious_injury_count}</span></div>
    <div class="info-row"><span class="info-key">% at night</span><span class="info-value">${p.pct_at_night}%</span></div>
    <div class="info-row"><span class="info-key">Speed limit</span><span class="info-value">${p.speed_limit} mph</span></div>
    <div class="info-row"><span class="info-key">Missing infrastructure</span><span class="info-value">${capitalize(p.missing_infrastructure)}</span></div>
    <div class="info-row"><span class="info-key">Lighting score</span><span class="info-value">${p.lighting_score}/100</span></div>
    <div class="intervention-box">
      <h3>Recommended Intervention</h3>
      <p>${p.intervention}</p>
      <div class="reduction">Estimated ${p.estimated_reduction_pct}% crash reduction</div>
    </div>
  `;
}

function showCrashDetail(p, lngLat) {
  const popup = document.getElementById('popup-container');
  const sevColor = severityColor(p.severity);
  document.getElementById('popup-content').innerHTML = `
    <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px">Pedestrian Crash · ${p.year}</div>
    <div class="info-row"><span class="info-key">Severity</span><span class="info-value" style="color:${sevColor}">${capitalize(p.severity)}</span></div>
    <div class="info-row"><span class="info-key">Lighting</span><span class="info-value">${capitalize(p.lighting)}</span></div>
    <div class="info-row"><span class="info-key">Road type</span><span class="info-value">${capitalize(p.road_type)}</span></div>
    <div class="info-row"><span class="info-key">Time of day</span><span class="info-value">${capitalize(p.time_of_day)}</span></div>
    <div class="info-row"><span class="info-key">Contributing factor</span><span class="info-value">${capitalize(p.contributing_factor)}</span></div>
  `;
  popup.className = 'popup-visible';
}
