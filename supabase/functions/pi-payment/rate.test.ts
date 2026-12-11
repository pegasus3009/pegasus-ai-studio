import { assertEquals } from 'jsr:@std/assert@1';
import { isRateStale, parseMarketRate } from './rate.ts';

const now = Date.parse('2026-12-11T03:00:00Z');

Deno.test('rate refreshes once a day', () => {
  assertEquals(isRateStale('2026-12-10T04:00:00Z', now), false); // 23h old
  assertEquals(isRateStale('2026-12-10T03:00:00Z', now), true); // 24h old
  assertEquals(isRateStale(null, now), true);
});

Deno.test('only a sane market price replaces the rate', () => {
  assertEquals(parseMarketRate({ 'pi-network': { usd: 0.04826352 } }), 0.048264);
  assertEquals(parseMarketRate({ 'pi-network': { usd: 0 } }), null);
  assertEquals(parseMarketRate({ 'pi-network': { usd: -1 } }), null);
  assertEquals(parseMarketRate({}), null);
  assertEquals(parseMarketRate(null), null);
});
