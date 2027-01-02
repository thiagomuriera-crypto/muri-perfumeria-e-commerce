import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/manrope/index.css'
import './styles.css'
import { Layout } from './components/layout.tsx'
import { IS_PREVIEW } from './lib/api.ts'
import { StoreProvider } from './lib/store.tsx'
import { Catalog } from './pages/catalog.tsx'
import { Home } from './pages/home.tsx'
import { NotFound, ProductPage } from './pages/product.tsx'
const Admin = lazy(() => import('./admin/admin.tsx'))
const Router = IS_PREVIEW ? MemoryRouter : BrowserRouter
createRoot(document.getElementById('root')!).render(<StrictMode><Router><StoreProvider><Suspense fallback={<div className="boot"><i className="spin" /></div>}><Routes>
  <Route path="/admin" element={<Admin />} />
  <Route element={<Layout />}><Route path="/" element={<Home />} /><Route path="/catalogo/:cat?" element={<Catalog />} /><Route path="/producto/:slug" element={<ProductPage />} /><Route path="*" element={<NotFound />} /></Route>
</Routes></Suspense></StoreProvider></Router></StrictMode>)
