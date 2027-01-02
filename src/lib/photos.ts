// Carga de fotos por perfume. El archivo se asigna solo si su nombre es exactamente el identificador: no se adivina.
import { diff, drawn, realPhoto, type Change } from './products.ts'
import type { Product } from './types.ts'
import { title } from './util.ts'
export const MIN_SIDE = 600, MAX_PICS = 8
export const fileFor = (p: Pick<Product, 'slug'>) => `${p.slug}.jpg`
/** "lattafa-khamrah.jpg" es la foto 1 y "lattafa-khamrah-2.jpg", la 2. Cualquier otro nombre queda para elegir a mano. */
export function matchFile(name: string, slugs: string[]): { slug: string; n: number } | null {
  const base = name.trim().replace(/\.(jpe?g|png|webp)$/i, '').toLowerCase(); if (slugs.includes(base)) return { slug: base, n: 1 }
  const m = base.match(/^(.+)-([2-8])$/); return m && slugs.includes(m[1]) ? { slug: m[1], n: Number(m[2]) } : null
}
/** Los que tienen la misma huella que uno anterior: la misma foto dos veces, o repetida en dos perfumes. */
export const repeated = (l: { id: string; hash: string }[]) => new Map(l.flatMap((x, i) => { const first = l.slice(0, i).find(y => y.hash === x.hash); return first ? [[x.id, first.id] as const] : [] }))
/** Imágenes ya subidas, en orden, por perfume. Reemplaza o suma; lo cargado antes sin confirmar no se arrastra. */
export function photoChanges(up: { slug: string; n: number; url: string }[], products: Product[], add: boolean, ai = false): Change[] {
  return [...new Set(up.map(x => x.slug))].flatMap(slug => {
    const p = products.find(x => x.slug === slug); if (!p) throw new Error('PRODUCTO_INEXISTENTE')
    const fresh = up.filter(x => x.slug === slug).sort((a, b) => a.n - b.n).map(x => x.url), images = [...add && realPhoto(p) ? p.images : [], ...fresh]
    if (images.length > MAX_PICS) throw new Error(`${title(p)}: quedarían ${images.length} fotos y entran hasta ${MAX_PICS}.`)
    return diff(p, { ...p, images, photo_real: true, photo_ai: ai || add && drawn(p) }) ?? []
  })
}
export const pendingCsv = (l: Product[]) => '\uFEFF' + [['Perfume', 'Concentración', 'ML', 'Nombre del archivo'], ...l.map(p => [title(p), p.concentration ?? 'falta', p.ml ?? 'falta', fileFor(p)])].map(r => r.map(c => /[";\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c).replace(/^(?=[=+\-@])/, "'")).join(';')).join('\r\n')
