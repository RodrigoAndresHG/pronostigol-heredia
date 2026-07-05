import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.tsx';
import MotionProvider from './movimiento/MotionProvider.tsx';
import { SonidoProvider } from './movimiento/SonidoContext.tsx';

/**
 * Auto-actualización de la PWA. El service worker se genera con skipWaiting +
 * clientsClaim, así que una versión nueva se activa y toma control sola — pero
 * la página ya cargada seguiría con el bundle VIEJO hasta recargar a mano. Al
 * detectar que un SW nuevo tomó control (`controllerchange`), recargamos una
 * vez para servir el bundle nuevo. Sin esto, cada deploy queda "invisible" para
 * quien ya tiene la app abierta. El guard evita recargar en la primera
 * instalación (cuando aún no había ningún SW controlando la página).
 */
if ('serviceWorker' in navigator) {
  const habiaControlador = !!navigator.serviceWorker.controller;
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaControlador || recargando) return;
    recargando = true;
    window.location.reload();
  });
}

/**
 * Punto de entrada.
 *   BrowserRouter → SonidoProvider → MotionProvider → App
 * - MotionProvider: respeto global a prefers-reduced-motion.
 * - SonidoProvider: micro-sonidos UI compartidos (apagados por defecto).
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SonidoProvider>
        <MotionProvider>
          <App />
        </MotionProvider>
      </SonidoProvider>
    </BrowserRouter>
  </StrictMode>
);
