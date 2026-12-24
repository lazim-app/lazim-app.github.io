import test from 'node:test';
import assert from 'node:assert/strict';

import {
  askLazimAi,
  buildCatalogContext,
  inferSmartActions,
} from '../src/services/aiAssistantService.js';
import {
  GREETING_TOPIC,
  isGreetingQuery,
  buildOutOfScopeReply,
} from '../src/data/lazimAssistantGreeting.js';

test('buildCatalogContext formats products and providers cleanly', () => {
  const ctx = buildCatalogContext(
    [{ name: 'İpek Mat Boya', price: 1450, seller: 'Renk Market' }],
    [{ name: 'Ahmet Usta', trade: 'Boya & Badana', city: 'İstanbul', rating: 4.9 }]
  );
  assert.ok(ctx.includes('İpek Mat Boya'));
  assert.ok(ctx.includes('Ahmet Usta'));
});

test('inferSmartActions selects relevant navigation actions', () => {
  const actions = inferSmartActions('Salonum için RAL 9010 boya ve usta öner');
  assert.ok(actions.some((a) => a.path === '/studyo'));
  assert.ok(actions.some((a) => a.path === '/ustalar'));
});

test('askLazimAi returns live Gemini response when Edge Function succeeds', async () => {
  let capturedBody = null;
  const mockSupabase = {
    functions: {
      async invoke(fnName, opts) {
        assert.equal(fnName, 'lazim-ai-chat');
        capturedBody = opts.body;
        return {
          data: {
            ok: true,
            reply: '22 m² salonun için RAL 9010 Saf Beyaz harika bir ferahlık sağlar. Mobilya tarzın modern mi klasik mi?',
          },
          error: null,
        };
      },
    },
  };

  const res = await askLazimAi({
    messages: [{ role: 'user', content: '22 m² salonum için boya önerir misin?' }],
    catalogContext: '- Ürün: İpek Mat Boya',
    supabaseClient: mockSupabase,
    fallbackResolver: () => {
      throw new Error('Should not hit fallback');
    },
  });

  assert.equal(res.mode, 'gemini');
  assert.ok(res.content.includes('RAL 9010'));
  assert.equal(capturedBody.messages.length, 1);
  assert.ok(res.actions.length >= 1);
});

test('askLazimAi falls back cleanly to local KB when Edge Function fails or is unconfigured', async () => {
  const mockSupabase = {
    functions: {
      async invoke() {
        return { data: { ok: false, code: 'AI_NOT_CONFIGURED' }, error: null };
      },
    },
  };

  const res = await askLazimAi({
    messages: [{ role: 'user', content: '3B stüdyoda koltuk nasıl eklerim?' }],
    supabaseClient: mockSupabase,
    fallbackResolver: () => ({
      topicTitle: '3B Stüdyo',
      content: 'Yerel rehber yanıtı.',
      actions: [{ label: '3B Stüdyo', path: '/studyo', primary: true }],
    }),
  });

  assert.equal(res.mode, 'local');
  assert.equal(res.content, 'Yerel rehber yanıtı.');
  assert.equal(res.actions[0].path, '/studyo');
});

test('greeting helper matches greetings warmly and rejects legacy disclaimer', () => {
  assert.equal(isGreetingQuery('selam'), true);
  assert.equal(isGreetingQuery('merhaba nasilsin'), true);
  assert.equal(isGreetingQuery('salon boya'), false);

  const greetingText = GREETING_TOPIC.answer();
  assert.ok(greetingText.includes('Merhaba'));
  assert.ok(!greetingText.includes('harici bir yapay zekâ API’sine bağlı genel amaçlı bir sohbet botu değildir'));

  const outOfScopeBusy = buildOutOfScopeReply({ liveAiUnavailable: true });
  assert.ok(outOfScopeBusy.content.includes('yoğunluk'));
  assert.ok(!outOfScopeBusy.content.includes('harici bir yapay zekâ API’sine bağlı genel amaçlı bir sohbet botu değildir'));
});

test('askLazimAi passes liveAiUnavailable: true to fallbackResolver when Edge Function fails', async () => {
  let receivedOpts = null;
  const mockSupabase = {
    functions: {
      async invoke() {
        return { data: { ok: false, code: 'AI_UPSTREAM_ERROR' }, error: null };
      },
    },
  };

  const res = await askLazimAi({
    messages: [{ role: 'user', content: 'selam' }],
    supabaseClient: mockSupabase,
    fallbackResolver: (_q, opts) => {
      receivedOpts = opts;
      return {
        topicTitle: 'LAZIM Yerel Rehber',
        content: 'Yedek yanıt.',
        actions: [{ label: '3B Stüdyo', path: '/studyo', primary: true }],
      };
    },
  });

  assert.equal(res.mode, 'local');
  assert.equal(receivedOpts?.liveAiUnavailable, true);
  assert.ok(res.meta.includes('Canlı AI Yoğun'));
});
