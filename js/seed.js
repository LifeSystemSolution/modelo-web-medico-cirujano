/* Datos de ejemplo del consultorio (ficticios). Semilla fija: mismos datos en cada carga,
   fechas calculadas desde hoy. Hoy empieza en 0: nada cobrado ni atendido. */
(function () {
  const LM = (window.LM = window.LM || {});

  const TIPOS = [
    // id, nombre, duración, precio
    ['T1', 'Consulta nueva', 30, 200],
    ['T2', 'Consulta de control', 20, 120],
    ['T3', 'Control postoperatorio', 15, 0],
    ['T4', 'Lectura de resultados', 15, 80],
    ['T5', 'Curación o retiro de puntos', 15, 80],
    ['T6', 'Procedimiento menor en consultorio', 45, 450]
  ];
  const PROCS = [
    // id, nombre, categoría, duración, honorarios, clínica (estimado), plazo recomendado (días)
    ['Q01', 'Colecistectomía laparoscópica', 'prioritario', 90, 3500, 6800, 60],
    ['Q02', 'Hernioplastia inguinal', 'electivo', 75, 2800, 5200, 180],
    ['Q03', 'Hernioplastia umbilical', 'electivo', 60, 2400, 4600, 180],
    ['Q04', 'Eventroplastia', 'electivo', 120, 4200, 7800, 120],
    ['Q05', 'Hemorroidectomía', 'electivo', 45, 2200, 3900, 180],
    ['Q06', 'Gastrectomía por cáncer gástrico', 'oncologico', 240, 9500, 21000, 30],
    ['Q07', 'Colectomía por cáncer de colon', 'oncologico', 210, 8500, 18500, 30],
    ['Q08', 'Resección de tumor de partes blandas', 'oncologico', 90, 3800, 6200, 30],
    ['Q09', 'Tiroidectomía por nódulo sospechoso', 'oncologico', 150, 5500, 9800, 45],
    ['Q10', 'Biopsia excisional de ganglio', 'oncologico', 45, 1500, 2900, 21],
    ['Q11', 'Exéresis de lipoma', 'electivo', 45, 1400, 2600, 180]
  ];
  const DX = { Q01: 'Colelitiasis sintomática', Q02: 'Hernia inguinal', Q03: 'Hernia umbilical', Q04: 'Eventración de pared abdominal', Q05: 'Enfermedad hemorroidal grado III', Q06: 'Adenocarcinoma gástrico', Q07: 'Adenocarcinoma de colon', Q08: 'Tumor de partes blandas en muslo', Q09: 'Nódulo tiroideo Bethesda IV', Q10: 'Adenopatía cervical en estudio', Q11: 'Lipoma en espalda' };
  const COMPLIC = { Q01: 'Tuvo una pancreatitis biliar', Q02: 'Episodios de atascamiento', Q03: 'Episodios de atascamiento', Q04: 'Dolor que limita su trabajo', Q05: 'Sangrado con anemia' };

  const NOM_F = ['María', 'Rosa', 'Carmen', 'Ana', 'Julia', 'Elena', 'Patricia', 'Luz', 'Gladys', 'Teresa', 'Silvia', 'Mónica', 'Verónica', 'Gloria', 'Norma', 'Isabel', 'Martha', 'Liliana', 'Pilar', 'Diana', 'Yolanda', 'Susana'];
  const NOM_M = ['José', 'Luis', 'Carlos', 'Juan', 'Jorge', 'Miguel', 'César', 'Víctor', 'Manuel', 'Ricardo', 'Alberto', 'Raúl', 'Óscar', 'Fernando', 'Javier', 'Hugo', 'Walter', 'Eduardo', 'Pedro', 'Roberto', 'Héctor', 'Ángel'];
  const APE = ['Quispe', 'Flores', 'Sánchez', 'Rodríguez', 'García', 'Rojas', 'Mendoza', 'Huamán', 'Chávez', 'Torres', 'Ramírez', 'Castillo', 'Vargas', 'Espinoza', 'Gutiérrez', 'Mamani', 'Paredes', 'Salazar', 'Cáceres', 'Medina', 'Aguilar', 'Herrera', 'Palacios', 'Ríos', 'Zevallos', 'Valdivia', 'Cornejo', 'Tello', 'Benites', 'Arce'];
  const ANTEC = ['Hipertensión arterial controlada', 'Diabetes tipo 2', 'Sin antecedentes de importancia', 'Sin antecedentes de importancia', 'Sin antecedentes de importancia', 'Hipotiroidismo', 'Asma leve', 'Cesárea hace años', 'Apendicectomía en la juventud', 'Obesidad grado I'];
  const ALERG = ['', '', '', '', '', '', 'Penicilina', '', 'AINES (ibuprofeno)', '', '', 'Látex'];

  function rnd(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  LM.seed = function () {
    const M = LM.motor;
    const R = rnd(20261128);
    const pick = a => a[Math.floor(R() * a.length)];
    const DIA = M.DIA, MIN = M.MIN;
    const HOY = M.diaISO(Date.now());
    const CORTE = new Date(HOY + 'T00:00').getTime();
    const ahora = Date.now();

    const tipos = TIPOS.map(t => ({ id: t[0], nombre: t[1], dur: t[2], precio: t[3] }));
    const procs = PROCS.map(p => ({ id: p[0], nombre: p[1], cat: p[2], dur: p[3], hon: p[4], clinica: p[5], plazo: p[6] }));
    const tipo = id => tipos.find(t => t.id === id);
    const proc = id => procs.find(p => p.id === id);

    const personas = [
      { id: 'U1', nombre: 'Lucía Campos Rojas', cargo: 'Recepción' },
      { id: 'U2', nombre: 'Dr. Andrés Vidal Soler', cargo: 'Cirujano general y oncológico' },
      { id: 'U3', nombre: 'Patricia Núñez Vega', cargo: 'Administración' }
    ];

    /* Pacientes */
    const pacientes = [];
    const usados = new Set();
    for (let i = 0; i < 240; i++) {
      const mujer = R() < 0.55;
      let n;
      do { n = pick(mujer ? NOM_F : NOM_M) + ' ' + pick(APE) + ' ' + pick(APE); } while (usados.has(n));
      usados.add(n);
      pacientes.push({ id: 'P' + String(i + 1).padStart(3, '0'), nombre: n, sexo: mujer ? 'F' : 'M', edad: 22 + Math.floor(R() * 56), dni: String(40000000 + Math.floor(R() * 39999999)), cel: '9' + String(10000000 + Math.floor(R() * 89999999)), seguro: R() < 0.35 ? 'Seguro privado' : 'Particular', antecedentes: pick(ANTEC), alergias: pick(ALERG), notas: [], desde: CORTE - Math.floor(30 + R() * 700) * DIA });
    }

    /* Citas de consulta: 30 días atrás, hoy y 10 días adelante */
    const citas = [], ventas = [];
    let nCita = 0, nVenta = 0, nRecibo = 4120;
    const mezcla = ['T1', 'T1', 'T1', 'T2', 'T2', 'T2', 'T4', 'T4', 'T5', 'T6'];
    const medios = ['Efectivo', 'Efectivo', 'Yape', 'Yape', 'Plin', 'Tarjeta', 'Transferencia'];
    function venta(t, pac, conceptos, cita, medio, extra) {
      const total = conceptos.reduce((s, c) => s + c[1], 0);
      const v = Object.assign({ id: 'V' + (++nVenta), t, paciente: pac, cita: cita || null, lineas: conceptos.map(c => ({ concepto: c[0], monto: c[1] })), total, medio: medio || pick(medios), serie: 'E001', num: ++nRecibo, tipo: 'consulta' }, extra || {});
      ventas.push(v);
      return v;
    }
    function llenarDia(iso, ocupacion, estadoFn) {
      const yaDia = new Set();
      M.franjas(iso).forEach(([a, b]) => {
        let m = a;
        while (m < b) {
          if (R() > ocupacion) { m += 15 + Math.floor(R() * 2) * 15; continue; }
          const tp = tipo(pick(mezcla));
          if (m + tp.dur > b) break;
          const ini = M.minDia(iso, Math.floor(m / 60), m % 60);
          let p = pick(pacientes);
          while (yaDia.has(p.id)) p = pick(pacientes);
          yaDia.add(p.id);
          const c = { id: 'C' + (++nCita), paciente: p.id, tipo: tp.id, inicio: ini, dur: tp.dur, estado: estadoFn(ini), origen: R() < 0.2 ? 'web' : R() < 0.6 ? 'whatsapp' : 'telefono', creado: ini - Math.floor(1 + R() * 9) * DIA };
          citas.push(c);
          m += tp.dur + (R() < 0.3 ? 15 : 0);
        }
      });
    }
    for (let d = 30; d >= 1; d--) {
      const iso = M.diaISO(CORTE - d * DIA + 12 * 36e5);
      llenarDia(iso, 0.78, () => { const r = R(); return r < 0.07 ? 'no_vino' : r < 0.1 ? 'cancelada' : 'atendida'; });
    }
    llenarDia(HOY, 0.72, () => 'confirmada');
    for (let d = 1; d <= 10; d++) {
      const iso = M.diaISO(CORTE + d * DIA + 12 * 36e5);
      llenarDia(iso, Math.max(0.12, 0.62 - d * 0.05), () => 'reservada');
    }
    // Citas pasadas atendidas: nota breve y cobro
    citas.filter(c => c.estado === 'atendida').forEach(c => {
      const tp = tipo(c.tipo), p = pacientes.find(x => x.id === c.paciente);
      c.atendida = c.inicio + tp.dur * MIN;
      if (tp.precio > 0) { const v = venta(c.inicio + (tp.dur + 5) * MIN, p.id, [[tp.nombre, tp.precio]], c.id); c.venta = v.id; }
    });
    // Mañana (siguiente día de consulta): algunas ya confirmadas por WhatsApp
    let tm = CORTE + DIA; while (!M.atiende(M.diaISO(tm + 12 * 36e5))) tm += DIA;
    const isoM = M.diaISO(tm + 12 * 36e5);
    citas.filter(c => M.diaISO(c.inicio) === isoM).forEach((c, i) => { if (i % 3 === 0) { c.estado = 'confirmada'; c.recordado = CORTE - 2 * 36e5; } });

    /* Casos quirúrgicos (indicaciones de cirugía) */
    const casos = [], cirugias = [];
    let nCaso = 0, nCir = 0;
    const libresP = pacientes.slice(40);
    let iP = 0;
    function caso(o) {
      const p = o.paciente ? pacientes.find(x => x.id === o.paciente) : libresP[iP++];
      const pr = proc(o.proc);
      const c = { id: 'K' + String(++nCaso).padStart(3, '0'), paciente: p.id, proc: pr.id, dx: DX[pr.id], indicada: CORTE - o.dias * DIA + 17 * 36e5, eva: o.eva, complicacion: o.comp ? COMPLIC[pr.id] : '', estado: o.estado || 'espera', preop: {}, presupuesto: null, nota: o.nota || '' };
      (o.hechos || []).forEach(k => { c.preop[k] = c.indicada + Math.floor(2 + R() * 6) * DIA; });
      if (o.lab != null) c.preop.lab = CORTE - o.lab * DIA + 10 * 36e5;
      if (c.preop.pago || o.presupuesto) {
        const aj = { ayudante: 25, anestesia: 30 };
        const env = c.indicada + 1 * DIA;
        c.presupuesto = { enviado: env, total: M.presupuesto(pr, aj).total, aceptado: c.preop.pago || null };
        if (c.preop.pago) {
          const v = venta(c.preop.pago, p.id, [['Honorarios: ' + pr.nombre, pr.hon]], null, pick(['Transferencia', 'Transferencia', 'Tarjeta']), { tipo: 'cirugia', caso: c.id });
          c.venta = v.id;
        }
      }
      p.notas.push({ t: c.indicada, por: 'U2', texto: DX[pr.id] + '. Se indica ' + pr.nombre.toLowerCase() + '.' + (c.complicacion ? ' ' + c.complicacion + '.' : '') });
      casos.push(c);
      return c;
    }
    const TODO = ['lab', 'riesgo', 'imagen', 'consent', 'pago'];
    // Casos de vitrina: muestran cada situación de la lista
    caso({ proc: 'Q07', dias: 34, eva: 4, hechos: TODO, lab: 9, nota: 'Colonoscopía con biopsia positiva. Tomografía sin metástasis.' });
    caso({ proc: 'Q06', dias: 12, eva: 6, hechos: ['lab', 'imagen', 'consent'], lab: 5, presupuesto: true });
    caso({ proc: 'Q01', dias: 71, eva: 6, comp: true, hechos: TODO, lab: 12 });
    caso({ proc: 'Q09', dias: 26, eva: 1, hechos: ['riesgo', 'imagen', 'consent', 'pago'], lab: 41 });
    caso({ proc: 'Q10', dias: 9, eva: 2, hechos: ['lab', 'imagen'], lab: 3 });
    caso({ proc: 'Q02', dias: 48, eva: 3, hechos: TODO, lab: 14 });
    caso({ proc: 'Q05', dias: 130, eva: 7, comp: true, hechos: ['lab', 'riesgo', 'consent'], lab: 20, presupuesto: true });
    caso({ proc: 'Q03', dias: 205, eva: 2, hechos: ['imagen'] });
    caso({ proc: 'Q08', dias: 18, eva: 3, hechos: TODO, lab: 6 });
    caso({ proc: 'Q04', dias: 95, eva: 5, comp: true, hechos: ['lab', 'imagen'], lab: 60 });
    caso({ proc: 'Q11', dias: 40, eva: 1, hechos: TODO, lab: 16 });
    // Resto de la lista de espera
    [['Q02', 150, 2, ['lab', 'riesgo', 'imagen']], ['Q01', 22, 4, ['imagen']], ['Q03', 60, 1, []], ['Q05', 75, 4, ['imagen', 'consent']], ['Q02', 33, 5, ['lab', 'riesgo', 'imagen', 'consent']], ['Q11', 110, 0, ['imagen', 'consent', 'pago']], ['Q01', 44, 3, TODO], ['Q04', 180, 3, ['imagen']], ['Q03', 15, 2, ['imagen', 'lab']]]
      .forEach(x => caso({ proc: x[0], dias: x[1], eva: x[2], hechos: x[3], lab: x[3].includes('lab') ? Math.min(x[1], 8 + Math.floor(R() * 40)) : null, presupuesto: R() < 0.5 }));

    // Próximos bloques de sala y cirugías ya programadas
    const bloques = [];
    for (let t = CORTE + DIA; bloques.length < 6; t += DIA) { const iso = M.diaISO(t + 12 * 36e5); if (M.hayQuirofano(iso)) bloques.push(iso); }
    function programar(c, iso, minDesde, estado) {
      const pr = proc(c.proc);
      minDesde = 7 * 60 + cirugias.filter(x => M.diaISO(x.inicio) === iso).reduce((t, x) => t + x.dur + 30, 0);
      const ini = M.minDia(iso, Math.floor(minDesde / 60), minDesde % 60);
      const s = { id: 'S' + (++nCir), caso: c.id, inicio: ini, dur: pr.dur, estado: estado || 'programada', lugar: M.SALA.lugar };
      cirugias.push(s);
      c.estado = estado === 'realizada' ? 'operado' : 'programada';
      c.cirugia = s.id;
      return s;
    }
    [['Q02', 30, 1, 0, 420], ['Q09', 20, 1, 0, 540], ['Q01', 50, 2, 1, 420], ['Q05', 90, 3, 2, 420]].forEach(x => {
      const c = caso({ proc: x[0], dias: x[1], eva: x[2], hechos: TODO, lab: 7 });
      programar(c, bloques[x[3]], x[4]);
    });
    // Cirugías realizadas en los últimos 30 días (con controles postoperatorios)
    const pasados = [];
    for (let t = CORTE - DIA; pasados.length < 8; t -= DIA) { const iso = M.diaISO(t + 12 * 36e5); if (M.hayQuirofano(iso)) pasados.push(iso); }
    [['Q01', 2, 0], ['Q02', 2, 1], ['Q07', 3, 2], ['Q03', 1, 2], ['Q05', 3, 3], ['Q08', 2, 4], ['Q01', 1, 5], ['Q11', 1, 6], ['Q02', 2, 7], ['Q10', 2, 7]].forEach((x, i) => {
      const c = caso({ proc: x[0], dias: 25 + i * 4, eva: x[1], hechos: TODO, lab: 30 });
      const s = programar(c, pasados[x[2]], 0, 'realizada');
      s.realizada = s.inicio + s.dur * MIN;
      c.preop.lab = s.inicio - 6 * DIA;
      c.indicada = Math.min(c.indicada, s.inicio - 20 * DIA);
      if (c.venta) { const v = ventas.find(y => y.id === c.venta); v.t = Math.min(v.t, s.inicio - 3 * DIA); c.preop.pago = v.t; }
      // Control a los 7 días ya hecho en algunos
      const p = pacientes.find(y => y.id === c.paciente);
      p.notas.push({ t: s.realizada, por: 'U2', texto: pickNota(proc(c.proc)) });
      if (ahora - s.inicio > 9 * DIA && i % 3 !== 0) c.control7 = s.inicio + 7 * DIA;
    });
    function pickNota(pr) { return pr.nombre + ' sin complicaciones. Alta al día siguiente.'; }

    // Cajas cerradas de días anteriores
    const cajas = [];
    for (let d = 7; d >= 1; d--) {
      const iso = M.diaISO(CORTE - d * DIA + 12 * 36e5);
      if (!M.atiende(iso)) continue;
      const a = M.minDia(iso, 0), b = a + DIA;
      const ef = ventas.filter(v => v.t >= a && v.t < b && v.medio === 'Efectivo').reduce((s, v) => s + v.total, 0);
      const esperado = 100 + ef;
      cajas.push({ fecha: iso, esperado, contado: esperado + (d === 4 ? -10 : 0), por: 'U1' });
    }

    return {
      empresa: { nombre: 'Consultorio Dr. Andrés Vidal', razon: 'Andrés Vidal Soler', ruc: '10456789012', cmp: 'CMP 00000 · RNE 00000', direccion: 'Av. Las Camelias 780, of. 402, San Isidro', horario: 'Lun. a vie. 3:00 a 8:00 p. m. · sáb. 9:00 a. m. a 1:00 p. m.', clinica: 'Clínica LifeSalud' },
      personas, tipos, procs, pacientes, citas, ventas, casos, cirugias, cajas, cajaHoy: null,
      ajustes: {
        pesos: Object.assign({}, M.PESOS_BASE),
        ayudante: 25, anestesia: 30, recambio: 30,
        vigencia: { lab: 30, riesgo: 90 },
        plantillas: {
          recordatorio: 'Hola {nombre}, le recordamos su {tipo} con el Dr. Andrés Vidal el {dia} a las {hora} en el consultorio de San Isidro. ¿Nos confirma su asistencia?',
          postop: 'Hola {nombre}, ya pasaron {dias} días de su cirugía. Le toca su control con el Dr. Vidal. ¿Le reservamos el {sugerencia}?',
          programada: 'Hola {nombre}, su cirugía ({proc}) quedó programada para el {dia} a las {hora} en {lugar}. Llegue 2 horas antes y en ayunas desde la medianoche.'
        }
      },
      historial: [{ t: CORTE - DIA + 19 * 36e5, usuario: 'Patricia Núñez Vega', accion: 'Cerró caja', detalle: 'Cuadra' }],
      contadores: { cita: nCita, venta: nVenta, recibo: nRecibo, caso: nCaso, cirugia: nCir, paciente: pacientes.length }
    };
  };
})();
