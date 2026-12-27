#!/usr/bin/env node
import { fetchNwsAlerts, fetchUsgsQuakes, fetchUsgsWater, fetchGridIntensity, fetchTreasuryDebt, fetchFaaStatus, toRss2 } from './civicpulse.mjs';

function parseArgs(argv) {
  const [cmd, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = rest[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return { cmd, flags };
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv.slice(2));
  const format = flags.format || 'json';
  const limit = flags.limit ? Number(flags.limit) : 15;

  let result;
  if (cmd === 'alerts') {
    result = await fetchNwsAlerts({ state: flags.state, severity: flags.severity, limit });
  } else if (cmd === 'quakes') {
    result = await fetchUsgsQuakes({
      minMagnitude: flags['min-mag'] ? Number(flags['min-mag']) : 2.5,
      hours: flags.hours ? Number(flags.hours) : 24,
      limit,
    });
  } else if (cmd === 'water') {
    result = await fetchUsgsWater({ state: flags.state, site: flags.site, limit });
  } else if (cmd === 'grid') {
    result = await fetchGridIntensity();
  } else if (cmd === 'fiscal') {
    result = await fetchTreasuryDebt({ limit });
  } else if (cmd === 'transit') {
    result = await fetchFaaStatus();
  } else {
    console.error('Usage: node src/cli.mjs <alerts|quakes|water|grid|fiscal|transit> [--state CA] [--severity Severe,Extreme] [--min-mag 2.5] [--hours 24] [--site 01646500] [--limit 15] [--format json|rss]');
    process.exit(1);
  }

  if (format === 'rss') {
    console.log(toRss2(result.items));
  } else {
    console.log(JSON.stringify(result, null, 2));
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
