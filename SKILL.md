---
name: civicpulse
description: Zero-key, verifiable public-interest telemetry (NWS severe weather alerts, USGS earthquakes, USGS water/flood gauges) with exact source_url provenance and RSS 2.0/JSON export.
---

# CivicPulse

Query live official US government telemetry with zero API keys and exact `source_url` provenance:

## Commands (Node.js 22+, Zero Dependencies)

```bash
# Active severe weather alerts (NWS)
node src/cli.mjs alerts --state CA --severity Severe,Extreme --format json

# Recent earthquakes (USGS)
node src/cli.mjs quakes --min-mag 2.5 --hours 24 --format rss

# Live stream & flood gauges (USGS Water Services)
node src/cli.mjs water --site 01646500 --format json
```

## Live Public Endpoints
- **NWS Alerts:** `https://api.weather.gov/alerts/active?severity=Severe,Extreme`
- **USGS Earthquakes:** `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minmagnitude=2.5&limit=10`
- **USGS Water:** `https://waterservices.usgs.gov/nwis/iv/?format=json&sites=01646500&parameterCd=00065`
- **Web UI:** `https://themoonlightlabs.github.io/civicpulse/`
