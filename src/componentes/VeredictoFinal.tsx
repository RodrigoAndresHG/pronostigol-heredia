import { Link } from 'react-router-dom';
import type { ConsensoPartido } from '../../api/predicciones.ts';
import type { Partido, BoletinActor } from '../tipos';
import { equipoPorId } from '../datos/equipos.js';
import { PuenteMetodo } from './Llamados';
import Reveal from '../movimiento/Reveal';
import { fechaCompleta, horaLocal } from '../lib/zonaHoraria';

/**
 * El Veredicto Final — la pieza de cierre del Mundial en el inicio.
 *
 * Solo aparece cuando la FINAL es el próximo partido (o ya se jugó). No duplica
 * el desglose por partido (la Mesa de Deliberación, la Autopsia y el Dossier
 * viven en /partido/:id): aquí se junta lo único que solo se puede decir al
 * final — la llamada de las 3 IAs para el título, al lado de su track record
 * de todo el torneo. La credibilidad se gana con el historial, no con la
 * predicción; por eso van juntos.
 *
 * Los datos llegan por props desde Inicio (que ya trae historial y consensos)
 * para no disparar un segundo fetch de /api/historial.
 */
interface Props {
  /** El fixture de la final (F-104). */
  partido: Partido;
  /** Consenso de las 3 IAs para la final. Sin él, no hay nada que contar. */
  consenso?: ConsensoPartido;
  /** Fila 'Consenso' del boletín de calibración (aciertos/total del torneo). */
  balance?: BoletinActor;
  /** Resultado, si la final ya se jugó. `consensoAcerto` lo calcula el servidor. */
  resultado?: { golesLocal: number; golesVisitante: number; consensoAcerto?: boolean };
}

function VeredictoFinal({ partido, consenso, balance, resultado }: Props) {
  if (!consenso) return null;

  const local = equipoPorId(partido.equipoLocalId);
  const visitante = equipoPorId(partido.equipoVisitanteId);
  const [pLocal, pEmpate, pVisitante] = consenso.prob;

  const favorito =
    consenso.favorito === 'local'
      ? local
      : consenso.favorito === 'visitante'
        ? visitante
        : null;

  // Margen entre los dos equipos (ignorando el empate): qué tan ajustada es la
  // llamada. En la final fueron 4 puntos — de las más cerradas del torneo.
  const margen = Math.abs(pVisitante - pLocal);

  const jugada = !!resultado;
  const acertoConsenso = resultado?.consensoAcerto === true;
  const pctAcierto = balance ? Math.round(balance.tasaAcierto * 100) : null;

  return (
    <section className="border-t border-tinta-linea bg-tinta-tarjeta">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-28">
        <Reveal>
          <p className="kicker text-verde">El veredicto final</p>
          <h2 className="mt-3 font-display text-3xl sm:text-5xl font-semibold text-tinta-titulo leading-[1.08] max-w-[22ch]">
            {jugada ? 'El último veredicto.' : 'La última llamada.'}
          </h2>
          <p className="mt-4 max-w-lectura text-[15px] text-tinta-cuerpo leading-relaxed">
            Tres IAs llevan todo el Mundial prediciendo cada cruce{' '}
            <span className="text-tinta-titulo">en público y antes de que se juegue</span>. Esta es
            su llamada para el título — y, al lado, cuánto han acertado de verdad.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          {/* ─── La llamada para el título ─────────────────────────── */}
          <Link
            to={`/partido/${partido.id}`}
            className="group block rounded-lg border border-verde/30 bg-verde/[0.04] p-6 sm:p-8 hover:border-verde/60 transition-colors"
          >
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wide text-tinta-mute">
              <span>La final</span>
              <span>
                {fechaCompleta(partido.fechaISO)} · {horaLocal(partido.fechaISO)}
              </span>
            </div>

            {/* Equipos + marcador (o "vs" si no se ha jugado) */}
            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5 min-w-0">
                <span aria-hidden className="text-2xl">
                  {local.banderaEmoji}
                </span>
                <span className="font-mono text-xl sm:text-2xl font-semibold text-tinta-titulo">
                  {local.id}
                </span>
              </span>
              {jugada ? (
                <span className="font-mono text-2xl font-bold text-tinta-titulo tabular shrink-0">
                  {resultado!.golesLocal}
                  <span className="text-tinta-mute px-1">–</span>
                  {resultado!.golesVisitante}
                </span>
              ) : (
                <span className="font-mono text-[13px] text-tinta-mute shrink-0">vs</span>
              )}
              <span className="flex items-center gap-2.5 min-w-0 flex-row-reverse">
                <span aria-hidden className="text-2xl">
                  {visitante.banderaEmoji}
                </span>
                <span className="font-mono text-xl sm:text-2xl font-semibold text-tinta-titulo">
                  {visitante.id}
                </span>
              </span>
            </div>

            {/* Barra de consenso de las 3 IAs */}
            <div className="mt-6">
              <div className="flex h-2 rounded-full overflow-hidden bg-tinta-fondo">
                <div className="bg-verde" style={{ width: `${pLocal}%` }} />
                <div className="bg-tinta-linea" style={{ width: `${pEmpate}%` }} />
                <div className="bg-cyan" style={{ width: `${pVisitante}%` }} />
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-tinta-mute">
                <span>
                  <span className="text-verde">●</span> {local.id} {pLocal}%
                </span>
                <span>empate {pEmpate}%</span>
                <span>
                  {visitante.id} {pVisitante}% <span className="text-cyan">●</span>
                </span>
              </div>
            </div>

            {/* La lectura honesta. Antes del partido es una llamada; después,
                un veredicto que se compara con lo que pasó de verdad. */}
            <p className="mt-5 text-[15px] text-tinta-cuerpo leading-relaxed">
              {!favorito ? (
                <>El consenso no encontró favorito claro: la final era un volado.</>
              ) : jugada ? (
                <>
                  Las 3 IAs se inclinaron por{' '}
                  <span className="text-tinta-titulo font-semibold">{favorito.nombre}</span> por{' '}
                  <span className="text-tinta-titulo">
                    {margen} {margen === 1 ? 'punto' : 'puntos'}
                  </span>
                  {consenso.marcador && (
                    <>
                      , con un {' '}
                      <span className="font-mono text-tinta-titulo">{consenso.marcador}</span>
                    </>
                  )}
                  .{' '}
                  {acertoConsenso ? (
                    <>
                      Y <span className="text-verde font-semibold">acertaron</span>: la llamada más
                      ajustada del torneo salió bien.
                    </>
                  ) : (
                    <>
                      <span className="text-tinta-titulo font-semibold">Se equivocaron</span> — y
                      queda registrado, como los otros {' '}
                      {balance ? balance.total - balance.aciertos : ''} fallos del torneo.
                    </>
                  )}
                </>
              ) : (
                <>
                  Las 3 IAs se inclinan por{' '}
                  <span className="text-tinta-titulo font-semibold">{favorito.nombre}</span>, pero
                  apenas:{' '}
                  <span className="text-tinta-titulo">
                    {margen} {margen === 1 ? 'punto' : 'puntos'}
                  </span>{' '}
                  lo {margen === 1 ? 'separa' : 'separan'} de{' '}
                  {favorito.id === local.id ? visitante.nombre : local.nombre}
                  {consenso.marcador && (
                    <>
                      . Marcador esperado{' '}
                      <span className="font-mono text-tinta-titulo">{consenso.marcador}</span>
                    </>
                  )}
                  . De las 103 predicciones del torneo,{' '}
                  <span className="text-tinta-titulo">solo una fue más ajustada</span>.
                </>
              )}
            </p>

            <span className="mt-5 inline-flex items-center gap-2 font-mono text-[13px] text-verde group-hover:text-verde-hover transition-colors">
              Ver el debate de las 3 IAs <span aria-hidden>→</span>
            </span>
          </Link>

          {/* ─── El track record ───────────────────────────────────── */}
          <div className="rounded-lg border border-tinta-linea bg-tinta-fondo p-6 sm:p-8 flex flex-col">
            <p className="kicker">Su hoja de vida</p>

            {pctAcierto !== null && balance ? (
              <>
                {/* Sin CountUp a propósito: su render inicial es "0%" hasta que
                    el IntersectionObserver dispara, y si eso se retrasa o la
                    pestaña carga oculta, la cifra que sostiene toda la
                    credibilidad del proyecto se leería como 0%. La animación es
                    decoración; este número es el producto. */}
                <p className="mt-4 font-display font-bold text-tinta-titulo leading-none text-6xl sm:text-7xl tabular">
                  {pctAcierto}%
                </p>
                <p className="mt-3 font-mono text-[13px] text-tinta-cuerpo">
                  <span className="text-tinta-titulo tabular">
                    {balance.aciertos} de {balance.total}
                  </span>{' '}
                  aciertos del consenso
                </p>
                <p className="mt-4 text-[15px] text-tinta-cuerpo leading-relaxed">
                  {jugada ? (
                    <>
                      Balance cerrado del Mundial. Cada predicción se publicó{' '}
                      <span className="text-tinta-titulo">antes</span> del partido — con los fallos
                      incluidos. Eso es lo que hace que este {pctAcierto}% signifique algo.
                    </>
                  ) : (
                    <>
                      Cada predicción quedó publicada{' '}
                      <span className="text-tinta-titulo">antes</span> del partido — con los fallos
                      incluidos. Eso es lo que hace que este {pctAcierto}% signifique algo.
                    </>
                  )}
                </p>
              </>
            ) : (
              <p className="mt-4 text-[15px] text-tinta-cuerpo">Calculando el balance del torneo…</p>
            )}

            <Link
              to="/historial"
              className="mt-auto pt-6 inline-flex items-center gap-2 font-mono text-[13px] text-cyan hover:text-tinta-titulo transition-colors"
            >
              Ver el boletín completo <span aria-hidden>→</span>
            </Link>
          </div>
        </div>

        {/* ─── Puente al método ──────────────────────────────────── */}
        <div className="mt-10">
          <PuenteMetodo variante="banda" contenido="veredicto-final" gancho="credibilidad" />
        </div>
      </div>
    </section>
  );
}

export default VeredictoFinal;
