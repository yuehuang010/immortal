// Writes the wiki's facts from the game: npm run wiki. The tests do the same on every run (tests/wiki.test.ts).
import { writeFileSync } from 'node:fs';
import { buildFacts } from '../src/wiki/facts';

writeFileSync(new URL('../src/wiki/facts.json', import.meta.url), JSON.stringify(buildFacts(), null, 2) + '\n');
console.log('src/wiki/facts.json written');
