/* Lista quirúrgica con prioridad (0–100), caso con preoperatorio y presupuesto, y programación de sala */
(function () {
  const LM = (window.LM = window.LM || {});
  const U = LM.ui, esc = U.esc, icon = LM.icon, M = LM.motor;
  const db = () => LM.store.db;
  const st = () => LM.store;
  const MIN = 6e4, DIA = 864e5;
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const ESTADO_K = { espera: 'En espera', programada: 'Programada', operado: 'Operado', desistio: 'Desistió' };

  function puntos(po) {
    return '<span class="po-dots" title="Preoperatorio ' + po.hechos + ' de ' + po.total + '">' + po.items.map(i => '<i class="' + (i.ok ? 'ok' : i.vencido ? 'venc' : '') + '"></i>').join('') + '<small>' + po.hechos + '/' + po.total + '</small></span>';
  }

  /* ===== Lista quirúrgica ===== */
  function render(el, params) {
    let tab = params.get('t') || 'espera';
    let filtro = params.get('f') || '';
    let q = '';
    const lista = st().espera();
    const kp = { total: lista.length, alta: lista.filter(x => x.prio.nivel === 'alto').length, fuera: lista.filter(x => x.prio.fueraPlazo).length, listos: lista.filter(x => x.prio.listo).length };
    el.innerHTML = '<div class="kpis"><button class="kpi" data-f="">' + '<span>En lista de espera</span><b class="num">' + kp.total + '</b><small>pacientes con cirugía indicada</small></button>' +
      '<button class="kpi" data-f="alta"><span>Prioridad alta</span><b class="num">' + kp.alta + '</b><small>65 puntos o más</small></button>' +
      '<button class="kpi" data-f="fuera"><span>Fuera de plazo</span><b class="num' + (kp.fuera ? ' rojo' : '') + '">' + kp.fuera + '</b><small>esperan más de lo recomendado</small></button>' +
      '<button class="kpi" data-f="listos"><span>Listos para programar</span><b class="num">' + kp.listos + '</b><small>preoperatorio completo</small></button></div>' +
      '<div class="barra"><div class="tabs2" role="tablist"><button data-tab="espera">Lista de espera</button><button data-tab="programada">Programadas</button><button data-tab="operado">Operados</button></div><label class="buscar">' + icon('search') + '<input data-buscar placeholder="Paciente o cirugía" aria-label="Buscar"></label></div>' +
      '<p class="muted ayuda">La prioridad ordena la lista con cuatro criterios que se ajustan en Ajustes. La decisión de cuándo operar es del cirujano.</p><div data-l></div>';
    const box = el.querySelector('[data-l]');
    function pintar() {
      el.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
      el.querySelectorAll('.kpi[data-f]').forEach(b => b.classList.toggle('on', tab === 'espera' && b.dataset.f === filtro));
      const qq = norm(q);
      const coincide = k => !qq || norm(st().paciente(k.paciente).nombre + ' ' + st().proc(k.proc).nombre).includes(qq);
      if (tab === 'espera') {
        let rows = st().espera().filter(x => coincide(x.c));
        if (filtro === 'alta') rows = rows.filter(x => x.prio.nivel === 'alto');
        if (filtro === 'fuera') rows = rows.filter(x => x.prio.fueraPlazo);
        if (filtro === 'listos') rows = rows.filter(x => x.prio.listo);
        box.innerHTML = rows.length ? '<div class="lq">' + rows.map(x => {
          const p = st().paciente(x.c.paciente);
          return '<button type="button" class="lq-it" data-k="' + x.c.id + '"><span class="lq-p num">' + x.prio.puntaje + '</span><span class="lq-m"><b>' + esc(p.nombre) + '</b><small>' + esc(x.proc.nombre) + ' · ' + esc(M.CATS[x.proc.cat].txt) + '</small><span class="sug-bar" aria-hidden="true">' + x.prio.factores.map(f => '<i class="seg-' + f.clave + '" style="width:' + f.pts + '%"></i>').join('') + '</span></span>' +
            '<span class="lq-d"><span class="' + (x.prio.fueraPlazo ? 'rojo' : '') + '">' + icon('clock') + x.prio.dias + ' de ' + x.prio.plazo + ' días</span>' + puntos(x.prio.preop) + '</span><span class="lq-a">' + U.riesgo(x.prio) + '<small>' + esc(x.prio.accion) + '</small></span></button>';
        }).join('') + '</div>' : U.vacio('check', 'No hay pacientes con ese filtro', 'Prueba con otro filtro o búsqueda.');
      } else {
        const rows = db().casos.filter(k => k.estado === tab && coincide(k)).map(k => ({ k, s: st().cirugia(k.cirugia) })).sort((a, b) => tab === 'operado' ? b.s.inicio - a.s.inicio : a.s.inicio - b.s.inicio);
        box.innerHTML = rows.length ? '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Fecha</th><th>Paciente</th><th>Cirugía</th><th class="hide-m">Esperó</th></tr></thead><tbody>' + rows.map(x => '<tr class="clic" data-k="' + x.k.id + '" tabindex="0"><td>' + U.fechaDia(x.s.inicio) + ' ' + U.hora(x.s.inicio) + '</td><td><b>' + esc(st().paciente(x.k.paciente).nombre) + '</b></td><td>' + esc(st().proc(x.k.proc).nombre) + '</td><td class="hide-m num">' + U.plural(Math.max(0, Math.round((x.s.inicio - x.k.indicada) / DIA)), 'día') + '</td></tr>').join('') + '</tbody></table></div>'
          : U.vacio('calendar', tab === 'programada' ? 'No hay cirugías programadas' : 'Aún no hay operados', '');
      }
      box.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => caso(b.dataset.k); b.onkeydown = e => { if (e.key === 'Enter') caso(b.dataset.k); }; });
    }
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; pintar(); });
    el.querySelectorAll('.kpi[data-f]').forEach(b => b.onclick = () => { tab = 'espera'; filtro = filtro === b.dataset.f ? '' : b.dataset.f; pintar(); });
    el.querySelector('[data-buscar]').oninput = e => { q = e.target.value; pintar(); };
    pintar();
    const pk = params.get('caso');
    if (pk === 'primero' && lista[0]) caso(lista[0].c.id); else if (pk && st().caso(pk)) caso(pk);
  }

  /* ===== Caso: prioridad, preoperatorio, presupuesto y acciones ===== */
  function caso(id) {
    const k = st().caso(id);
    const p = st().paciente(k.paciente), pr = st().proc(k.proc);
    const r = st().prioridad(k);
    const po = r.preop;
    const s = k.cirugia ? st().cirugia(k.cirugia) : null;
    const A = db().ajustes;
    const conPres = LM.tieneModulo('presupuestos');
    const pres = M.presupuesto(pr, A);
    const edita = LM.sesion.rol !== 'recepcion';
    const acc = [];
    if (k.estado === 'espera' && po.listo && LM.puede('programacion')) acc.push(['programar', 'Programar', 'btn-primary', 'calendar']);
    if (k.estado === 'programada' && s && s.inicio < Date.now() + 6 * 36e5 && LM.sesion.rol !== 'recepcion') acc.push(['realizada', 'Marcar realizada', 'btn-primary', 'check']);
    if (k.estado === 'programada') acc.push(['desprogramar', 'Quitar de la sala', 'btn-line', 'x']);
    if (k.estado === 'espera') acc.push(['desistio', 'El paciente desistió', 'btn-ghost', 'x']);
    const html = '<div class="panel-h">' + LM.illus('bisturi', 44) + '<div style="flex:1;min-width:0"><span class="sub">' + esc(pr.nombre) + ' · ' + esc(M.CATS[pr.cat].txt) + '</span><h2>' + esc(p.nombre) + '</h2></div><button class="btn btn-ghost btn-icon" data-close aria-label="Cerrar">' + icon('x') + '</button></div><div class="panel-c">' +
      '<div class="fila"><span class="tag">' + ESTADO_K[k.estado] + '</span>' + (s && s.estado !== 'cancelada' ? '<span class="tag">' + icon('calendar') + U.fechaDia(s.inicio) + ' ' + U.hora(s.inicio) + '</span>' : '') + (p.alergias ? '<span class="tag tag-red">' + icon('alert') + 'Alergia: ' + esc(p.alergias) + '</span>' : '') + '</div>' +
      (k.estado === 'espera' ? U.medidor(r) + '<p class="accion">' + icon(po.listo ? 'check' : 'alert') + '<span><b>' + esc(r.accion) + '.</b></span></p>' : '') +
      '<div class="dato-grid"><div class="dato"><span>Diagnóstico</span><b>' + esc(k.dx) + '</b></div><div class="dato"><span>Indicada</span><b>' + U.fechaDia(k.indicada) + '</b></div><div class="dato"><span>Duración</span><b>' + pr.dur + ' min</b></div><div class="dato"><span>Plazo recomendado</span><b>' + pr.plazo + ' días</b></div></div>' +
      (k.complicacion ? '<p class="alerta mal">' + icon('alert') + '<span>' + esc(k.complicacion) + '</span></p>' : '') +
      '<section class="bloque"><h3>Preoperatorio <small class="muted">· ' + po.hechos + ' de ' + po.total + '</small></h3><ul class="preop">' + po.items.map(i => '<li class="' + (i.ok ? 'ok' : i.vencido ? 'venc' : '') + '"><span class="po-ic">' + icon(i.ok ? 'check' : i.vencido ? 'clock' : 'x') + '</span><span><b>' + esc(i.nombre) + '</b><small>' + (i.ok ? 'Listo el ' + U.fecha(i.fecha) + (i.vigencia ? ' · vale ' + i.vigencia + ' días' : '') : i.vencido ? 'Vencido: tiene ' + i.dias + ' días y vale ' + i.vigencia : 'Pendiente') + '</small></span>' +
        (edita && k.estado !== 'operado' && !i.ok && !(i.clave === 'pago' && conPres) ? '<button class="btn btn-line btn-sm" data-po="' + i.clave + '">' + (i.vencido ? 'Renovado' : 'Listo') + '</button>' : '') + '</li>').join('') + '</ul></section>' +
      (conPres ? '<section class="bloque"><h3>Presupuesto</h3><ul class="desglose">' + pres.lineas.map(l => '<li><span>' + esc(l[0]) + '</span><b class="num">' + U.soles(l[1], 0) + '</b></li>').join('') + '</ul><p class="res-total"><span>Total estimado</span><b class="num">' + U.soles(pres.total, 0) + '</b></p>' +
        '<p class="muted">' + (k.preop.pago ? 'Aceptado y honorarios pagados el ' + U.fechaDia(k.preop.pago) + '.' : k.presupuesto && k.presupuesto.enviado ? 'Enviado el ' + U.fechaDia(k.presupuesto.enviado) + '. Esperando respuesta.' : 'Aún no se envía al paciente.') + '</p>' +
        '<div class="fila"><button class="btn btn-line btn-sm" data-pp>' + icon('print') + 'Imprimir</button>' + (!k.preop.pago && k.estado === 'espera' && LM.sesion.rol !== 'recepcion' ? '<button class="btn btn-line btn-sm" data-pe>' + icon('whatsapp') + (k.presupuesto && k.presupuesto.enviado ? 'Reenviar' : 'Enviar por WhatsApp') + '</button><button class="btn btn-dark btn-sm" data-pa>' + icon('cash') + 'Aceptó y pagó honorarios</button>' : '') + '</div></section>' : '') +
      (k.nota ? '<section class="bloque"><h3>Nota del médico</h3><p class="nota">' + esc(k.nota) + '</p></section>' : '') + '</div>' +
      (acc.length ? '<div class="panel-f">' + acc.map(a => '<button class="btn ' + a[2] + '" data-a="' + a[0] + '">' + icon(a[3]) + a[1] + '</button>').join('') + '</div>' : '');
    const pn = U.panel(html);
    const re = () => { LM.refrescar(); caso(id); };
    pn.querySelectorAll('[data-po]').forEach(b => b.onclick = () => { k.preop[b.dataset.po] = Date.now(); const it = M.PREOP.find(x => x.clave === b.dataset.po); st().log('Preoperatorio', p.nombre + ' · ' + it.nombre); st().save(); U.toast(it.nombre + ': listo'); re(); });
    const on = (sel, fn) => { const b = pn.querySelector(sel); if (b) b.onclick = fn; };
    on('[data-pp]', () => U.imprimir(presupuestoHTML(k, pres)));
    on('[data-pe]', () => { k.presupuesto = Object.assign(k.presupuesto || {}, { enviado: Date.now(), total: pres.total }); st().log('Envió presupuesto', p.nombre + ' · ' + U.soles(pres.total, 0)); st().save(); U.toast('Presupuesto enviado a ' + U.nombreCorto(p.nombre) + ' por WhatsApp (simulado)'); re(); });
    on('[data-pa]', async () => {
      const rr = await U.modal('Registrar pago de honorarios', '<p>' + esc(p.nombre) + ' aceptó el presupuesto. Se registra el pago de honorarios del cirujano: <b>' + U.soles(pr.hon, 0) + '</b>. La clínica cobra su parte aparte.</p><label class="campo">Medio de pago<select name="m"><option>Transferencia</option><option>Tarjeta</option><option>Yape</option><option>Efectivo</option></select></label>', [['no', 'Cancelar', 'btn-line'], ['ok', 'Registrar pago', 'btn-primary']]);
      if (rr.v !== 'ok') return;
      const v = { id: 'V' + st().nextId('venta'), t: Date.now(), paciente: p.id, cita: null, caso: k.id, lineas: [{ concepto: 'Honorarios: ' + pr.nombre, monto: pr.hon }], total: pr.hon, medio: rr.data.get('m'), serie: 'E001', num: st().nextId('recibo'), tipo: 'cirugia', por: LM.sesion.personaId };
      db().ventas.push(v);
      k.venta = v.id; k.preop.pago = Date.now(); k.presupuesto = Object.assign(k.presupuesto || { enviado: Date.now(), total: pres.total }, { aceptado: Date.now() });
      st().log('Registró pago de honorarios', p.nombre + ' · E001-' + v.num + ' · ' + U.soles(v.total, 0)); st().save();
      U.toast('Pago registrado con recibo E001-' + v.num); re();
    });
    pn.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'programar') { elegirBloque(k); return; }
      if (a === 'realizada') { marcarRealizada(s); re(); return; }
      if (a === 'desprogramar') {
        const rr = await U.modal('Quitar de la sala', '<p>La cirugía de ' + esc(p.nombre) + ' vuelve a la lista de espera con su prioridad.</p>', [['no', 'Volver', 'btn-line'], ['ok', 'Quitar', 'btn-dark']]);
        if (rr.v !== 'ok') return;
        s.estado = 'cancelada'; k.estado = 'espera'; k.cirugia = null; st().log('Quitó de la sala', p.nombre + ' · ' + pr.nombre); st().save(); U.toast('Volvió a la lista de espera'); re(); return;
      }
      if (a === 'desistio') {
        const rr = await U.modal('El paciente desistió', '<p>' + esc(p.nombre) + ' sale de la lista de espera. Queda en su historia.</p><label class="campo">Motivo<select name="m"><option>Se operará en otro lugar</option><option>Prefiere esperar</option><option>Motivos económicos</option></select></label>', [['no', 'Volver', 'btn-line'], ['ok', 'Confirmar', 'btn-dark']]);
        if (rr.v !== 'ok') return;
        k.estado = 'desistio'; k.motivo = rr.data.get('m'); st().log('Paciente desistió', p.nombre + ' · ' + k.motivo); st().save(); U.cerrarPanel(); U.toast('Salió de la lista de espera'); LM.refrescar();
      }
    });
  }

  function presupuestoHTML(k, pres) {
    const E = db().empresa, p = st().paciente(k.paciente), pr = st().proc(k.proc);
    return '<div class="doc"><h1>Presupuesto de cirugía</h1><p>' + esc(E.nombre) + ' · ' + esc(E.cmp) + ' (ficticios)<br>' + U.fechaLarga(Date.now()) + '</p><hr><p><b>Paciente:</b> ' + esc(p.nombre) + ' · DNI ' + esc(p.dni) + '</p><p><b>Procedimiento:</b> ' + esc(pr.nombre) + ' (' + pr.dur + ' min aprox.) en ' + esc(E.clinica) + '</p>' +
      '<table class="doc-t"><tbody>' + pres.lineas.map(l => '<tr><td>' + esc(l[0]) + '</td><td class="r">' + U.soles(l[1], 0) + '</td></tr>').join('') + '</tbody><tfoot><tr><td><b>Total estimado</b></td><td class="r"><b>' + U.soles(pres.total, 0) + '</b></td></tr></tfoot></table>' +
      '<p><small>El monto de clínica es referencial y lo confirma la clínica. Válido por 30 días. Documento de demostración con datos ficticios.</small></p></div>';
  }

  /* ===== Programación de sala ===== */
  function bloques(n) {
    const out = [];
    let t = new Date(M.diaISO(Date.now()) + 'T12:00').getTime();
    for (let i = 0; i < 60 && out.length < n; i++, t += DIA) {
      const iso = M.diaISO(t);
      if (!M.hayQuirofano(iso)) continue;
      if (i === 0 && new Date().getHours() >= M.SALA.hasta) continue;
      out.push(iso);
    }
    return out;
  }
  const CAP = () => (M.SALA.hasta - M.SALA.desde) * 60;

  function programar(k, iso) {
    const pr = st().proc(k.proc);
    const usado = st().ocupadoSala(iso);
    const ini = M.minDia(iso, M.SALA.desde) + usado * MIN;
    const s = { id: 'S' + st().nextId('cirugia'), caso: k.id, inicio: ini, dur: pr.dur, estado: 'programada', lugar: M.SALA.lugar };
    db().cirugias.push(s);
    k.estado = 'programada'; k.cirugia = s.id;
    st().log('Programó cirugía', st().paciente(k.paciente).nombre + ' · ' + pr.nombre + ' · ' + U.fechaDia(ini) + ' ' + U.hora(ini));
    return s;
  }
  function cabe(k, iso) { return st().ocupadoSala(iso) + st().proc(k.proc).dur + db().ajustes.recambio <= CAP(); }

  function elegirBloque(k) {
    const pr = st().proc(k.proc);
    const bs = bloques(6);
    const pn = U.panel('<div class="panel-h"><h2>Programar ' + esc(pr.nombre.toLowerCase()) + '</h2><button class="btn btn-ghost btn-icon" data-close aria-label="Cerrar">' + icon('x') + '</button></div><div class="panel-c"><p class="muted">' + esc(st().paciente(k.paciente).nombre) + ' necesita ' + (pr.dur + db().ajustes.recambio) + ' min de sala (cirugía + recambio).</p><div class="sugs">' +
      bs.map(iso => { const u = st().ocupadoSala(iso), ok = cabe(k, iso); return '<button type="button" class="sug" data-b="' + iso + '"' + (ok ? '' : ' disabled') + '><span class="sug-p num">' + Math.round(u / CAP() * 100) + '%</span><span class="sug-t"><b>' + esc(U.fechaDia(M.minDia(iso, 12))) + ' · ' + U.hora(M.minDia(iso, M.SALA.desde) + u * MIN) + '</b><small>' + (ok ? 'Quedan ' + (CAP() - u) + ' min libres' : 'No entra: quedan ' + (CAP() - u) + ' min') + '</small></span></button>'; }).join('') + '</div></div>');
    pn.querySelectorAll('[data-b]').forEach(b => b.onclick = () => {
      const s = programar(k, b.dataset.b);
      st().save(); U.cerrarPanel();
      U.toast('Programada el ' + U.fechaDia(s.inicio) + ' a las ' + U.hora(s.inicio) + (LM.tieneModulo('recordatorios') ? '. Mensaje con indicaciones enviado por WhatsApp (simulado).' : ''));
      LM.ir('programacion', { dia: b.dataset.b });
    });
  }

  function marcarRealizada(s) {
    const k = st().caso(s.caso), p = st().paciente(k.paciente), pr = st().proc(k.proc);
    s.estado = 'realizada'; s.realizada = Date.now(); k.estado = 'operado';
    p.notas.push({ t: Date.now(), por: 'U2', texto: pr.nombre + ' realizada en ' + s.lugar + '.' });
    st().log('Cirugía realizada', p.nombre + ' · ' + pr.nombre); st().save();
    U.toast('Cirugía realizada. ' + (LM.tieneModulo('recordatorios') ? 'Su control a los 7 días aparecerá en Recordatorios.' : ''));
  }

  function renderSala(el, params) {
    const bs = bloques(6);
    const foco = params.get('dia');
    const espera = st().espera();
    const recientes = db().cirugias.filter(s => s.estado === 'realizada' && s.inicio > Date.now() - 30 * DIA).sort((a, b) => b.inicio - a.inicio);
    el.innerHTML = '<p class="muted ayuda">' + esc(M.SALA.lugar) + ' · martes y jueves de 7:00 a 13:00 (' + CAP() + ' min). Cada cirugía usa su duración más ' + db().ajustes.recambio + ' min de recambio.</p>' +
      '<div class="salas">' + bs.map(iso => {
        const cs = st().cirugiasDe(iso), u = st().ocupadoSala(iso), pct = Math.round(u / CAP() * 100);
        return '<section class="sala caja' + (iso === foco ? ' foco' : '') + '" data-sala="' + iso + '"><div class="sala-h"><div><h2>' + esc(U.fechaDia(M.minDia(iso, 12))) + '</h2><small>' + (CAP() - u) + ' min libres</small></div><span class="num sala-pct">' + pct + '%</span></div>' +
          '<div class="sala-bar" role="img" aria-label="Sala ocupada ' + pct + '%"><i style="width:' + Math.min(100, pct) + '%"></i></div>' +
          (cs.length ? '<ul class="sala-l">' + cs.map(s => { const k = st().caso(s.caso); return '<li><button type="button" data-k="' + k.id + '"><span class="num">' + U.hora(s.inicio) + '</span><span><b>' + esc(U.nombreCorto(st().paciente(k.paciente).nombre)) + '</b><small>' + esc(st().proc(k.proc).nombre) + ' · ' + s.dur + ' min</small></span>' + (s.estado === 'realizada' ? '<span class="est est-atendida">' + icon('check') + 'Realizada</span>' : '') + '</button></li>'; }).join('') + '</ul>' : '<p class="muted">Sin cirugías todavía.</p>') +
          (CAP() - u > 60 ? '<button class="btn btn-line btn-sm" data-sug="' + iso + '">' + icon('bolt') + 'Sugerir pacientes</button>' : '') + '<div data-res></div></section>';
      }).join('') + '</div>' +
      '<section class="sec"><div class="sec-h"><h2>Realizadas en los últimos 30 días</h2><p>' + U.plural(recientes.length, 'cirugía') + '</p></div><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Fecha</th><th>Paciente</th><th>Cirugía</th></tr></thead><tbody>' +
      recientes.map(s => { const k = st().caso(s.caso); return '<tr class="clic" data-k="' + k.id + '" tabindex="0"><td>' + U.fechaDia(s.inicio) + '</td><td>' + esc(st().paciente(k.paciente).nombre) + '</td><td>' + esc(st().proc(k.proc).nombre) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => caso(b.dataset.k); b.onkeydown = e => { if (e.key === 'Enter') caso(b.dataset.k); }; });
    el.querySelectorAll('[data-sug]').forEach(b => b.onclick = () => {
      const iso = b.dataset.sug, box = b.nextElementSibling;
      const sg = M.sugerirSala({ ocupado: st().ocupadoSala(iso), recambio: db().ajustes.recambio, casos: espera.filter(x => x.c.estado === 'espera') });
      box.innerHTML = '<div class="sala-sug"><h3>Sugerencia para este bloque</h3>' + (sg.elegidos.length ? '<ol>' + sg.elegidos.map(x => '<li><span class="num lq-mini">' + x.prio.puntaje + '</span><span><b>' + esc(U.nombreCorto(st().paciente(x.c.paciente).nombre)) + '</b><small>' + esc(x.proc.nombre) + ' · ' + (x.proc.dur + db().ajustes.recambio) + ' min · ' + esc(x.prio.factores.slice().sort((a, b2) => b2.pts - a.pts)[0].motivo) + '</small></span></li>').join('') + '</ol>' : '<p class="muted">Ningún paciente listo entra en el tiempo libre.</p>') +
        (sg.fuera.length ? '<p class="muted"><b>No se sugieren:</b></p><ul class="sala-fuera">' + sg.fuera.slice(0, 4).map(f => '<li>' + esc(U.nombreCorto(st().paciente(f.x.c.paciente).nombre)) + ' (' + f.x.prio.puntaje + '): ' + esc(f.motivo) + '</li>').join('') + '</ul>' : '') +
        '<p class="muted">Orden: mayor prioridad primero, solo pacientes con preoperatorio completo, mientras entren en ' + (CAP() - st().ocupadoSala(iso)) + ' min libres.</p>' +
        (sg.elegidos.length ? '<button class="btn btn-primary btn-sm" data-ok>' + icon('check') + 'Programar ' + U.plural(sg.elegidos.length, 'cirugía') + '</button>' : '') + '</div>';
      const ok = box.querySelector('[data-ok]');
      if (ok) ok.onclick = () => { sg.elegidos.forEach(x => programar(x.c, iso)); st().save(); U.toast(U.plural(sg.elegidos.length, 'cirugía programada', 'cirugías programadas') + ' el ' + U.fechaDia(M.minDia(iso, 12))); LM.ir('programacion', { dia: iso }); LM.refrescar(); };
    });
    if (foco) { const f = el.querySelector('[data-sala="' + foco + '"]'); if (f) setTimeout(() => f.scrollIntoView({ block: 'center' }), 50); }
  }

  LM.cirugias = { caso, programar, bloques, marcarRealizada };
  LM.vistas.cirugias = { titulo: 'Lista quirúrgica', menu: 'Lista quirúrgica', corto: 'Cirugías', icono: 'queue', modulo: 'cirugias', badge: () => st().espera().filter(x => x.prio.fueraPlazo).length, render };
  LM.vistas.programacion = { titulo: 'Programación de sala', menu: 'Sala de operaciones', corto: 'Sala', icono: 'calendar', modulo: 'programacion', render: renderSala };
})();
