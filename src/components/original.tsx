import { useState } from 'react'
import { guia } from '../data/autenticidad.ts'
import { Icon } from './ui.tsx'

/** Pasos para comprobar un original de una marca. */
export function Guide({ brand }: { brand: string }) {
  const g = guia(brand)
  return <div className="auth-g"><p className="auth-k">{g.oficial ? 'Tiene verificación oficial de la marca' : 'Qué mirar en el envase'}</p>
    <ol>{g.pasos.map(x => <li key={x}>{x}</li>)}</ol>
    {!g.oficial && <p className="auth-n">No todas las marcas usan un QR de verificación. Si tu caja trae uno, tiene que abrir el sitio oficial de {brand}.</p>}
    {g.fuente && <a className="link" href={g.fuente} target="_blank" rel="noopener noreferrer">Ver la información de {brand}</a>}</div>
}
/** Portada: el compromiso de MURI y el selector por marca. */
export function Originals({ brands }: { brands: string[] }) {
  const [b, setB] = useState(brands[0])
  if (!b) return null
  return <section className="auth" id="originales"><div className="wrap"><div><h2>100% originales, y lo podés comprobar</h2><p className="auth-l">Todos los perfumes que vendemos son originales. Cada marca lo demuestra a su manera: elegí la tuya y mirá qué revisar.</p>
    <ul className="auth-p">{[['Sellados', 'Te llegan cerrados, como salen de fábrica.'], ['Con código de barras y de lote', 'El de barras identifica el perfume; el de lote, su partida.'], ['Con QR, en las marcas que lo usan', 'Lo escaneás y te responde la propia marca.']].map(([t, d]) => <li key={t}><Icon n="seal" /><span><b>{t}</b>{d}</span></li>)}</ul></div>
    <div className="auth-c"><div className="chips" role="group" aria-label="Elegí una marca">{brands.map(x => <button key={x} className={x === b ? 'chip on' : 'chip'} aria-pressed={x === b} onClick={() => setB(x)}>{x}</button>)}</div>
      <div aria-live="polite"><h3>{b}</h3><Guide key={b} brand={b} /></div><p className="auth-n">Las marcas cambian sus envases, y una partida anterior puede no traer la etiqueta más nueva. Ante cualquier duda, mandanos una foto por WhatsApp y lo revisamos con vos.</p></div></div></section>
}
