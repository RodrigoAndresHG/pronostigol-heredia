import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Llave, CruceResuelto, OcupanteSlot } from '../lib/eliminatorias';
import { fasePorDefecto } from '../lib/eliminatorias';
import type { ConsensoPartido } from '../../api/predicciones.ts';
import { equipoPorId } from '../datos/equipos.js';
import { partidoPorId } from '../datos/partidos.js';
import { usePredicciones } from '../juego/usePredicciones';
import { fechaCorta, horaLocal } from '../lib/zonaHoraria';

/**
 * La Llave, COMPACTA y mobile-first — pensada para el landing.
 *
 * El árbol completo (31 cruces) no cabe legible en un celular como cuadro
 * horizontal. Aquí se navega por RONDA (un selector de chips) y cada ronda es
 * una lista vertical: cero scroll lateral, todo entra en pantalla. Cada cruce
 * de la Ronda de 32 muestra el consenso de las 3 IAs (barra local/empate/
 * visitante) y enlaza a su desglose. El de Ecuador va resaltado.
 *
 * Trae /api/llave (estructura resuelta) + /api/predicciones (consenso). El
 * cuadro completo en árbol vive en /torneo para quien lo quiera.
 */
const CHIP: Record<string, string> = {
  r32: 'R32',
  r16: 'Octavos',
  cuartos: 'Cuartos',
  semis: 'Semis',
  final: 'Final',
};
const NUM_RONDA: Record<string, number> = { r32: 32, r16: 16, cuartos: 8, semis: 4, final: 2 };

/** Prefijo de id de fixture por fase (las que tienen fixtures cargados). */
const PREFIJO_ID: Record<string, string> = { r32: 'R32', r16: 'R16', cuartos: 'QF', semis: 'SF', final: 'F' };
/** Id del partido de un cruce (para fecha, link y consenso), o null si su fase aún no tiene fixtures. */
function idCruce(fase: string, numero: number): string | null {
  const p = PREFIJO_ID[fase];
  return p ? `${p}-${numero}` : null;
}

function LlaveCompacta() {
  const [llave, setLlave] = useState<Llave | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'ok' | 'error'>('cargando');
  // Arranca en r32 y, al cargar la llave, salta a la ronda en curso (octavos
  // hoy; cuartos cuando se cierren). Los chips de ronda solo aparecen tras la
  // carga, así que esto nunca pisa una elección del usuario.
  const [faseSel, setFaseSel] = useState<string>('r32');
  const consensos = usePredicciones();

  useEffect(() => {
    let cancelado = false;
    fetch('/api/llave')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('http'))))
      .then((d: { llave: Llave }) => {
        if (!cancelado) {
          setLlave(d.llave);
          setFaseSel(fasePorDefecto(d.llave));
          setEstado('ok');
        }
      })
      .catch(() => {
        if (!cancelado) setEstado('error');
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const ronda = llave?.rondas.find((r) => r.fase === faseSel);
  // Ordenamos por fecha (cronológico, lo más útil en el landing) las rondas que
  // ya tienen fixtures cargados (R32, Octavos). En rondas sin fixtures, el
  // fechaISO es '' para todos → orden estructural del bracket, estable.
  const fechaDe = (numero: number) =>
    partidoPorId(idCruce(faseSel, numero) ?? '')?.fechaISO ?? '';
  const cruces = ronda
    ? [...ronda.cruces].sort((a, b) =>
        fechaDe(a.numero).localeCompare(fechaDe(b.numero))
      )
    : [];

  return (
    <section>
      <p className="kicker text-cyan">La llave en vivo</p>
      <h2 className="mt-3 font-display text-3xl sm:text-5xl font-semibold text-tinta-titulo leading-[1.08]">
        Camino al título.
      </h2>
      <p className="mt-3 max-w-lectura text-[15px] text-tinta-cuerpo leading-relaxed">
        Las eliminatorias, partido a partido — con lo que predicen las{' '}
        <span className="text-verde">3 IAs</span> en cada cruce. Toca cualquiera
        para ver el desglose.
      </p>

      {/* Mini-mapa del torneo: 32 → … → trofeo */}
      <div className="mt-6 flex items-center gap-1.5 font-mono text-[13px]">
        {['r32', 'r16', 'cuartos', 'semis', 'final'].map((f, i) => (
          <span key={f} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-tinta-linea">›</span>}
            <span className={f === faseSel ? 'text-verde font-semibold' : 'text-tinta-mute'}>
              {NUM_RONDA[f]}
            </span>
          </span>
        ))}
        <span className="text-tinta-linea">›</span>
        <span aria-hidden className="text-base leading-none">🏆</span>
      </div>

      {/* Selector de ronda */}
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {(llave?.rondas ?? []).map((r) => {
          const activo = r.fase === faseSel;
          return (
            <button
              key={r.fase}
              onClick={() => setFaseSel(r.fase)}
              className={`shrink-0 font-mono text-[12px] px-3.5 py-1.5 rounded-full border transition-colors ${
                activo
                  ? 'bg-verde border-verde text-tinta-fondo font-semibold'
                  : 'border-tinta-linea text-tinta-cuerpo hover:border-tinta-mute'
              }`}
            >
              {CHIP[r.fase] ?? r.etiqueta}
            </button>
          );
        })}
      </div>

      {estado === 'cargando' && (
        <p className="mt-6 font-mono text-[13px] text-tinta-mute animate-pulse-señal uppercase tracking-wide">
          Cargando la llave…
        </p>
      )}
      {estado === 'error' && (
        <p className="mt-6 font-mono text-[13px] text-alerta">
          No se pudo cargar la llave. Intenta recargar.
        </p>
      )}

      {estado === 'ok' && ronda && (
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 max-w-4xl">
          {cruces.map((c) => (
            <FilaCruce
              key={c.numero}
              cruce={c}
              fase={faseSel}
              consenso={consensos.get(idCruce(faseSel, c.numero) ?? '')}
            />
          ))}
        </div>
      )}

      <div className="mt-6">
        <Link
          to="/torneo"
          className="inline-flex items-center gap-2 font-mono text-[13px] text-cyan hover:text-tinta-titulo transition-colors"
        >
          Ver el cuadro completo <span aria-hidden>→</span>
        </Link>
      </div>
    </section>
  );
}

function FilaCruce({
  cruce,
  fase,
  consenso,
}: {
  cruce: CruceResuelto;
  fase: string;
  consenso?: ConsensoPartido;
}) {
  const idPartido = idCruce(fase, cruce.numero);
  const partido = idPartido ? partidoPorId(idPartido) : undefined;
  const ecuador =
    cruce.local.equipoId === 'ECU' || cruce.visitante.equipoId === 'ECU';
  const fin = cruce.resultado; // presente solo si ya se jugó
  // ¿Acertó el consenso el ganador (1X2 de los 90')?
  const aciertoIA = fin && consenso ? consenso.favorito === fin.ganador : null;
  // Quién ganó el cruce (por penales si el marcador quedó igualado), para
  // resaltarlo. Sin resultado aún, se resalta al favorito del consenso.
  const ganaLado = (o: OcupanteSlot, lado: 'local' | 'visitante') =>
    fin
      ? fin.ganadorPenales
        ? fin.ganadorPenales === o.equipoId
        : fin.ganador === lado
      : consenso?.favorito === lado;

  const contenido = (
    <article
      className={`rounded-lg border bg-tinta-tarjeta px-4 py-3 transition-colors ${
        ecuador
          ? 'border-verde/50'
          : partido
            ? 'border-tinta-linea hover:border-tinta-mute'
            : 'border-tinta-linea/60'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-wide text-tinta-mute">
          {partido
            ? `${fechaCorta(partido.fechaISO)} · ${horaLocal(partido.fechaISO)}`
            : `Partido ${cruce.numero}`}
        </span>
        {fin ? (
          <span className="font-mono text-[9px] uppercase tracking-wide text-verde border border-verde/40 rounded px-1.5 py-px">
            Final
          </span>
        ) : ecuador ? (
          <span className="font-mono text-[9px] uppercase tracking-wide text-verde border border-verde/40 rounded px-1.5 py-px">
            🇪🇨 Ecuador
          </span>
        ) : partido ? (
          <span aria-hidden className="text-tinta-mute text-sm leading-none">
            ›
          </span>
        ) : null}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <LadoEquipo o={cruce.local} destacado={ganaLado(cruce.local, 'local')} />
        {fin ? (
          <span className="font-mono text-[15px] font-semibold text-tinta-titulo shrink-0 tabular-nums flex items-baseline gap-1">
            <span>
              {fin.golesLocal}
              <span className="text-tinta-mute px-0.5">–</span>
              {fin.golesVisitante}
            </span>
            {fin.ganadorPenales && (
              <span className="text-[9px] font-normal uppercase tracking-wide text-tinta-mute">
                pen
              </span>
            )}
          </span>
        ) : (
          <span className="font-mono text-[11px] text-tinta-mute shrink-0">vs</span>
        )}
        <LadoEquipo
          o={cruce.visitante}
          destacado={ganaLado(cruce.visitante, 'visitante')}
          alineadoDerecha
        />
      </div>

      {partido &&
        (fin ? (
          <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wide">
            {aciertoIA === null ? (
              <span className="text-tinta-mute">Resultado final</span>
            ) : aciertoIA ? (
              <span className="text-verde">✓ el consenso acertó</span>
            ) : (
              <span className="text-tinta-mute">✗ el consenso falló</span>
            )}
            {consenso?.marcador && (
              <span className="text-tinta-mute shrink-0">pronóstico {consenso.marcador}</span>
            )}
          </div>
        ) : consenso ? (
          <BarraConsenso consenso={consenso} />
        ) : (
          <p className="mt-2.5 font-mono text-[10px] uppercase tracking-wide text-tinta-mute">
            Las 3 IAs lo analizan pronto
          </p>
        ))}
    </article>
  );

  return partido ? (
    <Link to={`/partido/${idPartido}`} className="block">
      {contenido}
    </Link>
  ) : (
    contenido
  );
}

function LadoEquipo({
  o,
  destacado,
  alineadoDerecha,
}: {
  o: OcupanteSlot;
  destacado?: boolean;
  alineadoDerecha?: boolean;
}) {
  if (!o.equipoId) {
    return (
      <span
        className={`font-mono text-[12px] text-tinta-mute truncate min-w-0 ${alineadoDerecha ? 'text-right' : ''}`}
      >
        {o.etiqueta}
      </span>
    );
  }
  const e = equipoPorId(o.equipoId);
  return (
    <span
      className={`flex items-center gap-1.5 min-w-0 ${alineadoDerecha ? 'flex-row-reverse' : ''}`}
    >
      <span aria-hidden>{e.banderaEmoji}</span>
      <span
        className={`text-[15px] truncate ${
          destacado ? 'text-tinta-titulo font-semibold' : 'text-tinta-cuerpo'
        }`}
      >
        {e.id}
      </span>
    </span>
  );
}

function BarraConsenso({ consenso }: { consenso: ConsensoPartido }) {
  const [pl, pe, pv] = consenso.prob;
  const etiqFav =
    consenso.favorito === 'local'
      ? `${pl}%`
      : consenso.favorito === 'visitante'
        ? `${pv}%`
        : `empate ${pe}%`;
  return (
    <div className="mt-2.5">
      <div className="flex h-1.5 rounded-full overflow-hidden bg-tinta-fondo">
        <div className="bg-verde" style={{ width: `${pl}%` }} />
        <div className="bg-tinta-linea" style={{ width: `${pe}%` }} />
        <div className="bg-cyan" style={{ width: `${pv}%` }} />
      </div>
      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-tinta-mute">
        <span>
          <span className="text-verde">●</span> IA: favorito {etiqFav}
        </span>
        {consenso.marcador && <span>marcador {consenso.marcador}</span>}
      </div>
    </div>
  );
}

export default LlaveCompacta;
