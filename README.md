# CivicPulse

Zero-key, verifiable public-interest telemetry unifying live official government APIs:
- **National Weather Service (`api.weather.gov`)**: Active severe weather alerts
- **USGS Earthquakes (`earthquake.usgs.gov`)**: Real-time seismic events
- **USGS Water Services (`waterservices.usgs.gov`)**: Live stream & flood gauge levels

Every item includes its exact `source_url` for independent verification, plus RSS 2.0 and JSON export.

## Quickstart (Node.js 22+, Zero Dependencies)

```bash
node src/cli.mjs alerts --state CA --severity Severe,Extreme --format json
node src/cli.mjs quakes --min-mag 2.5 --hours 24 --format rss
node src/cli.mjs water --site 01646500 --format json
```

## Tests

```bash
node --test
```
