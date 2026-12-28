import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { IS_DEMO, IS_TEST, api, errorText } from '../lib/api.ts'
import { DELIVERY, PROVINCES, cleanInfo, infoErrors, orderMessage, type InfoErrors } from '../lib/checkout.ts'
import { tierName, unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import type { OrderInfo, OrderResult } from '../lib/types.ts'
import { money, plural, title, waLink } from '../lib/util.ts'
import { Dest, Icon, Money, Price, Qty, Star, Thumb, TierArc, WaIcon, useDialog, useWa } from './ui.tsx'

/** Pedido en dos pasos: revisar perfumes y elegir la entrega. En la demostración nunca se envía nada. */
export function Cart() {
  const wa = useWa(), { cartOpen, setCartOpen, lines, sum, setQty, clear, content, refresh, notices, dismiss, toast } = useStore(), close = () => setCartOpen(false), d = useDialog(cartOpen, close)
  const [step, setStep] = useState(1), [info, setInfo] = useState<OrderInfo>({ name: '', delivery: '', place: '', province: '', zip: '', ship_to: '' }), [bad, setBad] = useState<InfoErrors>({}), [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState<{ o: OrderResult; msg: string } | null>(null), [ask, setAsk] = useState(false)
  const key = useRef(''), head = useRef<HTMLHeadingElement>(null), sure = useDialog(ask, () => setAsk(false)), way = DELIVERY.find(x => x.k === info.delivery)
  // Si cambia cualquier dato, es otro pedido; si no cambió nada, un reintento no lo duplica.
  const sig = JSON.stringify([lines.map(l => [l.product.slug, l.qty]), sum.total, info]), n = lines.length, was = useRef(n)
  useEffect(() => { key.current = crypto.randomUUID() }, [sig])
  useEffect(() => { setError(''); if (n) setDone(null); else setStep(1) }, [n, sum.units])
  useEffect(() => { if (cartOpen) refresh() }, [cartOpen])
  // El foco no se pierde al cambiar de paso, quitar un perfume o vaciar.
  const box = useRef<HTMLDivElement>(null), pay = step === 2 && !done && n > 0
  useEffect(() => { if (!cartOpen) return; if (box.current) box.current.scrollTop = 0; head.current?.focus({ preventScroll: true }) }, [step, done])
  // En iPhone el teclado tapa la pantalla sin achicarla: ese alto se suma al final para poder llegar al último campo y al botón.
  useEffect(() => { const v = window.visualViewport; if (!cartOpen || !v) return; const f = () => box.current?.style.setProperty('--kb', Math.max(0, Math.round(innerHeight - v.height * v.scale)) + 'px'); f(); v.addEventListener('resize', f); return () => v.removeEventListener('resize', f) }, [cartOpen])
  useEffect(() => { if (cartOpen && n < was.current && (!document.activeElement || document.activeElement === document.body)) head.current?.focus(); was.current = n }, [n])
  const put = (k: keyof OrderInfo, v: string) => { setInfo(i => ({ ...i, [k]: v })); setBad(b => ({ ...b, [k]: undefined })); setError('') }
  async function send(e: FormEvent) {
    e.preventDefault(); if (!wa.on || busy || !n) return
    const errs = infoErrors(info), first = (['name', 'delivery', 'province', 'place', 'zip'] as const).find(k => errs[k]); setBad(errs)
    if (first) return document.getElementById(first === 'delivery' ? 'c-retiro' : 'c-' + first)?.focus()
    setBusy(true); setError('')
    const tab = IS_TEST ? null : window.open('', '_blank'), who = cleanInfo(info)
    try {
      const o = await (await api()).createOrder(lines.map(l => ({ slug: l.product.slug, qty: l.qty })), key.current, sum.total, who), msg = orderMessage(o, who, IS_TEST)
      if (tab) { tab.opener = null; tab.location.href = waLink(content.settings.whatsapp, msg) }
      clear(); setDone({ o, msg })
    } catch (x) { tab?.close(); const t = errorText(x); await refresh(); setError(t) } finally { setBusy(false) }
  }
  const empty = () => { setAsk(false); clear(); setTimeout(() => head.current?.focus()) }
  const off = !wa.on ? 'WhatsApp no disponible por ahora' : ''
  return <><dialog className="drawer right" {...d} aria-labelledby="cart-title"><div className={pay ? 'drawer-in cart pay' : 'drawer-in cart'} ref={box}>
    <div className="drawer-head">{pay && <button className="ico back" onClick={() => setStep(1)} aria-label="Volver a los perfumes"><Icon n="left" /></button>}<h2 id="cart-title" tabIndex={-1} ref={head}>{done ? IS_TEST ? 'Pedido de prueba' : 'Falta enviarlo' : step === 2 && n ? 'Entrega' : 'Tu pedido'}{!done && n > 0 && <small>{plural(sum.units)}</small>}</h2><button className="ico" onClick={close} aria-label="Cerrar carrito"><Icon n="close" /></button></div>
    {!done && notices.length > 0 && <div className="cart-news" role="status"><div><b>Actualizamos tu pedido</b><ul>{notices.map(t => <li key={t}>{t}</li>)}</ul></div><button className="ico" onClick={dismiss} aria-label="Cerrar aviso"><Icon n="close" /></button></div>}
    {done ? <div className="done"><Star />{IS_TEST
        ? <><h3>Así quedaría el mensaje</h3><p><b>Es una versión de prueba: no se envió nada a MURI ni a WhatsApp.</b> El pedido solo se guardó en el panel de prueba{IS_DEMO && ' de este navegador'}.</p><Dest text={done.msg} /></>
        : <><h3>Pedido N.º {done.o.number} listo para enviar</h3><p>Mandanos este mensaje por WhatsApp. Todavía no es una compra: se confirma cuando verificamos la disponibilidad y coordinamos el pago y la entrega.</p></>}
      <pre tabIndex={0} aria-label="Mensaje del pedido">{done.msg}</pre>{!IS_TEST && <a className="btn wide" {...wa.to(done.msg)}><WaIcon />Abrir WhatsApp</a>}
      <button className="btn ghost wide" onClick={() => navigator.clipboard.writeText(done.msg).then(() => toast('Mensaje copiado.'), () => toast('No se pudo copiar. Seleccioná el texto a mano.'))}>Copiar mensaje</button>
      <button className="link" onClick={() => { setDone(null); close() }}>Volver a la tienda</button></div>
    : !n ? <div className="empty"><TierArc units={0} /><p>Tu carrito está vacío.</p><Link className="btn" to="/catalogo" onClick={close}>Explorar catálogo</Link></div>
    : <><div className="cart-scroll" key={step}>{step === 1 ? <><TierArc units={sum.units} />
      <ul className="lines">{lines.map(({ product: p, qty }) => { const u = unitPrice(p, sum.tier)!, r = p.price_retail!; return <li key={p.slug}><Link to={`/producto/${p.slug}`} onClick={close} tabIndex={-1} aria-hidden="true"><Thumb p={p} /></Link><div><p className="brand">{p.brand}</p><Link to={`/producto/${p.slug}`} onClick={close}><b>{p.name}</b></Link><p className="unit"><Money v={u} /> c/u{u < r && <s><Price v={r} /></s>}</p><div className="line-foot"><Qty value={qty} onChange={v => setQty(p.slug, v)} max={p.stock} label={title(p)} /><button className="ico" aria-label={`Eliminar ${title(p)}`} onClick={() => setQty(p.slug, 0)}><Icon n="trash" /></button></div>{p.stock == null ? <small className="line-note">Disponibilidad a confirmar</small> : qty >= p.stock && <small className="line-note">Es todo el stock disponible</small>}</div>
        <div className="sub"><Money v={u * qty} />{u < r && <small>Ahorrás {money((r - u) * qty)}</small>}</div></li> })}</ul>
      <button className="link clear" onClick={() => setAsk(true)}>Vaciar pedido</button></>
      : <form id="checkout" className="order-form" noValidate onSubmit={send}>
        <div className="field"><label htmlFor="c-name">Tu nombre</label><input id="c-name" maxLength={80} autoComplete="given-name" required aria-invalid={!!bad.name} aria-describedby={bad.name && 'e-name'} value={info.name} onChange={e => put('name', e.target.value)} />{bad.name && <p className="bad" id="e-name">{bad.name}</p>}</div>
        <fieldset aria-describedby={bad.delivery && 'e-delivery'}><legend>¿Cómo lo querés recibir?</legend><div className="ways">{DELIVERY.map(x => <label key={x.k}><input type="radio" id={'c-' + x.k} name="delivery" required checked={info.delivery === x.k} onChange={() => put('delivery', x.k)} />{x.name}</label>)}</div>{bad.delivery && <p className="bad" id="e-delivery">{bad.delivery}</p>}</fieldset>
        {way && <p className="hint" id="h-way">{way.hint}{way.k === 'envio' && content.settings.carrier_ok && content.settings.carrier?.trim() && ` Transportista: ${content.settings.carrier.trim()}.`}</p>}
        {way?.place && <><div className="field"><label htmlFor="c-province">Provincia</label><select id="c-province" autoComplete="address-level1" required aria-invalid={!!bad.province} aria-describedby={bad.province && 'e-province'} value={info.province} onChange={e => put('province', e.target.value)}><option value="">Elegir</option>{PROVINCES.map(x => <option key={x}>{x}</option>)}</select>{bad.province && <p className="bad" id="e-province">{bad.province}</p>}</div>
          <div className={way.k === 'envio' ? 'two-f' : ''}><div className="field"><label htmlFor="c-place">{way.place}</label><input id="c-place" maxLength={80} autoComplete="address-level2" required aria-invalid={!!bad.place} aria-describedby={bad.place ? 'e-place' : 'h-way'} value={info.place} onChange={e => put('place', e.target.value)} />{bad.place && <p className="bad" id="e-place">{bad.place}</p>}</div>
            {way.k === 'envio' && <div className="field"><label htmlFor="c-zip">Código postal</label><input id="c-zip" maxLength={8} autoComplete="postal-code" required aria-invalid={!!bad.zip} aria-describedby={bad.zip && 'e-zip'} value={info.zip} onChange={e => put('zip', e.target.value)} />{bad.zip && <p className="bad" id="e-zip">{bad.zip}</p>}</div>}</div></>}
        {way?.k === 'envio' && <div className="field"><label htmlFor="c-ship">Preferencia (opcional)</label><select id="c-ship" value={info.ship_to} onChange={e => put('ship_to', e.target.value)}><option value="">Me da igual</option><option value="domicilio">A domicilio</option><option value="sucursal">A sucursal</option></select></div>}
        {way?.place && <p className="hint">Con esto cotizamos. La dirección y los demás datos te los pedimos después, solo si hacen falta.</p>}
        <div className="pay-info"><h3>Pago</h3><p>Acá no se cobra nada ni se piden datos de pago. Primero confirmamos la disponibilidad y después coordinamos por WhatsApp el medio de pago{way?.next ?? ' y la entrega'}.</p></div></form>}</div>
      <div className="cart-foot"><dl>{sum.savings > 0 && <><div><dt>Subtotal a precio minorista</dt><dd><s><Price v={sum.retail} /></s></dd></div><div className="save"><dt>Estás ahorrando</dt><dd><Money v={sum.savings} /></dd></div></>}<div className="total"><dt>Total <small>{tierName(sum.tier).toLowerCase()}</small></dt><dd><Money v={sum.total} /></dd></div></dl>
        {error && <p className="error" role="alert">{error}</p>}
        {step === 1 ? <button key="seguir" type="button" className="btn wide" onClick={() => setStep(2)} disabled={!wa.on}>{off || 'Elegir entrega'}</button>
          : <button key="fin" className="btn wide" form="checkout" disabled={busy || !wa.on}>{!IS_TEST && <WaIcon />}{off || (busy ? 'Verificando…' : IS_TEST ? 'Ver el mensaje de prueba' : 'Finalizar pedido por WhatsApp')}</button>}
        <p className="hint">Envío no incluido. Sujeto a disponibilidad.{IS_TEST && step === 2 && <b> Versión de prueba: no se envía ningún pedido.</b>}</p></div></>}
  </div></dialog>
  <dialog className="confirm" {...sure} role="alertdialog" aria-labelledby="sure-title" aria-describedby="sure-text"><h2 id="sure-title">¿Vaciar el pedido?</h2><p id="sure-text">Vas a quitar {plural(sum.units)} del carrito. No se puede deshacer.</p><div className="row"><button className="btn ghost" autoFocus onClick={() => setAsk(false)}>Conservar</button><button className="btn" onClick={empty}>Vaciar</button></div></dialog></>
}
