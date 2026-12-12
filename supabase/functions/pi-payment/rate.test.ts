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

import { amountMatchesQuote } from './rate.ts';

Deno.test('approve accepts the quoted amount within 5% of the current price', () => {
  assertEquals(amountMatchesQuote(22.02, 22.02), true);
  assertEquals(amountMatchesQuote(22.5, 22.02), true); // rate refreshed slightly after the quote
  assertEquals(amountMatchesQuote(1.2, 22.02), false); // stale 1 Pi = 1 USD quote
  assertEquals(amountMatchesQuote(25, 22.02), false);
  assertEquals(amountMatchesQuote(0, 22.02), false);
});
