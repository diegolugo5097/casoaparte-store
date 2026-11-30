import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

// Tienda y panel se cargan por separado para que sus estilos no se mezclen.
const StorePage = lazy(() => import('./store/StorePage.jsx'));
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

const Loading = () => (
  <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#8a9099', fontFamily: 'sans-serif' }}>
    Cargando…
  </div>
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="*" element={<StorePage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </React.StrictMode>
);
