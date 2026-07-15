/**
 * Tests de la Llave en vivo: ubicación de clasificados directos en sus slots
 * de la Ronda de 32 (provisional vs confirmado) y carrera por los mejores
 * terceros. La estructura R32 está verificada contra fuentes oficiales.
 */

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { construirLlave, fasePorDefecto } from '../src/lib/eliminatorias.js';
import { calcularPosiciones } from '../src/lib/posiciones.js';
import { partidoPorId, PARTIDOS } from '../src/datos/partidos.js';
import { RONDA_32, ORDEN_R32 } from '../src/datos/eliminatorias.js';

function res(partidoId: string, golesLocal: number, golesVisitante: number) {
  return { partidoId, golesLocal, golesVisitante };
}

// Grupo A completo y sintético → MEX 1º (9 pts), KOR 2º, RSA 3º, CZE 4º.
const GRUPO_A_COMPLETO = [
  res('A-MD1-1', 2, 0), // MEX vence RSA
  res('A-MD1-2', 1, 0), // KOR vence CZE
  res('A-MD2-1', 0, 1), // CZE pierde con RSA
  res('A-MD2-2', 2, 0), // MEX vence KOR
  res('A-MD3-1', 0, 3), // CZE pierde con MEX (MEX 9 de 9)
  res('A-MD3-2', 1, 1), // RSA empata KOR
];

const r32cruces = (llave: ReturnType<typeof construirLlave>) =>
  llave.rondas.find((r) => r.fase === 'r32')!.cruces;
const cruce = (llave: ReturnType<typeof construirLlave>, numero: number) =>
  r32cruces(llave).find((c) => c.numero === numero)!;

test('ORDEN_R32 cubre exactamente los 16 partidos de la Ronda de 32', () => {
  assert.equal(ORDEN_R32.length, 16);
  assert.equal(new Set(ORDEN_R32).size, 16); // sin duplicados
  assert.deepEqual(
    [...ORDEN_R32].sort((a, b) => a - b),
    RONDA_32.map((c) => c.numero).sort((a, b) => a - b)
  );
});

test('sin resultados: 16 cruces, todos los slots como etiqueta', () => {
  const llave = construirLlave([]);
  assert.equal(r32cruces(llave).length, 16);
  assert.equal(llave.gruposCompletos, 0);
  assert.equal(llave.terceros.length, 12);
  // Ningún slot resuelto.
  const algunoResuelto = r32cruces(llave).some(
    (c) => c.local.equipoId || c.visitante.equipoId
  );
  assert.equal(algunoResuelto, false);
  // Etiquetas correctas del cruce M79 (1A vs 3º C/E/F/H/I).
  const m79 = cruce(llave, 79);
  assert.equal(m79.local.etiqueta, '1A');
  assert.equal(m79.visitante.etiqueta, '3º C/E/F/H/I');
});

test('grupo cerrado: ubica al 1º y al 2º en sus slots, confirmados', () => {
  const llave = construirLlave(GRUPO_A_COMPLETO);
  assert.equal(llave.gruposCompletos, 1);
  // 1A → MEX en el local de M79; 2A → KOR en el local de M73.
  const m79 = cruce(llave, 79);
  assert.equal(m79.local.equipoId, 'MEX');
  assert.equal(m79.local.confirmado, true);
  const m73 = cruce(llave, 73);
  assert.equal(m73.local.equipoId, 'KOR');
  assert.equal(m73.local.confirmado, true);
  // El slot de tercero NO se ubica (depende del Anexo C): sigue como etiqueta.
  assert.equal(m79.visitante.equipoId, undefined);
});

test('carrera de terceros: 3º de cada grupo, ordenado, con corte a 8', () => {
  const llave = construirLlave(GRUPO_A_COMPLETO);
  // RSA es el 3º del único grupo cerrado, con 4 pts → encabeza y clasifica.
  const primero = llave.terceros[0];
  assert.equal(primero.equipoId, 'RSA');
  assert.equal(primero.grupo, 'A');
  assert.equal(primero.pts, 4);
  assert.equal(primero.confirmado, true);
  assert.equal(primero.clasifica, true);
  // Top 8 clasifican; del 9.º en adelante, no.
  assert.equal(llave.terceros.filter((t) => t.clasifica).length, 8);
  assert.equal(llave.terceros[7].clasifica, true);
  assert.equal(llave.terceros[8].clasifica, false);
});

test('grupo avanzado pero no cerrado: ocupante provisional, no confirmado', () => {
  // Mismos resultados menos el último partido → grupo A con 5 jugados.
  const cincoJugados = GRUPO_A_COMPLETO.slice(0, 5);
  const llave = construirLlave(cincoJugados);
  assert.equal(llave.gruposCompletos, 0);
  const m79 = cruce(llave, 79);
  assert.equal(m79.local.equipoId, 'MEX'); // ya lidera
  assert.equal(m79.local.confirmado, false);
  assert.equal(m79.local.provisional, true);
});

test('grupo apenas arrancado (<4 jugados): slot sin ocupante, solo etiqueta', () => {
  const dosJugados = GRUPO_A_COMPLETO.slice(0, 2);
  const llave = construirLlave(dosJugados);
  const m79 = cruce(llave, 79);
  assert.equal(m79.local.equipoId, undefined);
  assert.equal(m79.local.etiqueta, '1A');
});

// ─── Fixtures R32 resueltos (fase de grupos cerrada) ──────────────────
// Cruces verificados contra el bracket oficial (Anexo C) + nuestras posiciones.

test('los 16 fixtures de la Ronda de 32 están resueltos con los equipos correctos', () => {
  const esperado: Record<number, [string, string]> = {
    73: ['RSA', 'CAN'], 74: ['GER', 'PAR'], 75: ['NED', 'MAR'], 76: ['BRA', 'JPN'],
    77: ['FRA', 'SWE'], 78: ['CIV', 'NOR'], 79: ['MEX', 'ECU'], 80: ['ENG', 'COD'],
    81: ['USA', 'BIH'], 82: ['BEL', 'SEN'], 83: ['POR', 'CRO'], 84: ['ESP', 'AUT'],
    85: ['SUI', 'ALG'], 86: ['ARG', 'CPV'], 87: ['COL', 'GHA'], 88: ['AUS', 'EGY'],
  };
  for (const [numero, [local, visitante]] of Object.entries(esperado)) {
    const p = partidoPorId(`R32-${numero}`);
    assert.ok(p, `falta el fixture R32-${numero}`);
    assert.equal(p!.fase, 'r32');
    assert.equal(p!.equipoLocalId, local, `R32-${numero} local`);
    assert.equal(p!.equipoVisitanteId, visitante, `R32-${numero} visitante`);
  }
});

test('los 4 fixtures de Cuartos (QF-97..100) existen con equipos y fase correctos', () => {
  const esperado: Record<number, [string, string]> = {
    97: ['FRA', 'MAR'], 98: ['ESP', 'BEL'], 99: ['NOR', 'ENG'], 100: ['ARG', 'SUI'],
  };
  for (const [numero, [local, visitante]] of Object.entries(esperado)) {
    const p = partidoPorId(`QF-${numero}`);
    assert.ok(p, `falta el fixture QF-${numero}`);
    assert.equal(p!.fase, 'cuartos');
    assert.equal(p!.equipoLocalId, local, `QF-${numero} local`);
    assert.equal(p!.equipoVisitanteId, visitante, `QF-${numero} visitante`);
  }
});

test('el fixture de LA FINAL (F-104) existe: ESP vs ARG, fase final', () => {
  const p = partidoPorId('F-104');
  assert.ok(p, 'falta el fixture F-104');
  assert.equal(p!.fase, 'final');
  assert.equal(p!.equipoLocalId, 'ESP');
  assert.equal(p!.equipoVisitanteId, 'ARG');
  // Es el ÚLTIMO del calendario: de eso depende que el hero sepa que el
  // Mundial terminó (ultimo.fase === 'final') una vez jugada.
  assert.equal(PARTIDOS[PARTIDOS.length - 1].id, 'F-104');
});

test('los 2 fixtures de Semifinales (SF-101..102) existen con equipos y fase correctos', () => {
  const esperado: Record<number, [string, string]> = {
    101: ['FRA', 'ESP'], 102: ['ENG', 'ARG'],
  };
  for (const [numero, [local, visitante]] of Object.entries(esperado)) {
    const p = partidoPorId(`SF-${numero}`);
    assert.ok(p, `falta el fixture SF-${numero}`);
    assert.equal(p!.fase, 'semifinal');
    assert.equal(p!.equipoLocalId, local, `SF-${numero} local`);
    assert.equal(p!.equipoVisitanteId, visitante, `SF-${numero} visitante`);
  }
});

// ─── Marcador del cruce + propagación del ganador a la ronda siguiente ──
// Cierra los 12 grupos (cualquier marcador) para que la R32 use sus fixtures
// reales; luego inyecta el resultado de un cruce y verifica el avance.
const TODOS_LOS_GRUPOS = PARTIDOS.filter((p) => p.grupo).map((p) => res(p.id, 1, 0));
const cruceEn = (
  llave: ReturnType<typeof construirLlave>,
  fase: string,
  numero: number
) => llave.rondas.find((r) => r.fase === fase)!.cruces.find((c) => c.numero === numero)!;

test('R32 jugado: el cruce lleva su marcador y el ganador avanza a octavos', () => {
  // R32-73 = RSA vs CAN; gana el visitante (CAN) 0–1.
  const llave = construirLlave([...TODOS_LOS_GRUPOS, res('R32-73', 0, 1)]);
  const c73 = cruceEn(llave, 'r32', 73);
  assert.deepEqual(
    [c73.resultado?.golesLocal, c73.resultado?.golesVisitante, c73.resultado?.ganador],
    [0, 1, 'visitante']
  );
  // M73 alimenta el local del octavo M90 (AVANCE: localDe 73) → debe ubicar a CAN.
  const m90 = cruceEn(llave, 'r16', 90);
  assert.equal(m90.local.equipoId, 'CAN');
  assert.equal(m90.local.confirmado, true);
  // El otro lado de M90 (ganador de 75, no jugado) sigue pendiente.
  assert.equal(m90.visitante.equipoId, undefined);
  assert.equal(m90.visitante.etiqueta, 'Gan. 75');
});

test('R32 empatado SIN ganador de penales registrado NO propaga', () => {
  // R32-73 no está en GANADORES_PENALES → un 1-1 deja el octavo pendiente.
  const llave = construirLlave([...TODOS_LOS_GRUPOS, res('R32-73', 1, 1)]);
  assert.equal(cruceEn(llave, 'r32', 73).resultado?.ganador, 'empate');
  const m90 = cruceEn(llave, 'r16', 90);
  assert.equal(m90.local.equipoId, undefined);
  assert.equal(m90.local.etiqueta, 'Gan. 73');
});

test('R32 empate definido por PENALES propaga al ganador registrado', () => {
  // R32-74 GER–PAR 1-1; GANADORES_PENALES[74]='PAR' → Paraguay avanza a M89 (localDe 74).
  const llave = construirLlave([...TODOS_LOS_GRUPOS, res('R32-74', 1, 1)]);
  const c74 = cruceEn(llave, 'r32', 74);
  assert.equal(c74.resultado?.ganador, 'empate');
  assert.equal(c74.resultado?.ganadorPenales, 'PAR');
  const m89 = cruceEn(llave, 'r16', 89);
  assert.equal(m89.local.equipoId, 'PAR');
  assert.equal(m89.local.confirmado, true);
});

test('R32 sin jugar: el cruce no tiene resultado y el octavo queda pendiente', () => {
  const llave = construirLlave(TODOS_LOS_GRUPOS);
  assert.equal(cruceEn(llave, 'r32', 73).resultado, undefined);
  assert.equal(cruceEn(llave, 'r16', 90).local.equipoId, undefined);
});

test('Octavo jugado: el cruce lleva su marcador y el ganador avanza a cuartos', () => {
  // Cadena completa R32 → octavos → cuartos: primero resolvemos los dos R32
  // que alimentan M90 (CAN vs MAR), luego jugamos el octavo.
  const llave = construirLlave([
    ...TODOS_LOS_GRUPOS,
    res('R32-73', 0, 1), // CAN vence a RSA → CAN al local de M90 (localDe 73)
    res('R32-75', 1, 2), // MAR vence a NED → MAR al visitante de M90 (visitanteDe 75)
    res('R16-90', 0, 3), // CAN 0–3 MAR: gana el visitante (Marruecos)
  ]);
  const m90 = cruceEn(llave, 'r16', 90);
  assert.deepEqual(
    [m90.resultado?.golesLocal, m90.resultado?.golesVisitante, m90.resultado?.ganador],
    [0, 3, 'visitante']
  );
  // M90 alimenta el visitante del cuarto M97 (AVANCE: visitanteDe 90) → Marruecos.
  const m97 = cruceEn(llave, 'cuartos', 97);
  assert.equal(m97.visitante.equipoId, 'MAR');
  assert.equal(m97.visitante.confirmado, true);
  // El otro lado de M97 (ganador del octavo M89, no jugado) sigue pendiente.
  assert.equal(m97.local.equipoId, undefined);
  assert.equal(m97.local.etiqueta, 'Gan. 89');
});

test('Octavo definido por PENALES propaga al ganador (SUI) a cuartos M100', () => {
  // Resolvemos los R32 que alimentan M96 (SUI vs COL) y jugamos el octavo 0-0;
  // GANADORES_PENALES[96]='SUI' define la tanda → Suiza avanza a M100.
  const llave = construirLlave([
    ...TODOS_LOS_GRUPOS,
    res('R32-85', 1, 0), // SUI vence a ALG → SUI al local de M96 (localDe 85)
    res('R32-87', 1, 0), // COL vence a GHA → COL al visitante de M96 (visitanteDe 87)
    res('R16-96', 0, 0), // SUI 0-0 COL; se define por penales
  ]);
  const m96 = cruceEn(llave, 'r16', 96);
  assert.equal(m96.resultado?.ganador, 'empate');
  assert.equal(m96.resultado?.ganadorPenales, 'SUI');
  // M100 visitante viene del ganador de M96 (AVANCE: visitanteDe 96) → Suiza.
  const m100 = cruceEn(llave, 'cuartos', 100);
  assert.equal(m100.visitante.equipoId, 'SUI');
  assert.equal(m100.visitante.confirmado, true);
});

test('fasePorDefecto: sin R32 jugada, la ronda en curso es la R32', () => {
  assert.equal(fasePorDefecto(construirLlave(TODOS_LOS_GRUPOS)), 'r32');
});

test('fasePorDefecto: R32 completa → enfoca octavos (la ronda en curso)', () => {
  // Los 16 cruces de R32 jugados (gana el local) → r32 sin pendientes.
  const r32Jugada = RONDA_32.map((c) => res(`R32-${c.numero}`, 1, 0));
  const llave = construirLlave([...TODOS_LOS_GRUPOS, ...r32Jugada]);
  assert.equal(fasePorDefecto(llave), 'r16');
});

test('calcularPosiciones IGNORA resultados de R32 (no contamina la tabla de grupos)', () => {
  const soloGrupos = calcularPosiciones(GRUPO_A_COMPLETO);
  // MEX (Grupo A) juega también en R32-79; ese resultado NO debe sumar al grupo.
  const conR32 = calcularPosiciones([
    ...GRUPO_A_COMPLETO,
    res('R32-79', 5, 0),
  ]);
  const a1 = soloGrupos.find((g) => g.grupo === 'A')!.filas;
  const a2 = conR32.find((g) => g.grupo === 'A')!.filas;
  assert.deepEqual(
    a2.map((f) => [f.equipoId, f.pts, f.pj, f.gf]),
    a1.map((f) => [f.equipoId, f.pts, f.pj, f.gf])
  );
});
