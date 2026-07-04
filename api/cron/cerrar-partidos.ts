import type { VercelRequest, VercelResponse } from '@vercel/node';
import { obtenerResultadosParaIngerir } from '../_lib/openfootball.js';
import { guardarResultado, leerTodosLosResultados } from '../_lib/resultados.js';
import { supabaseConfigurado } from '../_lib/almacen.js';

/**
 * Cron de cierre: ingiere los marcadores de los partidos ya jugados y los
 * guarda en la tabla `resultados`. Eso enciende automáticamente el Boletín
 * de Calibración, el Termómetro y la Autopsia (que calculan el track-record
 * sobre predicción + resultado).
 *
 * Fuente: openfootball/worldcup.json (datos abiertos, sin API key).
 *
 * SOLO-RELLENO: no pisa resultados ya registrados. Clave en eliminatoria,
 * donde openfootball `score.ft` trae el marcador de los 90' (el del alargue
 * va en `score.et`, que no leemos): un registro manual con el marcador FINAL
 * tras el alargue (p. ej. BEL 3-2 SEN) NO debe ser clobbereado por el 2-2 de
 * regulación. El registro manual (script) sí puede corregir (hace upsert).
 *
 * Auth: igual que generar-predicciones — Vercel manda Bearer <CRON_SECRET>.
 */

export const config = { maxDuration: 60 };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const esperado = process.env.CRON_SECRET;
  if (!esperado || esperado.length < 16) {
    return res
      .status(500)
      .json({ error: 'CRON_SECRET no configurada en el servidor.' });
  }
  if (req.headers.authorization !== `Bearer ${esperado}`) {
    return res.status(401).json({ error: 'Cron no autorizado.' });
  }
  if (!supabaseConfigurado()) {
    return res
      .status(500)
      .json({ error: 'Supabase no está configurada — no hay dónde guardar.' });
  }

  try {
    const aIngerir = await obtenerResultadosParaIngerir();
    // Solo-relleno: no pisar los que ya tienen resultado (manual o previo).
    const yaRegistrados = new Set(
      (await leerTodosLosResultados()).map((r) => r.partidoId)
    );

    const guardados: string[] = [];
    const saltados: string[] = [];
    const fallidos: { partidoId: string; error: string }[] = [];
    for (const r of aIngerir) {
      if (yaRegistrados.has(r.partidoId)) {
        saltados.push(r.partidoId);
        continue;
      }
      try {
        await guardarResultado(r.partidoId, r.golesLocal, r.golesVisitante);
        guardados.push(r.partidoId);
      } catch (err) {
        fallidos.push({
          partidoId: r.partidoId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return res.status(200).json({
      ejecutadoEn: new Date().toISOString(),
      jugadosDetectados: aIngerir.length,
      guardados: guardados.length,
      idsGuardados: guardados,
      saltados: saltados.length,
      idsSaltados: saltados,
      fallidos,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ error: err instanceof Error ? err.message : String(err) });
  }
}
