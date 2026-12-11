/* Tablero de administración, recordatorios por WhatsApp y reportes */
(function () {
  const LM = (window.LM = window.LM || {});
  const U = LM.ui, esc = U.esc, icon = LM.icon, M = LM.motor;
  const db = () => LM.store.db;
  const st = () => LM.store;
  const DIA = 864e5;

  function siguienteDia() { let t = U.inicioDia() + DIA; while (!M.atiende(M.diaISO(t + 12 * 36e5))) t += DIA; return M.diaISO(t + 12 * 36e5); }
  const texto = (pl, v) => pl.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));

  /* ===== Tablero ===== */
  function render(el) {
    const D = db();
    const hoy = D.citas.filter(c => U.esHoy(c.inicio) && c.estado !== 'cancelada');
    const cobrado = D.ventas.filter(v => U.esHoy(v.t) && !v.anulada).reduce((s, v) => s + v.total, 0);
    const porCobrar = st().porCobrar();
    const esp = st().espera();
    const alta = esp.filter(x => x.prio.nivel === 'alto');
    const fuera = esp.filter(x => x.prio.fueraPlazo);
    const sala = LM.cirugias.bloques(1)[0];
    const uso = sala ? Math.round(st().ocupadoSala(sala) / ((M.SALA.hasta - M.SALA.desde) * 60) * 100) : 0;
    const al = [];
    alta.filter(x => x.prio.listo).slice(0, 3).forEach(x => al.push(['mal', 'Programar a ' + U.nombreCorto(st().paciente(x.c.paciente).nombre) + ' (' + x.proc.nombre.toLowerCase() + ', prioridad ' + x.prio.puntaje + '): está lista y es de prioridad alta.', '#/cirugias?caso=' + x.c.id, 'Ver caso']));
    alta.filter(x => !x.prio.listo).slice(0, 2).forEach(x => al.push(['', U.nombreCorto(st().paciente(x.c.paciente).nombre) + ' (prioridad ' + x.prio.puntaje + '): ' + x.prio.accion.toLowerCase() + '.', '#/cirugias?caso=' + x.c.id, 'Ver caso']));
    const venc = esp.filter(x => x.prio.preop.items.some(i => i.vencido));
    if (venc.length) al.push(['', U.plural(venc.length, 'paciente') + ' con análisis o riesgo quirúrgico vencido. Hay que repetirlos antes de operar.', '#/cirugias', 'Ver lista']);
    const presSin = D.casos.filter(k => k.estado === 'espera' && k.presupuesto && k.presupuesto.enviado && !k.preop.pago && Date.now() - k.presupuesto.enviado > 7 * DIA);
    if (presSin.length && LM.tieneModulo('presupuestos')) al.push(['', U.plural(presSin.length, 'presupuesto') + ' sin respuesta hace más de 7 días. Conviene llamar.', '#/cirugias', 'Ver lista']);
    if (porCobrar.length) al.push(['', U.plural(porCobrar.length, 'consulta') + ' atendida sin cobrar.', '#/cobro', 'Cobrar']);
    if (LM.tieneModulo('recordatorios')) { const sm = siguienteDia(); const n = D.citas.filter(c => M.diaISO(c.inicio) === sm && c.estado === 'reservada').length; if (n) al.push(['', U.plural(n, 'cita') + ' del ' + U.fechaDia(M.minDia(sm, 12)) + ' sin confirmar.', '#/recordatorios', 'Confirmar']); }
    const dias = [];
    for (let i = 13; i >= 0; i--) { const a = U.inicioDia() - i * DIA, b = a + DIA; const vs = D.ventas.filter(v => v.t >= a && v.t < b && !v.anulada); dias.push({ l: U.fecha(a).split(' ')[0], v: vs.reduce((s, v) => s + v.total, 0), fmt: U.soles(vs.reduce((s, v) => s + v.total, 0), 0), marca: !M.atiende(M.diaISO(a + 12 * 36e5)) }); }
    const porCat = Object.keys(M.CATS).map(c => { const xs = esp.filter(x => x.proc.cat === c); return { c, n: xs.length, prom: xs.length ? Math.round(xs.reduce((s, x) => s + x.prio.dias, 0) / xs.length) : 0, fuera: xs.filter(x => x.prio.fueraPlazo).length }; });
    el.innerHTML = '<div class="kpis"><div class="kpi"><span>Consultas de hoy</span><b class="num">' + hoy.filter(c => c.estado === 'atendida').length + ' de ' + hoy.length + '</b><small>' + hoy.filter(c => c.estado === 'en_espera').length + ' en sala de espera</small></div>' +
      '<div class="kpi"><span>Cobrado hoy</span><b class="num">' + U.soles(cobrado, 0) + '</b><small>' + (porCobrar.length ? U.plural(porCobrar.length, 'consulta') + ' por cobrar' : 'nada pendiente') + '</small></div>' +
      '<div class="kpi' + (fuera.length ? ' kpi-mal' : '') + '"><span>Lista de espera</span><b class="num">' + esp.length + '</b><small>' + alta.length + ' de prioridad alta · ' + fuera.length + ' fuera de plazo</small></div>' +
      '<div class="kpi"><span>Próxima sala</span><b class="num">' + uso + '%</b><small>' + (sala ? esc(U.fechaDia(M.minDia(sala, 12))) + ' · ocupada' : 'sin bloques') + '</small></div></div>' +
      '<div class="tab-grid"><section class="caja caja-p"><div class="sec-h"><h2>Ingresos de los últimos 14 días</h2><p>Consultas y honorarios de cirugía</p></div>' + U.barras(dias, { alto: 150 }) + '<p class="muted">Las barras claras son días sin consulta.</p></section>' +
      '<div class="tab-lado"><section class="caja caja-p"><div class="sec-h"><h2>Para atender</h2></div>' + (al.length ? '<div class="alertas">' + al.map(a => '<p class="alerta ' + a[0] + '">' + icon('alert') + '<span>' + esc(a[1]) + (a[2] ? ' <a href="' + a[2] + '">' + a[3] + '</a>' : '') + '</span></p>').join('') + '</div>' : '<p class="muted">Todo en orden.</p>') + '</section>' +
      '<section class="caja caja-p"><div class="sec-h"><h2>Espera por tipo de cirugía</h2></div><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Tipo</th><th class="r">Pacientes</th><th class="r">Espera promedio</th><th class="r">Fuera de plazo</th></tr></thead><tbody>' +
      porCat.map(x => '<tr><td>' + esc(M.CATS[x.c].txt) + '</td><td class="r num">' + x.n + '</td><td class="r num">' + U.plural(x.prom, 'día') + '</td><td class="r num">' + x.fuera + '</td></tr>').join('') + '</tbody></table></div></section></div></div>';
  }

  /* ===== Recordatorios ===== */
  function renderRec(el, params) {
    const D = db(), P = D.ajustes.plantillas;
    let tab = params.get('t') || 'manana';
    const sm = siguienteDia();
    const diaTxt = U.fechaDia(M.minDia(sm, 12));
    el.innerHTML = '<div class="tabs2" role="tablist"><button data-tab="manana">Citas del ' + esc(diaTxt) + '</button><button data-tab="postop">Controles postoperatorios</button></div><p class="muted ayuda">Los mensajes se envían por WhatsApp (simulado en este demo).</p><div data-l></div>';
    const box = el.querySelector('[data-l]');
    function postop() {
      return D.cirugias.filter(s => s.estado === 'realizada').map(s => ({ s, k: st().caso(s.caso), dias: Math.floor((Date.now() - s.inicio) / DIA) }))
        .filter(x => x.dias >= 6 && x.dias <= 40 && !x.k.control7 && !D.citas.some(c => c.paciente === x.k.paciente && c.tipo === 'T3' && c.inicio > x.s.inicio && M.activa(c)))
        .sort((a, b) => b.dias - a.dias);
    }
    function pintar() {
      el.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
      if (tab === 'manana') {
        const citas = D.citas.filter(c => M.diaISO(c.inicio) === sm && ['reservada', 'confirmada'].includes(c.estado)).sort((a, b) => a.inicio - b.inicio);
        const pend = citas.filter(c => !c.recordado);
        box.innerHTML = (pend.length ? '<div class="fila"><button class="btn btn-primary" data-todos>' + icon('whatsapp') + 'Enviar ' + U.plural(pend.length, 'recordatorio') + '</button></div>' : '') +
          (citas.length ? '<div class="rcd-lista">' + citas.map(c => { const p = st().paciente(c.paciente), tp = st().tipo(c.tipo); return '<article class="rcd"><div><b>' + U.hora(c.inicio) + ' · ' + esc(p.nombre) + '</b><small>' + esc(tp.nombre) + ' · ' + esc(p.cel) + '</small></div>' + LM.agenda.estado(c) + '<p class="wa-burbuja">' + esc(texto(P.recordatorio, { nombre: p.nombre.split(' ')[0], tipo: tp.nombre.toLowerCase(), dia: diaTxt, hora: U.hora(c.inicio) })) + '</p><div class="fila">' + (c.recordado ? '<span class="tag tag-ok">' + icon('check') + 'Enviado</span>' : '<button class="btn btn-sm btn-line" data-env="' + c.id + '">' + icon('whatsapp') + 'Enviar</button>') + (c.estado === 'reservada' && c.recordado ? '<button class="btn btn-sm btn-line" data-conf="' + c.id + '">Respondió SÍ</button>' : '') + '</div></article>'; }).join('') + '</div>' : U.vacio('calendar', 'No hay citas el ' + diaTxt, ''));
        box.querySelectorAll('[data-env]').forEach(b => b.onclick = () => { st().cita(b.dataset.env).recordado = Date.now(); st().log('Envió recordatorio', st().paciente(st().cita(b.dataset.env).paciente).nombre); st().save(); pintar(); });
        box.querySelectorAll('[data-conf]').forEach(b => b.onclick = () => { LM.agenda.cambiarEstado(st().cita(b.dataset.conf), 'confirmada', 'respondió el recordatorio'); pintar(); });
        const t = box.querySelector('[data-todos]'); if (t) t.onclick = () => { pend.forEach(c => { c.recordado = Date.now(); }); st().log('Envió recordatorios', U.plural(pend.length, 'cita') + ' del ' + diaTxt); st().save(); U.toast(U.plural(pend.length, 'recordatorio enviado', 'recordatorios enviados') + ' (simulado)'); pintar(); };
      } else {
        const xs = postop();
        box.innerHTML = xs.length ? '<div class="rcd-lista">' + xs.map(x => {
          const p = st().paciente(x.k.paciente), pr = st().proc(x.k.proc);
          const lib = M.proximosLibres({ dur: 15, citas: D.citas }, 1)[0];
          const sug = lib ? U.fechaDia(lib.horas[0]) + ' a las ' + U.hora(lib.horas[0]) : 'próximo día libre';
          return '<article class="rcd"><div><b>' + esc(p.nombre) + '</b><small>' + esc(pr.nombre) + ' hace ' + U.plural(x.dias, 'día') + '</small></div><span class="tag tag-warn">' + icon('clock') + 'Control de los 7 días pendiente</span><p class="wa-burbuja">' + esc(texto(P.postop, { nombre: p.nombre.split(' ')[0], dias: x.dias, sugerencia: sug })) + '</p>' +
            '<div class="fila"><button class="btn btn-sm btn-primary" data-ag="' + x.k.id + '"' + (lib ? ' data-h="' + lib.horas[0] + '"' : '') + '>' + icon('calendar') + 'Agendar ' + esc(sug) + '</button></div></article>';
        }).join('') + '</div>' : U.vacio('check', 'Todos los operados tienen su control', 'Cuando una cirugía cumpla 7 días sin control, aparecerá aquí.');
        box.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => {
          const k = st().caso(b.dataset.ag);
          if (!b.dataset.h) { LM.agenda.nueva({ paciente: k.paciente, tipo: 'T3' }); return; }
          const c = LM.agenda.crear({ paciente: k.paciente, tipo: 'T3', inicio: Number(b.dataset.h), estado: 'reservada', origen: 'whatsapp' });
          c.recordado = Date.now(); st().save();
          U.toast('Control agendado el ' + U.fechaDia(c.inicio) + ' a las ' + U.hora(c.inicio) + ' y mensaje enviado (simulado)');
          LM.refrescarNav(); pintar();
        });
      }
    }
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; pintar(); });
    pintar();
  }

  /* ===== Reportes ===== */
  function renderRep(el, params) {
    const D = db();
    let per = Number(params.get('p')) || 30;
    el.innerHTML = '<div class="barra-f"><div class="tabs2" role="tablist" aria-label="Periodo">' + [[1, 'Hoy'], [7, '7 días'], [30, '30 días']].map(p => '<button data-p="' + p[0] + '">' + p[1] + '</button>').join('') + '</div><button class="btn btn-line" data-csv>' + icon('download') + 'Exportar a Excel</button></div><div data-r></div>';
    const box = el.querySelector('[data-r]');
    function datos() {
      const desde = U.inicioDia() - (per - 1) * DIA;
      const vs = D.ventas.filter(v => v.t >= desde && !v.anulada);
      const cs = D.citas.filter(c => c.inicio >= desde && c.inicio < Date.now());
      return { desde, vs, cs };
    }
    function pintar() {
      el.querySelectorAll('[data-p]').forEach(b => { b.classList.toggle('on', Number(b.dataset.p) === per); b.setAttribute('aria-selected', Number(b.dataset.p) === per); });
      const { desde, vs, cs } = datos();
      const cons = vs.filter(v => v.tipo !== 'cirugia').reduce((s, v) => s + v.total, 0);
      const cir = vs.filter(v => v.tipo === 'cirugia').reduce((s, v) => s + v.total, 0);
      const aten = cs.filter(c => c.estado === 'atendida').length;
      const nv = cs.filter(c => c.estado === 'no_vino').length;
      const opers = D.cirugias.filter(s => s.estado === 'realizada' && s.inicio >= desde);
      const nuevas = cs.filter(c => c.tipo === 'T1' && c.estado === 'atendida').length;
      const indic = D.casos.filter(k => k.indicada >= desde).length;
      const tipos = D.tipos.map(t => { const xs = cs.filter(c => c.tipo === t.id && c.estado === 'atendida'); return { t, n: xs.length, s: xs.reduce((a, c) => a + (c.venta ? st().venta(c.venta).total : 0), 0) }; });
      const esperaOp = Object.keys(M.CATS).map(c => { const xs = opers.filter(s => st().proc(st().caso(s.caso).proc).cat === c); return { c, n: xs.length, prom: xs.length ? Math.round(xs.reduce((a, s) => a + (s.inicio - st().caso(s.caso).indicada) / DIA, 0) / xs.length) : null }; });
      const dias = [];
      for (let i = per - 1; i >= 0; i--) { const a = U.inicioDia() - i * DIA, b = a + DIA; const x = vs.filter(v => v.t >= a && v.t < b).reduce((s, v) => s + v.total, 0); dias.push({ l: per > 7 ? U.fecha(a).split(' ')[0] : U.fechaDia(a).split(' ').slice(0, 2).join(' '), v: x, fmt: U.soles(x, 0) }); }
      box.innerHTML = '<div class="kpis"><div class="kpi"><span>Ingresos</span><b class="num">' + U.soles(cons + cir, 0) + '</b><small>Consultas ' + U.soles(cons, 0) + ' · Cirugías ' + U.soles(cir, 0) + '</small></div>' +
        '<div class="kpi"><span>Consultas atendidas</span><b class="num">' + aten + '</b><small>' + nuevas + ' nuevas</small></div>' +
        '<div class="kpi"><span>Inasistencias</span><b class="num">' + (aten + nv ? Math.round(nv / (aten + nv) * 100) : 0) + '%</b><small>' + U.plural(nv, 'paciente') + ' no vino</small></div>' +
        '<div class="kpi"><span>Cirugías realizadas</span><b class="num">' + opers.length + '</b><small>' + U.plural(indic, 'cirugía indicada', 'cirugías indicadas') + ' en el periodo</small></div></div>' +
        (per > 1 ? '<section class="sec"><div class="sec-h"><h2>Ingresos por día</h2></div>' + U.barras(dias, { alto: 140 }) + '</section>' : '') +
        '<div class="grid2"><section class="sec"><div class="sec-h"><h2>Por tipo de consulta</h2></div><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Tipo</th><th class="r">Atendidas</th><th class="r">Cobrado</th></tr></thead><tbody>' + tipos.map(x => '<tr><td>' + esc(x.t.nombre) + '</td><td class="r num">' + x.n + '</td><td class="r num">' + U.soles(x.s, 0) + '</td></tr>').join('') + '</tbody></table></div></section>' +
        '<section class="sec"><div class="sec-h"><h2>Cuánto esperaron los operados</h2><p>Desde la indicación hasta la cirugía</p></div><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Tipo</th><th class="r">Operados</th><th class="r">Espera promedio</th></tr></thead><tbody>' + esperaOp.map(x => '<tr><td>' + esc(M.CATS[x.c].txt) + '</td><td class="r num">' + x.n + '</td><td class="r num">' + (x.prom == null ? '—' : U.plural(x.prom, 'día')) + '</td></tr>').join('') + '</tbody></table></div></section></div>';
    }
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { per = Number(b.dataset.p); pintar(); });
    el.querySelector('[data-csv]').onclick = () => {
      const { vs } = datos();
      U.csv('lifemed-ingresos-' + per + 'd', [['Fecha', 'Hora', 'Recibo', 'Paciente', 'DNI', 'Concepto', 'Tipo', 'Medio', 'Total']].concat(vs.map(v => { const p = v.paciente ? st().paciente(v.paciente) : null; return [M.diaISO(v.t), U.hora(v.t), v.serie + '-' + v.num, p ? p.nombre : '', p ? p.dni : '', v.lineas.map(l => l.concepto).join(' + '), v.tipo === 'cirugia' ? 'Cirugía' : 'Consulta', v.medio, String(v.total.toFixed(2)).replace('.', ',')]; })));
      U.toast('Archivo descargado');
    };
    pintar();
  }

  LM.vistas.tablero = { titulo: 'Tablero', icono: 'home', modulo: 'tablero', render };
  LM.vistas.recordatorios = { titulo: 'Recordatorios', icono: 'whatsapp', modulo: 'recordatorios', badge: () => { const sm = siguienteDia(); return db().citas.filter(c => M.diaISO(c.inicio) === sm && c.estado === 'reservada' && !c.recordado).length; }, render: renderRec };
  LM.vistas.reportes = { titulo: 'Reportes', icono: 'chart', modulo: 'reportes', render: renderRep };
})();
