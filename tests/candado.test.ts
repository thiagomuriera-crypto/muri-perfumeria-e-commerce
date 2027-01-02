import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error función de Netlify en JavaScript
import candado, { config } from '../netlify/edge-functions/candado.js'
const go = (env: Record<string, string>, auth?: string) => { (globalThis as unknown as Record<string, unknown>).Netlify = { env: { get: (k: string) => env[k] } }; return candado(new Request('https://x.example/admin', auth ? { headers: { authorization: auth } } : {})) as Promise<Response | undefined> }
const K = 'clave-ñandú-de-prueba-1', b = (t: string) => 'Basic ' + Buffer.from(t).toString('base64')
test('el candado cubre todo el sitio y solo se abre con la clave o en producción', async () => {
  assert.deepEqual(config, { path: '/*', onError: 'fail' }); const E = { VITE_MURI_ETAPA: 'prueba', MURI_CLAVE_PRUEBA: K }
  assert.equal(await go(E, b('muri:' + K)), undefined); assert.equal(await go({ VITE_MURI_ETAPA: 'produccion' }), undefined)
  for (const a of [undefined, b('muri:otra'), b(K), b('muri:'), 'Basic %%%', 'Bearer ' + K, b('muri:' + K + ' ')]) { const r = await go(E, a); assert.equal(r?.status, 401, a); assert.match(r!.headers.get('www-authenticate')!, /^Basic/); assert.equal(r!.headers.get('cache-control'), 'no-store'); assert.doesNotMatch(await r!.text(), /clave-/) }
})
test('configuración incompleta: cerrado', async () => {
  for (const E of [{}, { VITE_MURI_ETAPA: 'prueba' }, { VITE_MURI_ETAPA: 'prueba', MURI_CLAVE_PRUEBA: 'corta' }, { VITE_MURI_ETAPA: 'Produccion' }, { VITE_MURI_ETAPA: '' }] as Record<string, string>[]) assert.equal((await go(E, b('muri:' + (E.MURI_CLAVE_PRUEBA ?? ''))))?.status, 503)
})
