/* Atención del médico (lista del día y nota de consulta) e historias clínicas */
(function () {
  const LM = (window.LM = window.LM || {});
  const U = LM.ui, esc = U.esc, icon = LM.icon, M = LM.motor;
  const db = () => LM.store.db;
  const st = () => LM.store;
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const DXS = ['Colelitiasis sintomática', 'Hernia inguinal', 'Hernia umbilical', 'Eventración de pared abdominal', 'Enfermedad hemorroidal', 'Lipoma', 'Nódulo tiroideo', 'Adenopatía en estudio', 'Dolor abdominal en estudio', 'Control postoperatorio sin complicaciones', 'Herida operatoria en buen estado'];

  const ultimaNota = p => p.notas.slice().sort((a, b) => b.t - a.t)[0];

  function historiaHTML(p, n) {
    const notas = p.notas.slice().sort((a, b) => b.t - a.t).slice(0, n || 5);
    return notas.length ? '<ul class="hist">' + notas.map(x => '<li><time>' + U.fechaDia(x.t) + '</time><div>' + esc(x.texto) + (x.dx ? '<small>Diagnóstico: ' + esc(x.dx) + '</small>' : '') + '</div></li>').join('') + '</ul>' : '<p class="muted">Primera consulta: aún no hay notas.</p>';
  }

  function casoMini(k) {
    const pr = st().proc(k.proc);
    if (k.estado === 'programada') { const s = st().cirugia(k.cirugia); return '<p>' + icon('calendar') + ' <b>' + esc(pr.nombre) + '</b> programada el ' + U.fechaDia(s.inicio) + ' a las ' + U.hora(s.inicio) + '.</p>'; }
    if (!LM.tieneModulo('cirugias')) return '<p><b>' + esc(pr.nombre) + '</b> en espera desde el ' + U.fechaDia(k.indicada) + '.</p>';
    const r = st().prioridad(k);
    return '<div class="caso-mini"><div><b>' + esc(pr.nombre) + '</b><small>' + esc(r.accion) + '</small></div>' + U.riesgo(r, true) + '</div>';
  }

  /* ===== Mi consulta ===== */
  function render(el, params) {
    const D = db();
    const hoy = D.citas.filter(c => U.esHoy(c.inicio) && !['cancelada'].includes(c.estado)).sort((a, b) => a.inicio - b.inicio);
    let sel = params.get('cita') && st().cita(params.get('cita')) ? params.get('cita') : (hoy.find(c => c.estado === 'en_espera') || hoy.find(c => ['confirmada', 'reservada'].includes(c.estado)) || hoy[0] || {}).id;
    if (!hoy.length) {
      const p1 = M.proximosLibres({ dur: 15, citas: [] }, 1)[0];
      el.innerHTML = U.vacio('calendar', 'Hoy no hay consulta', 'La próxima consulta es el ' + (p1 ? U.fechaDia(M.minDia(p1.iso, 12)) : 'siguiente día hábil') + '. Mientras, revisa tu lista quirúrgica.', LM.puede('cirugias') ? '<a class="btn btn-primary" href="#/cirugias">Ver lista quirúrgica</a>' : '');
      return;
    }
    const espera = hoy.filter(c => c.estado === 'en_espera').length;
    const hechas = hoy.filter(c => c.estado === 'atendida').length;
    el.innerHTML = '<div class="cons"><aside class="cons-lista"><p class="muted">' + U.plural(hoy.length, 'paciente') + ' hoy · ' + hechas + ' atendidos' + (espera ? ' · <b>' + espera + ' esperando</b>' : '') + '</p><div data-lista></div></aside><section class="cons-det caja" data-det></section></div>';
    const lista = el.querySelector('[data-lista]'), det = el.querySelector('[data-det]');
    function pintarLista() {
      lista.innerHTML = hoy.map(c => { const p = st().paciente(c.paciente); return '<button type="button" class="cons-it' + (c.id === sel ? ' on' : '') + ' e-' + c.estado + '" data-c="' + c.id + '"><span class="num">' + U.hora(c.inicio) + '</span><span><b>' + esc(U.nombreCorto(p.nombre)) + '</b><small>' + esc(st().tipo(c.tipo).nombre) + '</small></span>' + LM.agenda.estado(c) + '</button>'; }).join('');
      lista.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { sel = b.dataset.c; pintarLista(); pintarDet(); if (window.innerWidth < 900) det.scrollIntoView({ behavior: 'smooth' }); });
    }
    function pintarDet() {
      const c = st().cita(sel);
      if (!c) { det.innerHTML = ''; return; }
      const p = st().paciente(c.paciente), tp = st().tipo(c.tipo);
      const k = LM.agenda.casoActivo(p.id);
      const cab = '<div class="cons-h">' + U.avatar(p.nombre) + '<div><h2>' + esc(p.nombre) + '</h2><small>' + (p.edad ? p.edad + ' años · ' : '') + 'DNI ' + esc(p.dni) + ' · ' + esc(p.seguro) + ' · ' + esc(tp.nombre) + ' ' + U.hora(c.inicio) + '</small></div>' + LM.agenda.estado(c) + '</div>' +
        (p.alergias ? '<p class="alerta mal">' + icon('alert') + '<span><b>Alergia:</b> ' + esc(p.alergias) + '</span></p>' : '') +
        '<p class="cons-ant"><b>Antecedentes:</b> ' + esc(p.antecedentes) + '</p>' +
        (k ? '<section class="bloque"><h3>Cirugía indicada</h3>' + casoMini(k) + '</section>' : '');
      if (c.estado === 'atendida') {
        const n = p.notas.find(x => x.cita === c.id);
        det.innerHTML = cab + '<section class="bloque"><h3>Consulta de hoy</h3>' + (n ? '<p class="nota">' + esc(n.texto) + '</p>' + (n.dx ? '<p><b>Diagnóstico:</b> ' + esc(n.dx) + '</p>' : '') : '<p class="muted">Atendida.</p>') + '</section>' +
          '<section class="bloque"><h3>Historia</h3>' + historiaHTML(p) + '</section>' +
          '<div class="fila"><button class="btn btn-line" data-print>' + icon('print') + 'Imprimir indicaciones</button>' + (siguiente() ? '<button class="btn btn-primary" data-sig>' + icon('arrowR') + 'Siguiente paciente</button>' : '') + '</div>';
        const pr = det.querySelector('[data-print]'); pr.onclick = () => imprimir(p, n);
        const sg = det.querySelector('[data-sig]'); if (sg) sg.onclick = () => { sel = siguiente().id; pintarLista(); pintarDet(); };
        return;
      }
      if (c.estado === 'no_vino') { det.innerHTML = cab + U.vacio('x', 'No vino', 'Recepción marcó la inasistencia.'); return; }
      const ciru = LM.tieneModulo('cirugias');
      det.innerHTML = cab +
        '<section class="bloque"><h3>Historia</h3>' + historiaHTML(p, 3) + '</section>' +
        '<form class="cons-form" data-f novalidate><h3>Consulta de hoy</h3>' +
        '<label class="campo">Motivo, examen y plan<textarea name="nota" rows="4" required placeholder="Ej.: Dolor en hipocondrio derecho después de comidas. Murphy positivo. Ecografía con litiasis."></textarea></label>' +
        '<div class="campos campos-sm"><label class="campo">Diagnóstico<input name="dx" list="dxs" autocomplete="off"><datalist id="dxs">' + DXS.map(d => '<option value="' + esc(d) + '">').join('') + '</datalist></label>' +
        '<label class="campo">Dolor o molestias <output data-o>' + (k ? k.eva : 0) + '/10</output><input type="range" name="eva" min="0" max="10" value="' + (k ? k.eva : 0) + '"></label></div>' +
        (!k && ciru ? '<details class="indicar"><summary>' + icon('plus') + 'Indicar cirugía</summary><div class="campos campos-sm"><label class="campo">Procedimiento<select name="proc"><option value="">No indicar</option>' + db().procs.map(x => '<option value="' + x.id + '">' + esc(x.nombre) + '</option>').join('') + '</select></label>' +
          '<label class="check"><input type="checkbox" name="comp"> Tiene una complicación (atascamiento, pancreatitis, sangrado)</label></div><p class="muted">Entra a la lista quirúrgica con su prioridad. Administración le envía el presupuesto y la lista de exámenes preoperatorios.</p></details>' : '') +
        '<p class="error" data-err role="alert"></p><div class="fila"><button class="btn btn-primary btn-lg">' + icon('check') + 'Terminar consulta</button>' + (c.estado !== 'en_espera' ? '<span class="muted">' + esc(U.nombreCorto(p.nombre)) + ' aún no llega a recepción.</span>' : '') + '</div></form>';
      const f = det.querySelector('[data-f]');
      f.eva.oninput = () => { det.querySelector('[data-o]').textContent = f.eva.value + '/10'; };
      f.onsubmit = e => {
        e.preventDefault();
        const texto = f.nota.value.trim();
        if (texto.length < 8) { det.querySelector('[data-err]').textContent = 'Escribe la nota de la consulta (motivo, examen o plan).'; f.nota.focus(); return; }
        const dx = f.dx.value.trim(), eva = Number(f.eva.value);
        p.notas.push({ t: Date.now(), por: LM.sesion.personaId, texto, dx, cita: c.id });
        if (k) { k.eva = eva; }
        let nuevo = null;
        if (f.proc && f.proc.value) {
          const pr = st().proc(f.proc.value);
          nuevo = { id: 'K' + String(st().nextId('caso')).padStart(3, '0'), paciente: p.id, proc: pr.id, dx: dx || pr.nombre, indicada: Date.now(), eva, complicacion: f.comp.checked ? 'Complicación anotada en consulta' : '', estado: 'espera', preop: {}, presupuesto: null, nota: texto };
          db().casos.push(nuevo);
          st().log('Indicó cirugía', p.nombre + ' · ' + pr.nombre);
        }
        LM.agenda.cambiarEstado(c, 'atendida');
        const cobrar = tp.precio > 0;
        U.toast(nuevo ? 'Consulta terminada. ' + U.nombreCorto(p.nombre) + ' entró a la lista quirúrgica con prioridad ' + st().prioridad(nuevo).puntaje + '.' : cobrar ? 'Consulta terminada. Recepción ya puede cobrar.' : 'Consulta terminada.');
        LM.refrescarNav();
        const sg = siguiente(); if (sg) sel = sg.id;
        pintarLista(); pintarDet();
      };
    }
    function siguiente() { return hoy.find(c => c.estado === 'en_espera') || hoy.find(c => ['confirmada', 'reservada'].includes(c.estado) && c.inicio > Date.now() - 30 * 6e4); }
    pintarLista(); pintarDet();
  }

  function imprimir(p, n) {
    const E = db().empresa;
    U.imprimir('<div class="doc"><h1>' + esc(E.nombre) + '</h1><p>' + esc(E.cmp) + ' (ficticios) · ' + esc(E.direccion) + '</p><hr><p><b>Paciente:</b> ' + esc(p.nombre) + ' · DNI ' + esc(p.dni) + '</p><p><b>Fecha:</b> ' + U.fechaLarga(Date.now()) + '</p>' +
      (n ? '<h2>Indicaciones</h2><p>' + esc(n.texto) + '</p>' + (n.dx ? '<p><b>Diagnóstico:</b> ' + esc(n.dx) + '</p>' : '') : '') + '<p style="margin-top:60px">______________________<br>Dr. Andrés Vidal Soler</p><p><small>Documento de demostración. Datos ficticios.</small></p></div>');
  }

  /* ===== Historias clínicas ===== */
  function renderPacientes(el, params) {
    const D = db();
    let q = params.get('q') || '';
    el.innerHTML = '<div class="barra"><label class="buscar">' + icon('search') + '<input data-buscar placeholder="Buscar por nombre, DNI o celular" value="' + esc(q) + '" aria-label="Buscar paciente"></label>' + (LM.sesion.rol !== 'medico' ? '<button class="btn btn-primary" data-nuevo>' + icon('plus') + 'Paciente nuevo</button>' : '') + '</div><div data-t></div>';
    const t = el.querySelector('[data-t]');
    const ultima = p => { const c = D.citas.filter(x => x.paciente === p.id && x.estado === 'atendida').sort((a, b) => b.inicio - a.inicio)[0]; return c ? c.inicio : null; };
    function pintar() {
      const qq = norm(q);
      let rows = D.pacientes.filter(p => !qq || norm(p.nombre + ' ' + p.dni + ' ' + p.cel).includes(qq));
      rows = rows.map(p => ({ p, u: ultima(p), k: D.casos.find(k => k.paciente === p.id && k.estado !== 'desistio') })).sort((a, b) => (b.u || 0) - (a.u || 0));
      const total = rows.length;
      rows = rows.slice(0, 60);
      t.innerHTML = '<p class="muted">' + U.plural(total, 'paciente') + (total > 60 ? ' · mostrando los 60 con visita más reciente' : '') + '</p><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Paciente</th><th>DNI</th><th class="hide-m">Celular</th><th>Última consulta</th><th class="hide-m">Cirugía</th></tr></thead><tbody>' +
        rows.map(x => '<tr class="clic" data-p="' + x.p.id + '" tabindex="0"><td><b>' + esc(x.p.nombre) + '</b>' + (x.p.alergias ? ' <span class="tag tag-red">' + icon('alert') + 'Alergia</span>' : '') + '</td><td class="num">' + esc(x.p.dni) + '</td><td class="num hide-m">' + esc(x.p.cel) + '</td><td>' + (x.u ? U.fechaDia(x.u) : '<span class="muted">Sin consultas</span>') + '</td><td class="hide-m">' + (x.k ? esc(st().proc(x.k.proc).nombre) + ' <small class="muted">· ' + ({ espera: 'en espera', programada: 'programada', operado: 'operado' }[x.k.estado] || '') + '</small>' : '') + '</td></tr>').join('') + '</tbody></table></div>';
      t.querySelectorAll('[data-p]').forEach(r => { r.onclick = () => ficha(r.dataset.p); r.onkeydown = e => { if (e.key === 'Enter') ficha(r.dataset.p); }; });
    }
    el.querySelector('[data-buscar]').oninput = e => { q = e.target.value; pintar(); };
    const nb = el.querySelector('[data-nuevo]'); if (nb) nb.onclick = async () => { const p = await LM.agenda.registrar(q); if (p) { pintar(); ficha(p.id); } };
    pintar();
    if (params.get('p')) ficha(params.get('p'));
  }

  function ficha(pid) {
    const D = db(), p = st().paciente(pid);
    const citas = D.citas.filter(c => c.paciente === pid).sort((a, b) => b.inicio - a.inicio);
    const casos = D.casos.filter(k => k.paciente === pid);
    const pagado = D.ventas.filter(v => v.paciente === pid && !v.anulada).reduce((s, v) => s + v.total, 0);
    const pn = U.panel('<div class="panel-h">' + U.avatar(p.nombre) + '<div style="flex:1;min-width:0"><span class="sub">DNI ' + esc(p.dni) + ' · ' + esc(p.cel) + '</span><h2>' + esc(p.nombre) + '</h2></div><button class="btn btn-ghost btn-icon" data-close aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<div class="panel-c"><div class="dato-grid"><div class="dato"><span>Edad</span><b>' + (p.edad ? p.edad + ' años' : '—') + '</b></div><div class="dato"><span>Cobertura</span><b>' + esc(p.seguro) + '</b></div><div class="dato"><span>Consultas</span><b class="num">' + citas.filter(c => c.estado === 'atendida').length + '</b></div><div class="dato"><span>Pagado en total</span><b class="num">' + U.soles(pagado, 0) + '</b></div></div>' +
      '<div class="campos"><label class="campo">Antecedentes<input data-k="antecedentes" value="' + esc(p.antecedentes) + '"></label><label class="campo">Alergias<input data-k="alergias" value="' + esc(p.alergias) + '" placeholder="Ninguna conocida"></label></div><button class="btn btn-line btn-sm" data-g>Guardar cambios</button>' +
      (casos.length ? '<section class="bloque"><h3>Cirugías</h3><ul class="desglose">' + casos.map(k => '<li><span>' + esc(st().proc(k.proc).nombre) + '<small>Indicada el ' + U.fechaDia(k.indicada) + '</small></span><b>' + ({ espera: 'En espera', programada: 'Programada', operado: 'Operado', desistio: 'Desistió' }[k.estado]) + '</b></li>').join('') + '</ul></section>' : '') +
      '<section class="bloque"><h3>Notas</h3>' + historiaHTML(p, 8) + '</section>' +
      '<section class="bloque"><h3>Citas</h3><ul class="desglose">' + citas.slice(0, 8).map(c => '<li><span>' + esc(st().tipo(c.tipo).nombre) + '<small>' + U.fechaDia(c.inicio) + ' ' + U.hora(c.inicio) + '</small></span>' + LM.agenda.estado(c) + '</li>').join('') + '</ul></section></div>' +
      (LM.sesion.rol !== 'medico' ? '<div class="panel-f"><button class="btn btn-primary" data-cita>' + icon('calendar') + 'Agendar cita</button></div>' : ''));
    pn.querySelector('[data-g]').onclick = () => {
      const c = [];
      pn.querySelectorAll('[data-k]').forEach(i => { if (p[i.dataset.k] !== i.value.trim()) { p[i.dataset.k] = i.value.trim(); c.push(i.dataset.k); } });
      if (!c.length) return U.toast('No hay cambios que guardar', 'info');
      st().log('Actualizó historia', p.nombre + ' · ' + c.join(', ')); st().save(); U.toast('Historia actualizada');
    };
    const bc = pn.querySelector('[data-cita]'); if (bc) bc.onclick = () => { U.cerrarPanel(); LM.agenda.nueva({ paciente: pid, tipo: 'T2' }); };
  }

  LM.consulta = { ficha, ultimaNota };
  LM.vistas.consulta = { titulo: 'Mi consulta de hoy', menu: 'Mi consulta', corto: 'Consulta', icono: 'user', modulo: 'consulta', badge: () => db().citas.filter(c => c.estado === 'en_espera').length, render };
  LM.vistas.pacientes = { titulo: 'Historias clínicas', menu: 'Pacientes', icono: 'users', modulo: 'pacientes', render: renderPacientes };
})();
