import type { LetraGrupo } from '../tipos/index.js';
import { calcularPosiciones } from './posiciones.js';
import { LETRAS_GRUPOS } from '../datos/grupos.js';
import { PARTIDOS, partidoPorId } from '../datos/partidos.js';
import {
  RONDA_32,
  AVANCE,
  ORDEN_R32,
  COLUMNAS_LLAVE,
  PARTIDOS_POR_GRUPO,
  TERCEROS_QUE_CLASIFICAN,
  GANADORES_PENALES,
  type SlotRef,
  type FaseLlave,
} from '../datos/eliminatorias.js';

/**
 * Llave en vivo — lógica PURA.
 *
 * Cruza la tabla de posiciones (derivada de los resultados reales) con la
 * estructura fija de la Ronda de 32 para ubicar a cada selección en su slot.
 *
 * Estados de un slot:
 *   - confirmado: el grupo ya cerró (6/6 partidos) → la posición es definitiva.
 *   - provisional: el grupo va avanzado (≥4 partidos) pero aún puede cambiar.
 *   - sin resolver: muy temprano, o es un slot de tercero (su ubicación exacta
 *     la fija el Anexo C de FIFA al cerrarse los 12 grupos). Se muestra la
 *     etiqueta ("1A", "3º C/E/F/H/I").
 *
 * Los terceros no se "ubican" en su slot todavía: primero porque los 8 mejores
 * no se conocen hasta cerrar los 12 grupos, y segundo porque el reparto a
 * slots requiere la tabla de combinaciones (Anexo C). Mientras tanto se publica
 * la CARRERA por los mejores terceros: el ranking en vivo de los 12 terceros.
 */

interface ResultadoMin {
  partidoId: string;
  golesLocal: number;
  golesVisitante: number;
}

/** Cuántos partidos del grupo se necesitan jugados para mostrar al ocupante provisional. */
const MIN_PARA_PROVISIONAL = 4;

export interface OcupanteSlot {
  /** Etiqueta del slot, siempre presente ("1A", "3º C/E/F/H/I"). */
  etiqueta: string;
  /** Equipo que ocupa el slot, si ya se puede mostrar. */
  equipoId?: string;
  /** El grupo cerró: la posición es definitiva. */
  confirmado: boolean;
  /** Se muestra al equipo pero el grupo aún no cierra (puede cambiar). */
  provisional?: boolean;
}

/** Marcador final de un cruce ya jugado. */
export interface ResultadoCruce {
  golesLocal: number;
  golesVisitante: number;
  /**
   * Lado ganador en los 90'/120'. 'empate' = igualdad tras tiempo reglamentario
   * (y alargue): el cruce se definió por penales (ver `ganadorPenales`).
   */
  ganador: 'local' | 'visitante' | 'empate';
  /**
   * Si fue empate definido por PENALES, el `equipoId` del que avanzó. Permite
   * propagar al ganador y resaltarlo aunque el marcador en goles sea igualado.
   */
  ganadorPenales?: string;
}

export interface CruceResuelto {
  numero: number;
  local: OcupanteSlot;
  visitante: OcupanteSlot;
  /** Presente solo si el partido ya se jugó y su marcador está registrado. */
  resultado?: ResultadoCruce;
}

export interface TerceroFila {
  equipoId: string;
  grupo: LetraGrupo;
  pts: number;
  dg: number;
  gf: number;
  /** Está entre los 8 mejores terceros (provisional si su grupo no cerró). */
  clasifica: boolean;
  /** Su grupo ya cerró: su récord de tercero es definitivo. */
  confirmado: boolean;
}

export interface RondaLlave {
  fase: 'r32' | FaseLlave;
  etiqueta: string;
  cruces: CruceResuelto[];
}

export interface Llave {
  /** El árbol completo en columnas (R32→Final) para dibujar la llave. */
  rondas: RondaLlave[];
  /** Los 12 terceros ordenados; los 8 primeros clasifican. */
  terceros: TerceroFila[];
  /** Cuántos de los 12 grupos ya cerraron. */
  gruposCompletos: number;
}

export function construirLlave(resultados: ResultadoMin[]): Llave {
  const grupos = calcularPosiciones(resultados);
  const porGrupo = new Map(grupos.map((g) => [g.grupo, g]));

  // Partidos jugados por grupo → saber si el grupo cerró o va avanzado.
  const jugados = new Map<LetraGrupo, number>();
  for (const l of LETRAS_GRUPOS) jugados.set(l, 0);
  const conResultado = new Set(resultados.map((r) => r.partidoId));
  const resPorId = new Map(resultados.map((r) => [r.partidoId, r]));
  const ganadorDeGoles = (
    gl: number,
    gv: number
  ): 'local' | 'visitante' | 'empate' =>
    gl > gv ? 'local' : gv > gl ? 'visitante' : 'empate';
  for (const p of PARTIDOS) {
    if (p.grupo && conResultado.has(p.id)) {
      jugados.set(p.grupo, (jugados.get(p.grupo) ?? 0) + 1);
    }
  }
  const completo = (l: LetraGrupo) => (jugados.get(l) ?? 0) >= PARTIDOS_POR_GRUPO;

  const ocupante = (slot: SlotRef): OcupanteSlot => {
    // Los terceros no se ubican aún (dependen del Anexo C + cierre de grupos).
    if (slot.tipo === 'tercero' || !slot.grupo) {
      return { etiqueta: slot.etiqueta, confirmado: false };
    }
    const fila = porGrupo.get(slot.grupo)!.filas[slot.tipo === 'ganador' ? 0 : 1];
    const jug = jugados.get(slot.grupo) ?? 0;
    if (completo(slot.grupo)) {
      return { etiqueta: slot.etiqueta, equipoId: fila.equipoId, confirmado: true };
    }
    if (jug >= MIN_PARA_PROVISIONAL) {
      return {
        etiqueta: slot.etiqueta,
        equipoId: fila.equipoId,
        confirmado: false,
        provisional: true,
      };
    }
    return { etiqueta: slot.etiqueta, confirmado: false };
  };

  // Con los 12 grupos cerrados, la R32 ya está definida: usamos los fixtures
  // con equipos resueltos como fuente de verdad — eso ubica también a los
  // terceros (Anexo C). Antes de eso, derivamos por slot desde las posiciones
  // (llenado en vivo: 1º/2º provisional→confirmado, terceros como etiqueta).
  const todosLosGruposCerrados = LETRAS_GRUPOS.every(completo);

  // Prefijo del id de fixture por fase (las rondas con fixtures cargados). Al
  // cargar cuartos/semis/final basta añadirlos aquí para que sus resultados se
  // adjunten y sus ganadores propaguen igual que R32→octavos.
  const PREFIJO_FIXTURE: Record<string, string> = { r32: 'R32', r16: 'R16', cuartos: 'QF', semis: 'SF', final: 'F' };
  // Quién avanza de cada cruce ya resuelto → alimenta la ronda siguiente.
  const ganadorDe = new Map<number, string>();

  // Adjunta el marcador final a un cruce si su partido ya se jugó (según fase).
  const adjuntarResultado = (cruce: CruceResuelto, fase: string) => {
    const prefijo = PREFIJO_FIXTURE[fase];
    if (!prefijo) return;
    const r = resPorId.get(`${prefijo}-${cruce.numero}`);
    if (!r) return;
    const ganador = ganadorDeGoles(r.golesLocal, r.golesVisitante);
    cruce.resultado = {
      golesLocal: r.golesLocal,
      golesVisitante: r.golesVisitante,
      ganador,
      // Empate resuelto por penales: el ganador anotado a mano (ver datos).
      ...(ganador === 'empate' && GANADORES_PENALES[cruce.numero]
        ? { ganadorPenales: GANADORES_PENALES[cruce.numero] }
        : {}),
    };
  };

  // Acumula los ganadores (por goles, o por penales si hubo empate) de un
  // conjunto de cruces en `ganadorDe`, para propagarlos a la ronda siguiente.
  const acumularGanadores = (cruces: CruceResuelto[]) => {
    for (const c of cruces) {
      if (!c.resultado) continue;
      const { ganador, ganadorPenales } = c.resultado;
      if (ganador !== 'empate') {
        const id = ganador === 'local' ? c.local.equipoId : c.visitante.equipoId;
        if (id) ganadorDe.set(c.numero, id);
      } else if (ganadorPenales) {
        ganadorDe.set(c.numero, ganadorPenales);
      }
    }
  };

  const cruces32: CruceResuelto[] = RONDA_32.map((c) => {
    const fixture = todosLosGruposCerrados ? partidoPorId(`R32-${c.numero}`) : undefined;
    return fixture && fixture.fase === 'r32'
      ? {
          numero: c.numero,
          local: { etiqueta: c.local.etiqueta, equipoId: fixture.equipoLocalId, confirmado: true },
          visitante: {
            etiqueta: c.visitante.etiqueta,
            equipoId: fixture.equipoVisitanteId,
            confirmado: true,
          },
        }
      : {
          numero: c.numero,
          local: ocupante(c.local),
          visitante: ocupante(c.visitante),
        };
  });
  cruces32.forEach((c) => adjuntarResultado(c, 'r32'));
  acumularGanadores(cruces32);

  const porNumero = new Map(cruces32.map((c) => [c.numero, c]));
  // Slot de una ronda posterior: si el cruce que lo alimenta ya tiene ganador,
  // se ubica al equipo; si no, se muestra "Gan. N" a la espera del resultado.
  const slotAvance = (n: number): OcupanteSlot => {
    const id = ganadorDe.get(n);
    return id
      ? { etiqueta: `Gan. ${n}`, equipoId: id, confirmado: true }
      : { etiqueta: `Gan. ${n}`, confirmado: false };
  };

  // Árbol completo en columnas. Se procesa EN ORDEN (r32 → octavos → …) para que
  // el ganador de cada ronda alimente la siguiente: se adjunta el resultado de
  // cada cruce y se acumulan sus ganadores antes de construir la ronda que sigue.
  const rondas: RondaLlave[] = [];
  for (const { fase, etiqueta } of COLUMNAS_LLAVE) {
    if (fase === 'r32') {
      rondas.push({ fase, etiqueta, cruces: ORDEN_R32.map((n) => porNumero.get(n)!) });
      continue;
    }
    const cruces = AVANCE.filter((a) => a.fase === fase).map((a) => ({
      numero: a.numero,
      local: slotAvance(a.localDe),
      visitante: slotAvance(a.visitanteDe),
    }));
    cruces.forEach((c) => adjuntarResultado(c, fase));
    acumularGanadores(cruces); // sus ganadores alimentan la ronda siguiente
    rondas.push({ fase, etiqueta, cruces });
  }

  // Carrera por los mejores terceros: el 3.º de cada grupo, rankeado global.
  const terceros: TerceroFila[] = LETRAS_GRUPOS.map((l) => {
    const f = porGrupo.get(l)!.filas[2];
    return {
      equipoId: f.equipoId,
      grupo: l,
      pts: f.pts,
      dg: f.dg,
      gf: f.gf,
      clasifica: false,
      confirmado: completo(l),
    };
  });
  terceros.sort(
    (a, b) =>
      b.pts - a.pts ||
      b.dg - a.dg ||
      b.gf - a.gf ||
      a.equipoId.localeCompare(b.equipoId)
  );
  terceros.forEach((tf, i) => {
    tf.clasifica = i < TERCEROS_QUE_CLASIFICAN;
  });

  const gruposCompletos = LETRAS_GRUPOS.filter(completo).length;

  return { rondas, terceros, gruposCompletos };
}

// Orden de avance de las rondas eliminatorias, de la más ancha a la final.
const ORDEN_FASES_LLAVE = ['r32', 'r16', 'cuartos', 'semis', 'final'] as const;

/**
 * Ronda "en curso" en la que conviene abrir la llave: la primera (r32 → … →
 * final) que todavía tiene algún cruce sin jugar. Así el landing enfoca solo
 * la ronda viva (hoy octavos; al cerrarse, cuartos) sin fijar nada a mano. Si
 * todo está jugado, devuelve la final.
 */
export function fasePorDefecto(llave: Llave): string {
  for (const fase of ORDEN_FASES_LLAVE) {
    const ronda = llave.rondas.find((r) => r.fase === fase);
    if (ronda && ronda.cruces.some((c) => !c.resultado)) return fase;
  }
  return 'final';
}
