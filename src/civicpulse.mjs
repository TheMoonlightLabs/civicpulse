/**
 * CivicPulse Core — Zero-dependency Node 22 public-interest telemetry.
 * Live official APIs: NWS (api.weather.gov), USGS Earthquakes, USGS Water Services.
 */

const DEFAULT_TIMEOUT_MS = 10000;
const USER_AGENT = 'CivicPulse/0.1.0 (https://github.com/TheMoonlightLabs/civicpulse)';

export function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function fetchJson(url, { timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/geo+json, application/json',
        ...headers,
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function buildNwsAlertsUrl({ state, severity } = {}) {
  const url = new URL('https://api.weather.gov/alerts/active');
  if (state) url.searchParams.set('area', String(state).toUpperCase());
  if (severity) url.searchParams.set('severity', String(severity));
  return url.toString();
}

export function normalizeNwsAlerts(geojson, sourceUrl) {
  const features = Array.isArray(geojson?.features) ? geojson.features : [];
  return features.map((f) => {
    const p = f.properties || {};
    return {
      id: f.id || p.id || '',
      source: 'NWS',
      source_url: sourceUrl,
      event: p.event || 'Weather Alert',
      severity: p.severity || 'Unknown',
      urgency: p.urgency || 'Unknown',
      area: p.areaDesc || '',
      headline: p.headline || p.event || '',
      sent: p.sent || '',
      expires: p.expires || '',
      link: p['@id'] || sourceUrl,
    };
  });
}

export async function fetchNwsAlerts(opts = {}) {
  const sourceUrl = buildNwsAlertsUrl(opts);
  const data = await fetchJson(sourceUrl, opts);
  const limit = Number.isFinite(opts.limit) && opts.limit > 0 ? opts.limit : 25;
  return {
    source_url: sourceUrl,
    count: Math.min(limit, (data?.features || []).length),
    items: normalizeNwsAlerts(data, sourceUrl).slice(0, limit),
  };
}

export function buildUsgsQuakesUrl({ minMagnitude = 2.5, hours = 24, limit = 25 } = {}) {
  const url = new URL('https://earthquake.usgs.gov/fdsnws/event/1/query');
  url.searchParams.set('format', 'geojson');
  url.searchParams.set('minmagnitude', String(minMagnitude));
  url.searchParams.set('limit', String(limit));
  const start = new Date(Date.now() - hours * 3600 * 1000).toISOString();
  url.searchParams.set('starttime', start);
  return url.toString();
}

export function normalizeUsgsQuakes(geojson, sourceUrl) {
  const features = Array.isArray(geojson?.features) ? geojson.features : [];
  return features.map((f) => {
    const p = f.properties || {};
    const coords = Array.isArray(f.geometry?.coordinates) ? f.geometry.coordinates : [];
    return {
      id: f.id || '',
      source: 'USGS-Earthquake',
      source_url: sourceUrl,
      magnitude: p.mag ?? null,
      place: p.place || 'Unknown location',
      time: p.time ? new Date(p.time).toISOString() : '',
      tsunami: Boolean(p.tsunami),
      coordinates: coords.length >= 2 ? { lon: coords[0], lat: coords[1], depth_km: coords[2] ?? null } : null,
      link: p.url || sourceUrl,
    };
  });
}

export async function fetchUsgsQuakes(opts = {}) {
  const sourceUrl = buildUsgsQuakesUrl(opts);
  const data = await fetchJson(sourceUrl, opts);
  const items = normalizeUsgsQuakes(data, sourceUrl);
  return { source_url: sourceUrl, count: items.length, items };
}

export function buildUsgsWaterUrl({ state, site } = {}) {
  const url = new URL('https://waterservices.usgs.gov/nwis/iv/');
  url.searchParams.set('format', 'json');
  url.searchParams.set('parameterCd', '00065,00060');
  url.searchParams.set('siteStatus', 'active');
  if (site) url.searchParams.set('sites', String(site));
  else if (state) url.searchParams.set('stateCd', String(state).toLowerCase());
  else url.searchParams.set('sites', '01646500');
  return url.toString();
}

export function normalizeUsgsWater(json, sourceUrl) {
  const series = Array.isArray(json?.value?.timeSeries) ? json.value.timeSeries : [];
  return series.map((ts) => {
    const info = ts.sourceInfo || {};
    const variable = ts.variable || {};
    const latest = ts.values?.[0]?.value?.[0] || {};
    return {
      id: `${info.siteCode?.[0]?.value || 'site'}-${variable.variableCode?.[0]?.value || 'var'}`,
      source: 'USGS-Water',
      source_url: sourceUrl,
      site_name: info.siteName || 'Unknown Gauge',
      site_code: info.siteCode?.[0]?.value || '',
      parameter: variable.variableName || '',
      value: latest.value ?? null,
      unit: variable.unit?.unitCode || '',
      time: latest.dateTime || '',
      link: sourceUrl,
    };
  });
}

export async function fetchUsgsWater(opts = {}) {
  const sourceUrl = buildUsgsWaterUrl(opts);
  const data = await fetchJson(sourceUrl, opts);
  const limit = Number.isFinite(opts.limit) && opts.limit > 0 ? opts.limit : 25;
  const items = normalizeUsgsWater(data, sourceUrl).slice(0, limit);
  return { source_url: sourceUrl, count: items.length, items };
}

export function buildGridIntensityUrl() {
  return 'https://api.carbonintensity.org.uk/intensity';
}

export function normalizeGridIntensity(json, sourceUrl) {
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows.map((r) => ({
    id: `${r.from || ''}-${r.to || ''}`,
    source: 'UK-Grid-CarbonIntensity',
    source_url: sourceUrl,
    from: r.from || '',
    to: r.to || '',
    forecast_gco2_kwh: r.intensity?.forecast ?? null,
    actual_gco2_kwh: r.intensity?.actual ?? null,
    index: r.intensity?.index || 'unknown',
    headline: `Grid Carbon Intensity: ${r.intensity?.actual ?? r.intensity?.forecast ?? '?'} gCO2/kWh (${r.intensity?.index || 'unknown'})`,
    link: sourceUrl,
  }));
}

export async function fetchGridIntensity(opts = {}) {
  const sourceUrl = buildGridIntensityUrl();
  const data = await fetchJson(sourceUrl, opts);
  const items = normalizeGridIntensity(data, sourceUrl);
  return { source_url: sourceUrl, count: items.length, items };
}

export function buildTreasuryDebtUrl({ limit = 5 } = {}) {
  const url = new URL('https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny');
  url.searchParams.set('sort', '-record_date');
  url.searchParams.set('page[size]', String(limit));
  return url.toString();
}

export function normalizeTreasuryDebt(json, sourceUrl) {
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows.map((r) => ({
    id: `treasury-${r.record_date || ''}`,
    source: 'US-Treasury-FiscalData',
    source_url: sourceUrl,
    record_date: r.record_date || '',
    total_public_debt_usd: r.tot_pub_debt_out_amt ? Number(r.tot_pub_debt_out_amt) : null,
    debt_held_public_usd: r.debt_held_public_amt ? Number(r.debt_held_public_amt) : null,
    headline: `US Public Debt (${r.record_date || '?'}): $${r.tot_pub_debt_out_amt || '?'}`,
    link: sourceUrl,
  }));
}

export async function fetchTreasuryDebt(opts = {}) {
  const sourceUrl = buildTreasuryDebtUrl(opts);
  const data = await fetchJson(sourceUrl, opts);
  const items = normalizeTreasuryDebt(data, sourceUrl);
  return { source_url: sourceUrl, count: items.length, items };
}

export function buildFaaStatusUrl() {
  return 'https://nasstatus.faa.gov/api/airport-status-information';
}

export function normalizeFaaStatusXml(xml, sourceUrl) {
  const text = String(xml ?? '');
  const updateMatch = text.match(/<Update_Time>([^<]+)<\/Update_Time>/);
  const updateTime = updateMatch ? updateMatch[1].trim() : '';
  const items = [];
  const gdRegex = /<Ground_Delay>([\s\S]*?)<\/Ground_Delay>/g;
  let m;
  while ((m = gdRegex.exec(text)) !== null) {
    const block = m[1];
    const arpt = (block.match(/<ARPT>([^<]+)<\/ARPT>/) || [])[1] || 'UNKNOWN';
    const reason = (block.match(/<Reason>([^<]+)<\/Reason>/) || [])[1] || 'unknown';
    const avg = (block.match(/<Avg>([^<]+)<\/Avg>/) || [])[1] || '';
    const max = (block.match(/<Max>([^<]+)<\/Max>/) || [])[1] || '';
    items.push({
      id: `faa-gd-${arpt}`,
      source: 'FAA-NAS-Status',
      source_url: sourceUrl,
      airport: arpt,
      delay_type: 'Ground Delay Program',
      reason,
      avg_delay: avg,
      max_delay: max,
      update_time: updateTime,
      headline: `FAA Ground Delay ${arpt}: avg ${avg || '?'} (reason: ${reason})`,
      link: sourceUrl,
    });
  }
  return items;
}

export async function fetchFaaStatus(opts = {}) {
  const sourceUrl = buildFaaStatusUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || DEFAULT_TIMEOUT_MS);
  try {
    const res = await fetch(sourceUrl, { signal: controller.signal, headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${sourceUrl}`);
    const xml = await res.text();
    const items = normalizeFaaStatusXml(xml, sourceUrl);
    return { source_url: sourceUrl, count: items.length, items };
  } finally {
    clearTimeout(timer);
  }
}

export function toRss2(items, { title = 'CivicPulse Public Telemetry', link = 'https://themoonlightlabs.github.io/civicpulse/', description = 'Verifiable public-interest telemetry from NWS & USGS.' } = {}) {
  const rssItems = (items || []).map((item) => {
    const itemTitle = item.headline || (item.magnitude != null ? `M${item.magnitude} - ${item.place}` : `${item.site_name}: ${item.value} ${item.unit}`);
    const itemDesc = `Source: ${item.source} | Query: ${item.source_url}`;
    const pubDate = item.sent || item.time || new Date().toISOString();
    return [
      '    <item>',
      `      <title>${escapeXml(itemTitle)}</title>`,
      `      <link>${escapeXml(item.link || item.source_url)}</link>`,
      `      <guid isPermaLink="false">${escapeXml(item.id || itemTitle)}</guid>`,
      `      <pubDate>${escapeXml(new Date(pubDate).toUTCString())}</pubDate>`,
      `      <description>${escapeXml(itemDesc)}</description>`,
      '    </item>',
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(link)}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    rssItems,
    '  </channel>',
    '</rss>',
  ].join('\n');
}
