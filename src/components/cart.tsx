import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { IS_DEMO, api, errorText } from '../lib/api.ts'
import { DELIVERY, cleanInfo, infoErrors, orderMessage, type InfoErrors } from '../lib/checkout.ts'
import { tierName, unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import type { OrderInfo, OrderResult } from '../lib/types.ts'
import { asset, money, plural, title, waLink } from '../lib/util.ts'
import { Icon, Money, Qty, Star, TierArc, WaIcon, photo, useDialog, useWa } from './ui.tsx'

/** Pedido en dos pasos: revisar perfumes y elegir la entrega. En la demostración nunca se envía nada. */
export function Cart() {
  const wa = useWa(), { cartOpen, setCartOpen, lines, sum, setQty, clear, content, refresh, notices, dismiss, toast } = useStore(), close = () => setCartOpen(false), d = useDialog(cartOpen, close)
  const [step, setStep] = useState(1), [info, setInfo] = useState<OrderInfo>({ name: '', delivery: '', place: '' }), [bad, setBad] = useState<InfoErrors>({}), [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState<{ o: OrderResult; msg: string } | null>(null), [ask, setAsk] = useState(false)
  const key = useRef(''), head = useRef<HTMLHeadingElement>(null), sure = useDialog(ask, () => setAsk(false)), way = DELIVERY.find(x => x.k === info.delivery)
  // Si cambia cualquier dato, es otro pedido; si no cambió nada, un reintento no lo duplica.
  const sig = JSON.stringify([lines.map(l => [l.product.slug, l.qty]), sum.total, info]), n = lines.length, was = useRef(n)
  useEffect(() => { key.current = crypto.randomUUID() }, [sig])
  useEffect(() => { setError(''); if (n) setDone(null); else setStep(1) }, [n, sum.units])
  useEffect(() => { if (cartOpen) refresh() }, [cartOpen])
  // El foco no se pierde al cambiar de paso, quitar un perfume o vaciar.
  useEffect(() => { if (cartOpen) head.current?.focus() }, [step, done])
  useEffect(() => { if (cartOpen && n < was.current && (!document.activeElement || document.activeElement === document.body)) head.current?.focus(); was.current = n }, [n])
  const put = (k: keyof OrderInfo, v: string) => { setInfo(i => ({ ...i, [k]: v })); setBad(b => ({ ...b, [k]: undefined })); setError('') }
  async function send(e: FormEvent) {
    e.preventDefault(); if (!wa.on || busy || !n) return
    const errs = infoErrors(info), first = (['name', 'delivery', 'place'] as const).find(k => errs[k]); setBad(errs)
    if (first) return document.getElementById(first === 'delivery' ? 'c-retiro' : 'c-' + first)?.focus()
    setBusy(true); setError('')
    const tab = IS_DEMO ? null : window.open('', '_blank'), who = cleanInfo(info)
    try {
      const o = await (await api()).createOrder(lines.map(l => ({ slug: l.product.slug, qty: l.qty })), key.current, sum.total, who), msg = orderMessage(o, who, IS_DEMO)
      if (tab) { tab.opener = null; tab.location.href = waLink(content.settings.whatsapp, msg) }
      clear(); setDone({ o, msg })
    } catch (x) { tab?.close(); const t = errorText(x); await refresh(); setError(t) } finally { setBusy(false) }
  }
  const empty = () => { setAsk(false); clear(); setTimeout(() => head.current?.focus()) }
  const off = !wa.on ? 'WhatsApp no disponible por ahora' : ''
  return <><dialog className="drawer right" {...d} aria-labelledby="cart-title"><div className="drawer-in cart">
    <div className="drawer-head">{step === 2 && !done && n > 0 && <button className="ico back" onClick={() => setStep(1)} aria-label="Volver a los perfumes"><Icon n="left" /></button>}<h2 id="cart-title" tabIndex={-1} ref={head}>{done ? IS_DEMO ? 'Pedido de prueba' : 'Falta enviarlo' : step === 2 && n ? 'Entrega' : 'Tu pedido'}{!done && n > 0 && <small>{plural(sum.units)}</small>}</h2><button className="ico" onClick={close} aria-label="Cerrar carrito"><Icon n="close" /></button></div>
    {!done && notices.length > 0 && <div className="cart-news" role="status"><div><b>Actualizamos tu pedido</b><ul>{notices.map(t => <li key={t}>{t}</li>)}</ul></div><button className="ico" onClick={dismiss} aria-label="Cerrar aviso"><Icon n="close" /></button></div>}
    {done ? <div className="done"><Star />{IS_DEMO
        ? <><h3>Así quedaría el mensaje</h3><p><b>Es una versión de prueba: no se envió nada a MURI ni a WhatsApp.</b> El pedido solo se guardó en el panel de prueba de este navegador.</p></>
        : <><h3>Pedido N.º {done.o.number} listo para enviar</h3><p>Mandanos este mensaje por WhatsApp. Todavía no es una compra: se confirma cuando verificamos el stock y coordinamos el pago y la entrega.</p></>}
      <pre tabIndex={0} aria-label="Mensaje del pedido">{done.msg}</pre>{!IS_DEMO && <a className="btn wide" {...wa.to(done.msg)}><WaIcon />Abrir WhatsApp</a>}
      <button className="btn ghost wide" onClick={() => navigator.clipboard.writeText(done.msg).then(() => toast('Mensaje copiado.'), () => toast('No se pudo copiar. Seleccioná el texto a mano.'))}>Copiar mensaje</button>
      <button className="link" onClick={() => { setDone(null); close() }}>Volver a la tienda</button></div>
    : !n ? <div className="empty"><TierArc units={0} /><p>Tu carrito está vacío.</p><Link className="btn" to="/catalogo" onClick={close}>Explorar catálogo</Link></div>
    : <><div className="cart-scroll" key={step}>{step === 1 ? <><TierArc units={sum.units} />
      <ul className="lines">{lines.map(({ product: p, qty }) => { const u = unitPrice(p, sum.tier)!, r = p.price_retail!; return <li key={p.slug}><Link to={`/producto/${p.slug}`} onClick={close} tabIndex={-1} aria-hidden="true"><img src={asset(photo(p))} alt="" width={72} height={86} /></Link><div><p className="brand">{p.brand}</p><Link to={`/producto/${p.slug}`} onClick={close}><b>{p.name}</b></Link><p className="unit"><Money v={u} /> c/u{u < r && <s>{money(r)}</s>}</p><div className="line-foot"><Qty value={qty} onChange={v => setQty(p.slug, v)} max={p.stock} label={title(p)} /><button className="ico" aria-label={`Eliminar ${title(p)}`} onClick={() => setQty(p.slug, 0)}><Icon n="trash" /></button></div>{p.stock == null ? <small className="line-note">Stock a confirmar</small> : qty >= p.stock && <small className="line-note">Es todo el stock disponible</small>}</div>
        <div className="sub"><Money v={u * qty} />{u < r && <small>Ahorrás {money((r - u) * qty)}</small>}</div></li> })}</ul>
      <button className="link clear" onClick={() => setAsk(true)}>Vaciar pedido</button></>
      : <form id="checkout" className="order-form" noValidate onSubmit={send}>
        <div className="field"><label htmlFor="c-name">Tu nombre</label><input id="c-name" maxLength={80} autoComplete="given-name" required aria-invalid={!!bad.name} aria-describedby={bad.name && 'e-name'} value={info.name} onChange={e => put('name', e.target.value)} />{bad.name && <p className="bad" id="e-name">{bad.name}</p>}</div>
        <fieldset aria-describedby={bad.delivery && 'e-delivery'}><legend>¿Cómo lo querés recibir?</legend><div className="ways">{DELIVERY.map(x => <label key={x.k}><input type="radio" id={'c-' + x.k} name="delivery" required checked={info.delivery === x.k} onChange={() => put('delivery', x.k)} />{x.name}</label>)}</div>{bad.delivery && <p className="bad" id="e-delivery">{bad.delivery}</p>}</fieldset>
        {way && <p className="hint" id="h-way">{way.hint}</p>}
        {way?.place && <div className="field"><label htmlFor="c-place">{way.place}</label><input id="c-place" maxLength={80} autoComplete={way.k === 'envio' ? 'address-level2' : 'off'} required aria-invalid={!!bad.place} aria-describedby={bad.place ? 'e-place' : 'h-way'} value={info.place} onChange={e => put('place', e.target.value)} />{bad.place && <p className="bad" id="e-place">{bad.place}</p>}</div>}
        <div className="pay-info"><h3>Pago</h3><p>Acá no se cobra nada ni se piden datos de pago. Primero confirmamos el stock y después coordinamos por WhatsApp el medio de pago{way?.next ?? ' y la entrega'}.</p></div></form>}</div>
      <div className="cart-foot"><dl>{sum.savings > 0 && <><div><dt>Subtotal a precio minorista</dt><dd><s>{money(sum.retail)}</s></dd></div><div className="save"><dt>Estás ahorrando</dt><dd><Money v={sum.savings} /></dd></div></>}<div className="total"><dt>Total <small>{tierName(sum.tier).toLowerCase()}</small></dt><dd><Money v={sum.total} /></dd></div></dl>
        {error && <p className="error" role="alert">{error}</p>}
        {step === 1 ? <button key="seguir" type="button" className="btn wide" onClick={() => setStep(2)} disabled={!wa.on}>{off || 'Elegir entrega'}</button>
          : <button key="fin" className="btn wide" form="checkout" disabled={busy || !wa.on}>{!IS_DEMO && <WaIcon />}{off || (busy ? 'Verificando…' : IS_DEMO ? 'Ver el mensaje de prueba' : 'Finalizar pedido por WhatsApp')}</button>}
        <p className="hint">El total es solo de los perfumes: el envío se coordina aparte. Sujeto a confirmación de stock.{IS_DEMO && step === 2 && <b> Versión de prueba: no se envía ningún pedido.</b>}</p></div></>}
  </div></dialog>
  <dialog className="confirm" {...sure} role="alertdialog" aria-labelledby="sure-title" aria-describedby="sure-text"><h2 id="sure-title">¿Vaciar el pedido?</h2><p id="sure-text">Vas a quitar {plural(sum.units)} del carrito. No se puede deshacer.</p><div className="row"><button className="btn ghost" autoFocus onClick={() => setAsk(false)}>Conservar</button><button className="btn" onClick={empty}>Vaciar</button></div></dialog></>
}
