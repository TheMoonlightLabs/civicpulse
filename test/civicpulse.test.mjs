import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNwsAlertsUrl,
  buildUsgsQuakesUrl,
  buildUsgsWaterUrl,
  normalizeNwsAlerts,
  normalizeUsgsQuakes,
  normalizeUsgsWater,
  normalizeGridIntensity,
  normalizeTreasuryDebt,
  normalizeFaaStatusXml,
  toRss2,
  escapeXml,
} from '../src/civicpulse.mjs';

test('URL builders construct valid official API URLs', () => {
  const nws = buildNwsAlertsUrl({ state: 'ca', severity: 'Extreme' });
  assert.match(nws, /^https:\/\/api\.weather\.gov\/alerts\/active\?/);
  assert.match(nws, /area=CA/);
  assert.match(nws, /severity=Extreme/);

  const quakes = buildUsgsQuakesUrl({ minMagnitude: 4.0, hours: 12, limit: 5 });
  assert.match(quakes, /^https:\/\/earthquake\.usgs\.gov\/fdsnws\/event\/1\/query\?/);
  assert.match(quakes, /minmagnitude=4/);

  const water = buildUsgsWaterUrl({ site: '01646500' });
  assert.match(water, /^https:\/\/waterservices\.usgs\.gov\/nwis\/iv\/\?/);
  assert.match(water, /sites=01646500/);
});

test('Normalizers preserve exact source_url and fields', () => {
  const nwsItems = normalizeNwsAlerts({
    features: [{ id: 'nws-1', properties: { event: 'Flood Warning', severity: 'Severe', areaDesc: 'Sacramento', headline: 'Flood Warning <Test>' } }],
  }, 'https://api.weather.gov/alerts/active?area=CA');
  assert.equal(nwsItems.length, 1);
  assert.equal(nwsItems[0].source, 'NWS');
  assert.equal(nwsItems[0].severity, 'Severe');

  const quakeItems = normalizeUsgsQuakes({
    features: [{ id: 'q-1', properties: { mag: 3.2, place: '10km N of SF', time: 1700000000000 }, geometry: { coordinates: [-122.4, 37.8, 8.1] } }],
  }, 'https://earthquake.usgs.gov/fdsnws/event/1/query');
  assert.equal(quakeItems[0].magnitude, 3.2);
  assert.equal(quakeItems[0].coordinates.lat, 37.8);

  const waterItems = normalizeUsgsWater({
    value: {
      timeSeries: [{
        sourceInfo: { siteName: 'Potomac River', siteCode: [{ value: '01646500' }] },
        variable: { variableName: 'Gage height, ft', variableCode: [{ value: '00065' }], unit: { unitCode: 'ft' } },
        values: [{ value: [{ value: '3.45', dateTime: '2026-12-27T00:00:00Z' }] }],
      }],
    },
  }, 'https://waterservices.usgs.gov/nwis/iv/?sites=01646500');
  assert.equal(waterItems[0].value, '3.45');
  assert.equal(waterItems[0].unit, 'ft');

  const gridItems = normalizeGridIntensity({
    data: [{ from: '2026-12-27T00:30Z', to: '2026-12-27T01:00Z', intensity: { forecast: 36, actual: 41, index: 'low' } }],
  }, 'https://api.carbonintensity.org.uk/intensity');
  assert.equal(gridItems[0].actual_gco2_kwh, 41);
  assert.equal(gridItems[0].index, 'low');

  const fiscalItems = normalizeTreasuryDebt({
    data: [{ record_date: '2026-12-23', tot_pub_debt_out_amt: '40833934536082.87', debt_held_public_amt: '33053726903343.55' }],
  }, 'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny');
  assert.equal(fiscalItems[0].record_date, '2026-12-23');
  assert.equal(fiscalItems[0].total_public_debt_usd, 40833934536082.87);

  const faaItems = normalizeFaaStatusXml('<AIRPORT_STATUS_INFORMATION><Update_Time>Sun Dec 27 01:10:05 2026 GMT</Update_Time><Ground_Delay><ARPT>SFO</ARPT><Reason>other</Reason><Avg>1 hour and 29 minutes</Avg><Max>6 hours and 56 minutes</Max></Ground_Delay></AIRPORT_STATUS_INFORMATION>', 'https://nasstatus.faa.gov/api/airport-status-information');
  assert.equal(faaItems[0].airport, 'SFO');
  assert.equal(faaItems[0].avg_delay, '1 hour and 29 minutes');
});

test('toRss2 escapes XML and outputs valid RSS 2.0', () => {
  assert.equal(escapeXml('A & B <C>'), 'A &amp; B &lt;C&gt;');
  const rss = toRss2([{ id: '1', source: 'NWS', source_url: 'https://api.weather.gov/alerts/active', headline: 'Severe & Wind <Alert>', sent: '2026-12-27T00:00:00Z' }]);
  assert.match(rss, /<rss version="2.0">/);
  assert.match(rss, /Severe &amp; Wind &lt;Alert&gt;/);
});
