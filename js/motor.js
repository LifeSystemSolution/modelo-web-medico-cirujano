/* Motor del rubro: horario del consultorio, horarios libres, prioridad quirúrgica (0–100),
   preoperatorio, sugerencia de programación de sala y presupuesto de cirugía.
   Lo usan el sistema (app.html), la web del consultorio (web.html) y la página de planes (index.html). */
(function () {
  const LM = (window.LM = window.LM || {});
  const MIN = 6e4, DIA = 864e5;
  const pad = n => String(n).padStart(2, '0');
  const diaISO = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const minDia = (iso, h, m) => new Date(iso + 'T' + pad(h) + ':' + pad(m || 0) + ':00').getTime();
  const FERIADOS = ['2026-12-08', '2026-12-09', '2026-12-25', '2027-01-01'];

  /* Horario: consultas lun–vie 3:00 a 8:00 p. m. y sáb 9:00 a 1:00 p. m.
     Sala de operaciones (Clínica LifeSalud): martes y jueves de 7:00 a 1:00 p. m. */
  const GRID = { desde: 7, hasta: 20 };
  const SALA = { dias: [2, 4], desde: 7, hasta: 13, lugar: 'Clínica LifeSalud · Sala 2' };
  const PASO = 15;
  const feriado = iso => FERIADOS.includes(iso);
  function franjas(iso) {
    if (feriado(iso)) return [];
    const d = new Date(iso + 'T12:00').getDay();
    if (d >= 1 && d <= 5) return [[15 * 60, 20 * 60]];
    if (d === 6) return [[9 * 60, 13 * 60]];
    return [];
  }
  const atiende = iso => franjas(iso).length > 0;
  const hayQuirofano = iso => !feriado(iso) && SALA.dias.includes(new Date(iso + 'T12:00').getDay());
  const abierto = iso => atiende(iso) || hayQuirofano(iso);

  const activa = c => !['cancelada', 'no_vino'].includes(c.estado);
  function choca(citas, ini, dur, excluir) {
    const fin = ini + dur * MIN;
    return citas.find(c => c.id !== excluir && activa(c) && c.inicio < fin && c.inicio + c.dur * MIN > ini) || null;
  }

  /* Horarios libres para una cita de `dur` minutos un día, en pasos de 15 minutos */
  function libres(d) {
    const out = [];
    const ahora = d.ahora || Date.now();
    franjas(d.iso).forEach(([a, b]) => {
      for (let m = a; m + d.dur <= b; m += PASO) {
        const ini = minDia(d.iso, Math.floor(m / 60), m % 60);
        if (ini < ahora + 15 * MIN) continue;
        if (!choca(d.citas, ini, d.dur, d.excluir)) out.push(ini);
      }
    });
    return out;
  }
  /* Próximos días de consulta con al menos un horario libre */
  function proximosLibres(d, n) {
    const out = [];
    let t = new Date(diaISO(d.ahora || Date.now()) + 'T12:00').getTime();
    for (let i = 0; i < 40 && out.length < n; i++, t += DIA) {
      const iso = diaISO(t);
      if (!atiende(iso)) continue;
      const hs = libres(Object.assign({}, d, { iso }));
      if (hs.length) out.push({ iso, horas: hs });
    }
    return out;
  }

  /* ===== Preoperatorio ===== */
  const PREOP = [
    { clave: 'lab', nombre: 'Análisis preoperatorios', vigencia: 30 },
    { clave: 'riesgo', nombre: 'Riesgo quirúrgico', vigencia: 90 },
    { clave: 'imagen', nombre: 'Imágenes (ecografía o tomografía)' },
    { clave: 'consent', nombre: 'Consentimiento informado firmado' },
    { clave: 'pago', nombre: 'Presupuesto aceptado y pagado' }
  ];
  function preop(caso, ahora, vig) {
    ahora = ahora || Date.now();
    const items = PREOP.map(p => {
      const f = (caso.preop || {})[p.clave] || null;
      const v = vig && vig[p.clave] != null ? vig[p.clave] : p.vigencia;
      const dias = f ? Math.floor((ahora - f) / DIA) : null;
      const vencido = !!(f && v && dias > v);
      return { clave: p.clave, nombre: p.nombre, fecha: f, dias, vigencia: v || null, vencido, ok: !!f && !vencido };
    });
    const hechos = items.filter(i => i.ok).length;
    return { items, hechos, total: items.length, listo: hechos === items.length, faltan: items.filter(i => !i.ok) };
  }

  /* ===== Prioridad quirúrgica (0 a 100) =====
     Ordena la lista de espera. Apoya la decisión del cirujano; no la reemplaza. */
  const CATS = {
    oncologico: { txt: 'Oncológica', base: 1, motivo: 'Cáncer: operar a tiempo cambia el pronóstico' },
    prioritario: { txt: 'Prioritaria', base: 0.6, motivo: 'Puede complicarse si se demora' },
    electivo: { txt: 'Electiva', base: 0.25, motivo: 'Electiva, sin complicaciones' }
  };
  const PESOS_BASE = { urgencia: 40, espera: 30, sintomas: 20, preop: 10 };
  const FACTORES = { urgencia: 'Urgencia de la patología', espera: 'Espera frente al plazo', sintomas: 'Síntomas', preop: 'Preoperatorio' };
  const UMBRAL = { medio: 40, alto: 65 };

  function prioridad(caso, proc, pesos, ahora, vig) {
    pesos = pesos || PESOS_BASE;
    ahora = ahora || Date.now();
    const cat = CATS[proc.cat];
    const urg = clamp(cat.base + (caso.complicacion ? 0.35 : 0), 0, 1);
    const dias = Math.max(0, Math.floor((ahora - caso.indicada) / DIA));
    const ratio = clamp(dias / proc.plazo, 0, 1);
    const eva = clamp(caso.eva || 0, 0, 10);
    const po = preop(caso, ahora, vig);
    const f = [
      { clave: 'urgencia', etiqueta: FACTORES.urgencia, peso: pesos.urgencia, v: urg, motivo: caso.complicacion ? cat.txt + ' con complicación: ' + caso.complicacion.toLowerCase() : cat.motivo },
      { clave: 'espera', etiqueta: FACTORES.espera, peso: pesos.espera, v: ratio, motivo: dias > proc.plazo ? 'Pasó el plazo de ' + proc.plazo + ' días por ' + (dias - proc.plazo) + (dias - proc.plazo === 1 ? ' día' : ' días') : 'Espera ' + dias + ' de ' + proc.plazo + ' días recomendados' },
      { clave: 'sintomas', etiqueta: FACTORES.sintomas, peso: pesos.sintomas, v: eva / 10, motivo: 'Dolor o molestias ' + eva + '/10 en el último control' },
      { clave: 'preop', etiqueta: FACTORES.preop, peso: pesos.preop, v: po.hechos / po.total, motivo: po.listo ? 'Preoperatorio completo' : 'Preoperatorio ' + po.hechos + ' de ' + po.total }
    ];
    f.forEach(x => { x.pts = Math.round(x.peso * x.v); });
    const puntaje = Math.min(100, f.reduce((s, x) => s + x.pts, 0));
    const nivel = puntaje >= UMBRAL.alto ? 'alto' : puntaje >= UMBRAL.medio ? 'medio' : 'bajo';
    let accion;
    if (po.listo) accion = nivel === 'alto' ? 'Programar en el próximo quirófano' : 'Lista para programar';
    else accion = 'Completar: ' + po.faltan.map(i => (i.vencido ? i.nombre.toLowerCase() + ' (vencido)' : i.nombre.toLowerCase())).join(', ');
    return { puntaje, nivel, factores: f, dias, plazo: proc.plazo, fueraPlazo: dias > proc.plazo, listo: po.listo, preop: po, accion };
  }

  /* ===== Sugerir programación de un bloque de sala =====
     Toma los casos listos de mayor prioridad que entran en el tiempo libre (cirugía + recambio). */
  function sugerirSala(d) {
    const cap = (SALA.hasta - SALA.desde) * 60;
    let libre = cap - d.ocupado;
    const elegidos = [], fuera = [];
    d.casos.forEach(x => {
      const nec = x.proc.dur + d.recambio;
      if (!x.prio.listo) { if (x.prio.nivel === 'alto') fuera.push({ x, motivo: 'No está lista: ' + x.prio.preop.faltan.map(i => i.nombre.toLowerCase()).join(', ') }); return; }
      if (nec <= libre) { elegidos.push(x); libre -= nec; }
      else fuera.push({ x, motivo: 'No entra: necesita ' + nec + ' min y quedan ' + libre });
    });
    return { elegidos, fuera, libre, cap };
  }

  /* Presupuesto de cirugía: honorarios + ayudante + anestesiólogo + clínica (estimado) */
  function presupuesto(proc, aj) {
    const ay = Math.round(proc.hon * aj.ayudante / 100);
    const an = Math.round(proc.hon * aj.anestesia / 100);
    const lineas = [['Honorarios del cirujano', proc.hon], ['Cirujano ayudante (' + aj.ayudante + '%)', ay], ['Anestesiólogo (' + aj.anestesia + '%)', an], ['Clínica: sala, insumos y hospitalización (estimado)', proc.clinica]];
    return { lineas, total: lineas.reduce((s, l) => s + l[1], 0) };
  }

  LM.motor = { MIN, DIA, diaISO, minDia, clamp, FERIADOS, GRID, SALA, PASO, franjas, atiende, hayQuirofano, abierto, activa, choca, libres, proximosLibres, PREOP, preop, CATS, PESOS_BASE, FACTORES, UMBRAL, prioridad, sugerirSala, presupuesto };
})();
