import { IS_DEMO, IS_TEST } from '../lib/api.ts'
import { priceSheet, stockSheet } from '../lib/importer.ts'
import { lastImport, when } from '../lib/local.ts'
import { pendingCsv } from '../lib/photos.ts'
import { drawn, gaps, realPhoto } from '../lib/products.ts'
import type { Product } from '../lib/types.ts'
import { plural, title } from '../lib/util.ts'
import { waOk } from '../lib/content.ts'
import { CopyBox, type CopyState } from './copia.tsx'
import { useSave, type Data } from './kit.tsx'

/** Todo sale de lo cargado. "Sin dato" y "0" se cuentan aparte: un 0 es un dato, no un faltante. */
export function Prep({ data, copy, go }: { data: Data; copy: CopyState; go: (tab: 'Productos' | 'Fotos' | 'Importar' | 'Contenido' | 'Copia', filter?: string) => void }) {
  const save = useSave(), l = data.products, n = l.length, s = data.content.settings, imp = lastImport(), count = (f: (p: Product) => boolean) => l.filter(f).length
  const noPrice = l.filter(p => p.price_retail == null), ask = noPrice.filter(p => p.stock !== 0), noStock = l.filter(p => p.stock == null), noPhoto = l.filter(p => !realPhoto(p) || drawn(p)), ill = count(drawn), zero = count(p => p.stock === 0), ready = count(p => p.active && !gaps(p).length && p.stock! > 0), pub = count(p => p.active)
  const Row = ({ t, left, note, children }: { t: string; left: number; note: string; children: React.ReactNode }) => <li><div className="prep-h"><b>{t}</b><span><b>{n - left}</b> de {n}</span></div><i className="prep-bar" aria-hidden="true"><i style={{ width: `${n ? (n - left) / n * 100 : 0}%` }} /></i><p>{note}</p><div className="row">{children}</div></li>
  const Do = ({ ok, children }: { ok?: boolean; children: React.ReactNode }) => <li className={ok ? 'ok' : ''}><b>{ok ? 'Listo' : 'Falta'}</b><span>{children}</span></li>
  return <><h1>Puesta a punto</h1>
    <ul className="prep">
      <Row t="Precio" left={noPrice.length} note={noPrice.length ? [ask.length > 0 && `Dicen "Consultar precio" y no se pueden comprar: ${ask.slice(0, 8).map(title).join(', ')}${ask.length > 8 ? '…' : ''}.`, noPrice.length > ask.length && `${noPrice.length - ask.length} ${noPrice.length - ask.length === 1 ? 'dice' : 'dicen'} "Sin stock": ${noPrice.length - ask.length === 1 ? 'necesita' : 'necesitan'} precio cuando vuelvan a entrar.`].filter(Boolean).join(' ') : 'Todos tienen precio.'}>{noPrice.length > 0 && <><button className="btn small" onClick={() => go('Productos', 'precio')}>{noPrice.length === 1 ? 'Cargar el que falta' : `Cargar los ${noPrice.length} que faltan`}</button><button className="btn ghost small" onClick={() => save('muri-precios-faltantes.csv', priceSheet(l))}>Planilla</button></>}</Row>
      <Row t="Stock" left={noStock.length} note={`${noStock.length} sin dato, ${zero} en 0. Sin dato se puede pedir, pero no confirmar la venta. 0 quiere decir que no hay.`}>{noStock.length > 0 && <><button className="btn small" onClick={() => go('Productos', 'stock')}>{noStock.length === 1 ? 'Cargar el que falta' : `Cargar los ${noStock.length} que faltan`}</button><button className="btn ghost small" onClick={() => save('muri-stock.csv', stockSheet(noStock))}>Planilla</button></>}{zero > 0 && <button className="btn ghost small" onClick={() => go('Productos', 'agotado')}>Ver los que están en 0</button>}</Row>
      <Row t="Foto real" left={noPhoto.length} note={noPhoto.length ? `${ill ? `${ill} con imagen ilustrativa, que avisa que el envase puede variar. ` : ''}${noPhoto.length > ill ? `${ill ? 'Los demás' : 'Los que faltan'} dicen "Foto pendiente". ` : ''}Solo fotos propias o con permiso.` : 'Todos tienen foto real.'}>{noPhoto.length > 0 && <><button className="btn small" onClick={() => go('Fotos')}>Cargar fotos</button><button className="btn ghost small" onClick={() => save('muri-fotos-pendientes.csv', pendingCsv(noPhoto))}>Lista de nombres</button></>}</Row></ul>
    <p className="hint adm-note">Publicados: {pub} de {n}. Con precio y unidades para vender: {ready}. Se puede cargar de a tandas: cada planilla trae solo lo que falta.</p>
    {imp && <div className="box"><h2>Última importación</h2><p>{when(imp.at)[0].toUpperCase() + when(imp.at).slice(1)}, {imp.file}: {imp.undone ? 'se deshizo.' : `${plural(imp.applied)} ${imp.applied === 1 ? 'actualizado' : 'actualizados'}, ${imp.omitted === 1 ? '1 fila omitida' : `${imp.omitted} filas omitidas`}.`}</p>{!imp.undone && imp.issues.length > 0 && <><b>Para corregir en la planilla y volver a subir:</b><ul className="issues">{imp.issues.map(x => <li key={x}>{x}</li>)}</ul></>}<button className="btn ghost small" onClick={() => go('Importar')}>Importar otra planilla</button></div>}
    <CopyBox copy={copy} more={() => go('Copia')} />
    <div className="box"><h2>Para abrir la tienda</h2><ul className="todo">
      <Do ok={!ask.length}>Precio de todos los perfumes que se venden. Los que están sin stock pueden esperar.</Do>
      <Do ok={!noStock.length}>Stock contado e importado.</Do>
      <Do ok={!noPhoto.length}>Fotos con el nombre exacto de la lista.</Do>
      <Do ok={!!s.carrier?.trim() && !!s.carrier_ok}>Transportista que acepte por escrito perfumes con alcohol. <button className="link" onClick={() => go('Contenido')}>Cargarlo</button></Do>
      <Do ok={!IS_TEST && waOk(s.whatsapp)}>WhatsApp del negocio. {IS_TEST ? 'Se carga en la tienda real; acá los mensajes son de prueba y no se envían.' : <button className="link" onClick={() => go('Contenido')}>Cargarlo</button>}</Do></ul>
      <p><b>A definir fuera del panel:</b> cambios, devoluciones y arrepentimiento; privacidad y cuánto se guardan los pedidos; condiciones de envío; datos fiscales y medios de pago. Conviene revisarlos con un profesional.</p>{IS_DEMO && <p><b>Más adelante:</b> base de datos, sitio y dominio. Hasta entonces no entran pedidos reales.</p>}</div></>
}
