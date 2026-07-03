/**
 * Enlaces externos de la marca HeredIA + helpers de seguimiento.
 *
 * TODO lo de captación de tráfico (WhatsApp, LMS) sale de aquí. Si cambias
 * una URL, la cambias una sola vez en este archivo.
 */

/** Canal de WhatsApp (broadcast) donde publicas predicciones. */
export const WHATSAPP_CANAL =
  'https://whatsapp.com/channel/0029VbD3AGkLikg5aJbgRq0l';

/** Dominio del LMS / plataforma de la metodología HeredIA. */
export const LMS_URL = 'https://builder.rodriheredia.com';

/**
 * Registro del CURSO GRATIS (captura de email). El tráfico del Mundial aterriza
 * AQUÍ, no en la home genérica del LMS. `intent=explore` = camino gratuito.
 */
export const LMS_REGISTRO_URL = `${LMS_URL}/registro`;

/**
 * URL del registro del curso gratis con UTMs, para atribuir el tráfico de
 * PronostiGol en el LMS. `contenido` identifica el punto exacto del que vino el
 * clic (ej. 'inicio', 'historial', 'modal'). El LMS lo guarda en /registro.
 */
export function lmsConSeguimiento(contenido: string): string {
  return conUtm(LMS_REGISTRO_URL, contenido, { intent: 'explore' });
}

/**
 * Igual que `lmsConSeguimiento` pero para el Canal de WhatsApp. Así, en tus
 * analytics, ves desde qué punto de la app (barra, modal, card, footer…)
 * vino cada suscripción al canal.
 */
export function canalConSeguimiento(contenido: string): string {
  return conUtm(WHATSAPP_CANAL, contenido);
}

/** Añade los UTMs estándar de la campaña (y params extra) a una URL. */
function conUtm(
  base: string,
  contenido: string,
  extra?: Record<string, string>
): string {
  try {
    const u = new URL(base);
    // Params propios (p. ej. intent) antes que los UTMs, para que la URL quede
    // como .../registro?intent=explore&utm_source=pronostigol&...
    for (const [k, v] of Object.entries(extra ?? {})) u.searchParams.set(k, v);
    u.searchParams.set('utm_source', 'pronostigol');
    u.searchParams.set('utm_medium', 'app');
    u.searchParams.set('utm_campaign', 'mundial');
    u.searchParams.set('utm_content', contenido);
    return u.toString();
  } catch {
    return base;
  }
}
