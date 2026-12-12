import { assertEquals } from 'jsr:@std/assert@1';
import { BodySchema, shouldApplyReferral } from './index.ts';

Deno.test('Pi signup accepts and normalizes an invite code', () => {
  const body = BodySchema.parse({ accessToken: 'test-token-only', mode: 'login', referralCode: ' ab12cd34 ' });
  assertEquals(body.referralCode, 'AB12CD34');
  assertEquals(shouldApplyReferral(true, body.mode, body.referralCode), true);
});

Deno.test('existing Pi accounts and linking never receive signup rewards again', () => {
  assertEquals(shouldApplyReferral(false, 'login', 'AB12CD34'), false);
  assertEquals(shouldApplyReferral(true, 'link', 'AB12CD34'), false);
});

Deno.test('missing or malformed codes cannot apply referral rewards', () => {
  assertEquals(shouldApplyReferral(true, 'login'), false);
  assertEquals(BodySchema.safeParse({ accessToken: 'test-token-only', mode: 'login', referralCode: '<invalid>' }).success, false);
  assertEquals(BodySchema.safeParse({ accessToken: 'test-token-only', mode: 'login' }).success, true);
});