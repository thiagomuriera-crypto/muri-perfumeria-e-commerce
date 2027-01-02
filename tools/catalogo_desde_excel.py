"""Genera src/data/catalogo.json y supabase/seed.sql desde el Excel de costos.
Solo salen nombre, precios de venta y stock: los COSTOS nunca se copian al proyecto.
Uso: python tools/catalogo_desde_excel.py <excel.xlsx>"""
import sys, re, json, decimal, unicodedata, openpyxl, os
R = os.path.join(os.path.dirname(__file__), '..')
rows = list(openpyxl.load_workbook(sys.argv[1], data_only=True)['PRODUCTOS'].iter_rows(min_row=6, values_only=True))
BRANDS = ['Maison Alhambra','French Avenue','Al Haramain','Jo Milano','Calvin Klein','Lattafa','Armaf','Afnan','Rayhaan','Rasasi','Zimaya','Montale','Bharara']
ALIAS = {'Hawas ice':('Rasasi','Hawas Ice'),'Riffiss momento':('Riiffs','Momento'),'Club de nuit Maleka':('Armaf','Club de Nuit Maleka'),'Vulcan feu':('French Avenue','Vulcan Feu'),
         'Afnan 9pm night out':('Afnan','9PM Night Out'),'Armaf Club de nuit sillage':('Armaf','Club de Nuit Sillage'),'Lattafa Qaed al fursan 90ml':('Lattafa','Qaed Al Fursan')}
DIS = {'Calvin Klein','Montale','Jo Milano'}
def norm(s): return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode()).strip('-')
def money(v):   # el valor de la planilla con sus centavos; una fracción de centavo va al más cercano (45740.625 -> 45740.63)
    if v in (None,'',0): return None
    d = decimal.Decimal(str(v)).quantize(decimal.Decimal('.01'), decimal.ROUND_HALF_UP); return int(d) if d == d.to_integral() else float(d)
N = json.load(open(os.path.join(R,'tools/fichas_verificadas.json')))
out, seen, dup = [], set(), []
for i, r in enumerate(rows, 6):
    if not r[0]: continue
    raw = r[0].strip(); key = norm(raw)
    if key in seen: dup.append((i, raw, money(r[6]))); continue
    seen.add(key); brand, name = ALIAS.get(raw, (None, None))
    if not brand:
        brand = next(b for b in BRANDS if raw.startswith(b)); name = raw[len(brand):].strip()
    ml = re.search(r'(\d+)\s*ml', raw, re.I); conc = 'Extrait' if 'Extrait' in raw else 'EDP' if 'EDP' in raw else 'EDT' if 'EDT' in raw else None
    name = re.sub(r'\s*\b(EDP|EDT|Extrait|\d+\s*ml)\b', '', name, flags=re.I).strip()
    slug = norm(f'{brand} {name}'); f = N.get(slug, {})
    p = dict(slug=slug, import_key=key, brand=brand, name=name, category='disenador' if brand in DIS else 'arabes',
        concentration=conc or f.get('concentration'), ml=int(ml[1]) if ml else None, gender=f.get('gender'), family=f.get('family'), description=f.get('description'),
        notes_top=f.get('top',[]), notes_heart=f.get('heart',[]), notes_base=f.get('base',[]), intensity=None, longevity=None, occasions=[],
        price_retail=money(r[6]), price_wholesale=money(r[7]), price_advanced=None, offer_price=None, stock=int(r[10]) if r[10] not in (None,'') else None,
        active=True, featured=False, is_new=False, bestseller=False, images=[])
    out.append(p)
# Una fila repetida con otro precio no se elige sola: queda sin precio hasta que el dueño la aclare.
for _, raw, _ in dup:
    for p in out:
        if p['import_key'] == norm(raw): p['price_retail'] = p['price_wholesale'] = None
miss = set(N)-{p['slug'] for p in out}; assert not miss, miss
assert len({p['slug'] for p in out}) == len(out)
json.dump(out, open(os.path.join(R,'src/data/catalogo.json'),'w'), ensure_ascii=False, indent=1)
q = lambda v: 'null' if v is None else ("true" if v is True else "false" if v is False else str(v) if isinstance(v,(int,float)) else "array["+','.join(q(x) for x in v)+"]::text[]" if isinstance(v,list) else "'"+v.replace("'","''")+"'")
cols = list(out[0])
open(os.path.join(R,'supabase/seed.sql'),'w').write('-- Catálogo inicial generado desde el Excel (sin costos). El precio avanzado y el stock quedan sin cargar a propósito.\ninsert into public.products ('+', '.join(cols)+') values\n'+',\n'.join('('+', '.join(q(p[c]) for c in cols)+')' for p in out)+'\non conflict (slug) do nothing;\n')
print(len(out), 'productos;', sum(p['price_retail'] is None for p in out), 'sin precio;', 'duplicados omitidos:', dup); print({p['brand'] for p in out})
