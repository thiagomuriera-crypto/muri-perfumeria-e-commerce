// Planillas para que el dueño complete, sin costos: docs/lanzamiento/*.csv. Salen del catálogo del repositorio. Uso: node tools/plantillas.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { priceSheet, stockSheet } from '../src/lib/importer.ts'
import { pendingCsv } from '../src/lib/photos.ts'
import { realPhoto } from '../src/lib/products.ts'
const l = JSON.parse(readFileSync('src/data/catalogo.json', 'utf8')).sort((a, b) => a.slug < b.slug ? -1 : 1), out = (n, t) => { writeFileSync('docs/lanzamiento/' + n, t); console.log(n, t.split(/\r?\n/).filter(Boolean).length - 1, 'filas') }
out('stock.csv', stockSheet(l)); out('precios-faltantes.csv', priceSheet(l)); out('fotos-pendientes.csv', pendingCsv(l.filter(p => !realPhoto(p))))
