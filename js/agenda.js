/* Agenda: semana del doctor (consultas y sala de operaciones), detalle de cita, estados y nueva cita */
(function () {
  const LM = (window.LM = window.LM || {});
  const U = LM.ui, esc = U.esc, icon = LM.icon, M = LM.motor;
  const db = () => LM.store.db;
  const st = () => LM.store;
  const MIN = 6e4, DIA = 864e5;
  const PX = 1.2; // píxeles por minuto
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  const ESTADOS = {
    reservada: { txt: 'Reservada', ic: 'clock' },
    confirmada: { txt: 'Confirmada', ic: 'check' },
    en_espera: { txt: 'En sala de espera', ic: 'user' },
    atendida: { txt: 'Atendida', ic: 'check' },
    no_vino: { txt: 'No vino', ic: 'x' },
    cancelada: { txt: 'Cancelada', ic: 'x' }
  };
  const ORIGEN = { web: 'Separó en la web', whatsapp: 'Por WhatsApp', telefono: 'Por teléfono', recepcion: 'En recepción' };
  const estado = c => '<span class="est est-' + c.estado + '">' + icon(ESTADOS[c.estado].ic) + ESTADOS[c.estado].txt + '</span>';
  const lunes = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); const w = (d.getDay() + 6) % 7; return M.diaISO(d.getTime() - w * DIA); };
  let semana = lunes(Date.now());

  function crear(d) {
    const tp = st().tipo(d.tipo);
    const c = { id: 'C' + st().nextId('cita'), paciente: d.paciente, tipo: d.tipo, inicio: d.inicio, dur: tp.dur, estado: d.estado || 'reservada', origen: d.origen || 'recepcion', creado: Date.now(), nota: d.nota || '' };
    db().citas.push(c);
    st().log('Agendó ' + tp.nombre.toLowerCase(), st().paciente(c.paciente).nombre + ' · ' + U.fechaDia(c.inicio) + ' ' + U.hora(c.inicio));
    st().save();
    return c;
  }
  function cambiarEstado(c, e, nota) {
    c.estado = e;
    if (e === 'en_espera') c.llego = Date.now();
    if (e === 'atendida') c.atendida = Date.now();
    st().log('Cita: ' + ESTADOS[e].txt.toLowerCase(), st().paciente(c.paciente).nombre + ' · ' + U.hora(c.inicio) + (nota ? ' · ' + nota : ''));
    st().save();
  }

  /* Cita de ejemplo (botón Simular): un paciente escribe por WhatsApp y se le da el primer horario libre */
  function simular() {
    const D = db();
    const cands = D.pacientes.filter(p => !D.citas.some(x => x.paciente === p.id && x.inicio >= U.inicioDia()));
    const p = cands[D.citas.length % cands.length];
    const dias = M.proximosLibres({ dur: 30, citas: D.citas }, 1);
    if (!dias.length) return null;
    return crear({ paciente: p.id, tipo: 'T1', inicio: dias[0].horas[0], estado: 'confirmada', origen: 'whatsapp' });
  }

  /* Caso quirúrgico activo del paciente (en espera o programado) */
  const casoActivo = pid => db().casos.find(k => k.paciente === pid && ['espera', 'programada'].includes(k.estado));

  /* ===== Detalle de cita ===== */
  function detalle(id) {
    const c = st().cita(id);
    const p = st().paciente(c.paciente), tp = st().tipo(c.tipo);
    const rol = LM.sesion.rol;
    const k = casoActivo(p.id);
    const nota = p.notas.slice().sort((a, b) => b.t - a.t)[0];
    const acc = [];
    if (rol === 'medico') {
      if (['confirmada', 'reservada', 'en_espera'].includes(c.estado) && U.esHoy(c.inicio)) acc.push(['atender', 'Atender', 'btn-primary', 'user']);
    } else {
      if (c.estado === 'reservada') acc.push(['confirmar', 'Confirmar', 'btn-dark', 'check']);
      if (['reservada', 'confirmada'].includes(c.estado)) {
        if (U.esHoy(c.inicio)) acc.push(['llego', 'Llegó', 'btn-primary', 'user']);
        acc.push(['mover', 'Cambiar hora', 'btn-line', 'swap']);
        if (c.inicio < Date.now()) acc.push(['novino', 'No vino', 'btn-line', 'x']);
        acc.push(['cancelar', 'Cancelar', 'btn-ghost', 'x']);
      }
      if (c.estado === 'atendida' && !c.venta && tp.precio > 0 && LM.puede('cobro')) acc.push(['cobrar', 'Cobrar', 'btn-primary', 'cash']);
    }
    if (c.venta) acc.push(['recibo', 'Ver recibo', 'btn-line', 'receipt']);
    const html = '<div class="panel-h">' + LM.illus('ficha', 44) + '<div style="flex:1;min-width:0"><span class="sub">' + U.fechaDia(c.inicio) + ' · ' + U.hora(c.inicio) + ' a ' + U.hora(c.inicio + c.dur * MIN) + '</span><h2>' + esc(p.nombre) + '</h2></div><button class="btn btn-ghost btn-icon" data-close aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<div class="panel-c"><div class="fila">' + estado(c) + '<span class="tag">' + esc(tp.nombre) + '</span><span class="tag">' + esc(ORIGEN[c.origen] || c.origen) + '</span>' + (c.recordado ? '<span class="tag tag-ok">' + icon('whatsapp') + 'Recordatorio enviado</span>' : '') + '</div>' +
      (p.alergias ? '<p class="alerta mal">' + icon('alert') + '<span><b>Alergia:</b> ' + esc(p.alergias) + '</span></p>' : '') +
      '<div class="dato-grid"><div class="dato"><span>DNI</span><b class="num">' + esc(p.dni) + '</b></div><div class="dato"><span>Celular</span><b class="num">' + esc(p.cel) + '</b></div><div class="dato"><span>Edad</span><b>' + p.edad + ' años</b></div><div class="dato"><span>Cobertura</span><b>' + esc(p.seguro) + '</b></div>' +
      '<div class="dato" style="grid-column:1/-1"><span>Antecedentes</span><b>' + esc(p.antecedentes) + '</b></div></div>' +
      (k ? '<section class="bloque"><h3>Cirugía indicada</h3><p>' + esc(st().proc(k.proc).nombre) + ' · ' + (k.estado === 'programada' ? 'programada' : 'en lista de espera') + (LM.puede('cirugias') ? ' · <a href="#/cirugias?caso=' + k.id + '">ver caso</a>' : '') + '</p></section>' : '') +
      (nota ? '<section class="bloque"><h3>Última nota</h3><p class="nota">' + esc(nota.texto) + ' <small class="muted">' + U.fechaDia(nota.t) + '</small></p></section>' : '') +
      '<p class="muted">Tarifa: ' + (tp.precio ? U.soles(tp.precio) : 'incluida en la cirugía') + '</p></div>' +
      (acc.length ? '<div class="panel-f">' + acc.map(a => '<button class="btn ' + a[2] + '" data-a="' + a[0] + '">' + icon(a[3]) + a[1] + '</button>').join('') + '</div>' : '');
    const pn = U.panel(html);
    pn.querySelectorAll('[data-a]').forEach(b => b.onclick = () => accion(c, b.dataset.a));
  }

  async function accion(c, a) {
    const p = st().paciente(c.paciente);
    if (a === 'confirmar') { c.recordado = c.recordado || Date.now(); cambiarEstado(c, 'confirmada', 'por WhatsApp (simulado)'); U.toast(U.nombreCorto(p.nombre) + ' confirmó su cita'); }
    if (a === 'llego') { cambiarEstado(c, 'en_espera'); U.toast(U.nombreCorto(p.nombre) + ' está en sala de espera. Ya aparece en la lista del doctor.'); }
    if (a === 'novino') { cambiarEstado(c, 'no_vino'); U.toast('Marcado como no vino. El horario quedó libre.', 'info'); }
    if (a === 'cancelar') {
      const r = await U.modal('Cancelar cita', '<p>Se libera el horario de las ' + U.hora(c.inicio) + ' del ' + U.fechaDia(c.inicio) + '.</p><label class="campo">Motivo<select name="m"><option>El paciente avisó que no puede</option><option>Reprogramará después</option><option>Error al agendar</option></select></label>', [['no', 'Volver', 'btn-line'], ['ok', 'Cancelar cita', 'btn-dark']]);
      if (r.v !== 'ok') return;
      cambiarEstado(c, 'cancelada', r.data.get('m')); U.toast('Cita cancelada');
    }
    if (a === 'mover') { U.cerrarPanel(); nueva({ mover: c }); return; }
    if (a === 'atender') { U.cerrarPanel(); LM.ir('consulta', { cita: c.id }); return; }
    if (a === 'cobrar') { U.cerrarPanel(); LM.ir('cobro', { cita: c.id }); return; }
    if (a === 'recibo') { LM.cobro.verVenta(c.venta); return; }
    LM.refrescar();
    detalle(c.id);
  }

  /* ===== Nueva cita (también sirve para cambiar de hora) ===== */
  function nueva(pre) {
    pre = pre || {};
    const D = db();
    const m = pre.mover;
    const s = { paciente: m ? m.paciente : pre.paciente || null, tipo: m ? m.tipo : pre.tipo || 'T1', dia: pre.dia || (m ? M.diaISO(m.inicio) : null), hora: pre.hora || null, origen: 'recepcion' };
    if (!s.dia || !M.atiende(s.dia)) { const p1 = M.proximosLibres({ dur: st().tipo(s.tipo).dur, citas: D.citas, excluir: m && m.id }, 1)[0]; s.dia = p1 ? p1.iso : M.diaISO(Date.now()); }
    const pn = U.panel('<div class="panel-h"><h2>' + (m ? 'Cambiar la hora de la cita' : 'Nueva cita') + '</h2><button class="btn btn-ghost btn-icon" data-close aria-label="Cerrar">' + icon('x') + '</button></div><div class="panel-c" id="nc"></div><div class="panel-f" id="nc-f"></div>');
    const cont = pn.querySelector('#nc'), pie = pn.querySelector('#nc-f');
    let q = '';
    function pintar() {
      const p = s.paciente ? st().paciente(s.paciente) : null;
      const tp = st().tipo(s.tipo);
      const hs = M.atiende(s.dia) ? st().libres(s.dia, tp.dur, m && m.id) : [];
      if (s.hora && !hs.includes(s.hora)) s.hora = null;
      const prox = M.proximosLibres({ dur: tp.dur, citas: D.citas, excluir: m && m.id }, 5);
      cont.innerHTML =
        '<section class="bloque"><h3>Paciente</h3>' + (p ? '<div class="cli-sel">' + U.avatar(p.nombre) + '<div><b>' + esc(p.nombre) + '</b><small>DNI ' + esc(p.dni) + ' · ' + esc(p.cel) + '</small></div>' + (m ? '' : '<button class="btn btn-ghost btn-sm" data-cambiar>Cambiar</button>') + '</div>' :
          '<label class="buscar">' + icon('search') + '<input data-q placeholder="Nombre, DNI o celular" value="' + esc(q) + '" aria-label="Buscar paciente"></label><div class="cli-res" data-res></div>') + '</section>' +
        '<section class="bloque"><h3>Tipo de cita</h3><div class="chips-w">' + D.tipos.map(t => '<button type="button" class="chip' + (s.tipo === t.id ? ' on' : '') + '" data-t="' + t.id + '" aria-pressed="' + (s.tipo === t.id) + '"' + (m ? ' disabled' : '') + '>' + esc(t.nombre) + ' <small>' + t.dur + '′</small></button>').join('') + '</div></section>' +
        '<section class="bloque"><h3>¿Qué día?</h3><div class="chips-w">' + prox.map(d => '<button type="button" class="chip' + (s.dia === d.iso ? ' on' : '') + '" data-dia="' + d.iso + '">' + esc(U.fechaDia(M.minDia(d.iso, 12))) + ' <small>' + d.horas.length + ' libres</small></button>').join('') + '</div>' +
        '<label class="campo campo-dia">Otro día<input type="date" data-k="dia" value="' + s.dia + '" min="' + M.diaISO(Date.now()) + '"></label>' +
        (!M.atiende(s.dia) ? '<p class="alerta">' + icon('alert') + '<span>Ese día no hay consulta. Atendemos de lunes a viernes por la tarde y sábados por la mañana.</span></p>' : '') + '</section>' +
        (M.atiende(s.dia) ? '<section class="bloque"><h3>Hora libre <small class="muted">· ' + U.fechaDia(M.minDia(s.dia, 12)) + '</small></h3>' + (hs.length ? '<div class="horas-l">' + hs.map(h => '<button type="button" class="chip' + (s.hora === h ? ' on' : '') + '" data-h="' + h + '">' + U.hora(h) + '</button>').join('') + '</div>' : '<p class="alerta">' + icon('alert') + '<span>Ya no hay ' + tp.dur + ' minutos libres ese día. Elige otro.</span></p>') + '</section>' : '') +
        (m ? '' : '<section class="bloque"><h3>¿Cómo llegó?</h3><select data-k="origen" aria-label="Cómo llegó"><option value="recepcion">En recepción</option><option value="whatsapp">WhatsApp</option><option value="telefono">Llamada</option></select></section>');
      const qi = cont.querySelector('[data-q]');
      if (qi) { qi.oninput = () => { q = qi.value; pintarRes(); }; pintarRes(); setTimeout(() => qi.focus(), 30); }
      const cb = cont.querySelector('[data-cambiar]'); if (cb) cb.onclick = () => { s.paciente = null; pintar(); };
      cont.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { s.tipo = b.dataset.t; pintar(); });
      cont.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => { s.dia = b.dataset.dia; s.hora = null; pintar(); });
      cont.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { s.hora = Number(b.dataset.h); pintar(); });
      cont.querySelectorAll('[data-k]').forEach(i => { if (i.dataset.k === 'origen') i.value = s.origen; i.onchange = () => { s[i.dataset.k] = i.value; if (i.dataset.k === 'dia') s.hora = null; pintar(); }; });
      pintarPie();
    }
    function pintarRes() {
      const res = cont.querySelector('[data-res]');
      const qq = norm(q);
      const rows = qq.length < 2 ? [] : D.pacientes.filter(p => norm(p.nombre + ' ' + p.dni + ' ' + p.cel).includes(qq)).slice(0, 6);
      res.innerHTML = rows.map(p => '<button type="button" class="cli-op" data-p="' + p.id + '">' + U.avatar(p.nombre) + '<span><b>' + esc(p.nombre) + '</b><small>DNI ' + esc(p.dni) + ' · ' + esc(p.cel) + '</small></span></button>').join('') +
        (qq.length >= 2 ? '<button type="button" class="btn btn-line btn-sm" data-nuevo>' + icon('plus') + 'Registrar paciente nuevo</button>' : '<p class="muted">Escribe al menos 2 letras o números.</p>');
      res.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { s.paciente = b.dataset.p; pintar(); });
      const nb = res.querySelector('[data-nuevo]');
      if (nb) nb.onclick = async () => {
        const p = await registrar(q);
        if (p) { s.paciente = p.id; pintar(); }
      };
    }
    function pintarPie() {
      const ok = s.paciente && s.hora;
      pie.innerHTML = '<span class="muted grow">' + (ok ? esc(U.fechaDia(s.hora) + ' ' + U.hora(s.hora) + ' · ' + st().tipo(s.tipo).nombre) : !s.paciente ? 'Falta elegir el paciente' : 'Falta elegir la hora') + '</span><button class="btn btn-primary" data-ok' + (ok ? '' : ' disabled') + '>' + icon('check') + (m ? 'Mover cita' : 'Agendar cita') + '</button>';
      pie.querySelector('[data-ok]').onclick = guardar;
    }
    function guardar() {
      const ch = M.choca(D.citas, s.hora, st().tipo(s.tipo).dur, m && m.id);
      if (ch) { U.toast('Ese horario se acaba de ocupar. Elige otro.', 'error'); pintar(); return; }
      if (m) {
        m.inicio = s.hora; m.estado = 'reservada'; delete m.recordado;
        st().log('Cambió la hora', st().paciente(m.paciente).nombre + ' → ' + U.fechaDia(s.hora) + ' ' + U.hora(s.hora)); st().save();
        U.cerrarPanel(); U.toast('Cita movida al ' + U.fechaDia(s.hora) + ' a las ' + U.hora(s.hora));
        semana = lunes(s.hora); LM.refrescar(); return;
      }
      const c = crear({ paciente: s.paciente, tipo: s.tipo, inicio: s.hora, origen: s.origen, estado: U.esHoy(s.hora) ? 'confirmada' : 'reservada' });
      U.cerrarPanel();
      U.toast('Cita agendada: ' + U.fechaDia(c.inicio) + ' ' + U.hora(c.inicio));
      semana = lunes(c.inicio);
      if (location.hash.startsWith('#/agenda')) LM.refrescar(); else LM.ir('agenda', { cita: c.id });
    }
    pintar();
  }

  /* Registrar paciente nuevo (lo usa la agenda y la web de recepción) */
  async function registrar(q) {
    const D = db();
    q = q || '';
    const r = await U.modal('Paciente nuevo', '<label class="campo">Nombres y apellidos<input name="n" required value="' + esc(/\d/.test(q) ? '' : q) + '"></label><div class="campos campos-sm"><label class="campo">DNI<input name="dni" inputmode="numeric" maxlength="8" required value="' + esc(/^\d{8}$/.test(q) ? q : '') + '"></label><label class="campo">Celular<input name="cel" inputmode="tel" maxlength="9" required value="' + esc(/^9\d{8}$/.test(q) ? q : '') + '"></label></div>', [['no', 'Cancelar', 'btn-line'], ['ok', 'Guardar', 'btn-primary']]);
    if (r.v !== 'ok') return null;
    const n = String(r.data.get('n') || '').trim(), dni = String(r.data.get('dni') || '').trim(), cel = String(r.data.get('cel') || '').trim();
    if (n.split(/\s+/).length < 2) { U.toast('Escribe nombres y apellidos.', 'error'); return null; }
    if (!/^\d{8}$/.test(dni)) { U.toast('El DNI debe tener 8 dígitos.', 'error'); return null; }
    if (!/^9\d{8}$/.test(cel)) { U.toast('El celular debe tener 9 dígitos y empezar con 9.', 'error'); return null; }
    const ya = D.pacientes.find(p => p.dni === dni);
    if (ya) { U.toast('Ese DNI ya es de ' + ya.nombre + '. Lo elegimos.', 'info'); return ya; }
    const p = { id: 'P' + String(st().nextId('paciente')).padStart(3, '0'), nombre: n, sexo: '', edad: '', dni, cel, seguro: 'Particular', antecedentes: 'Por registrar en la consulta', alergias: '', notas: [], desde: Date.now() };
    D.pacientes.push(p); st().log('Registró paciente', n); st().save();
    return p;
  }

  /* ===== Vista de la semana ===== */
  function render(el, params) {
    const D = db();
    const idCita = params.get('cita');
    if (idCita && st().cita(idCita)) semana = lunes(st().cita(idCita).inicio);
    if (params.get('dia')) semana = lunes(new Date(params.get('dia') + 'T12:00').getTime());
    const G = M.GRID;
    const medico = LM.sesion.rol === 'medico';
    el.innerHTML = '<div class="ag-bar"><div class="ag-nav"><button class="btn btn-line btn-icon" data-d="-1" aria-label="Semana anterior">' + icon('arrowL') + '</button><b class="ag-sem" data-sem></b><button class="btn btn-line btn-icon" data-d="1" aria-label="Semana siguiente">' + icon('arrowR') + '</button><button class="btn btn-ghost" data-hoy>Esta semana</button></div>' +
      '<div class="ag-ley"><span><i class="lg-t T1"></i>Nueva</span><span><i class="lg-t T2"></i>Control</span><span><i class="lg-t T3"></i>Postoperatorio</span><span><i class="lg-t cir"></i>Cirugía</span></div>' +
      (!medico ? '<button class="btn btn-primary" data-nueva>' + icon('plus') + 'Nueva cita</button>' : '') + '</div><div id="ag"></div>';
    const ag = el.querySelector('#ag');
    function pintar() {
      const dias = [0, 1, 2, 3, 4, 5].map(i => M.diaISO(new Date(semana + 'T12:00').getTime() + i * DIA));
      el.querySelector('[data-sem]').textContent = U.fecha(M.minDia(dias[0], 12)) + ' al ' + U.fecha(M.minDia(dias[5], 12));
      const totalMin = (G.hasta - G.desde) * 60;
      const y = (t) => { const d = new Date(t); return ((d.getHours() - G.desde) * 60 + d.getMinutes()) * PX; };
      const horas = [];
      for (let h = G.desde; h <= G.hasta; h++) horas.push('<span style="top:' + ((h - G.desde) * 60 * PX) + 'px">' + h + ':00</span>');
      const ahora = new Date();
      const hoy = M.diaISO(Date.now());
      const col = iso => {
        const citas = D.citas.filter(c => M.diaISO(c.inicio) === iso && c.estado !== 'cancelada');
        const cirs = st().cirugiasDe(iso);
        // Zonas sin atención (rayadas) y bloque de sala
        const abiertas = M.franjas(iso).map(f => f.slice());
        const sala = M.hayQuirofano(iso) ? [M.SALA.desde * 60, M.SALA.hasta * 60] : null;
        const usos = abiertas.concat(sala ? [sala] : []).sort((a, b) => a[0] - b[0]);
        const off = []; let cur = G.desde * 60;
        usos.forEach(([a, b]) => { if (a > cur) off.push([cur, a]); cur = Math.max(cur, b); });
        if (cur < G.hasta * 60) off.push([cur, G.hasta * 60]);
        const z = m => (m - G.desde * 60) * PX;
        const nCit = citas.filter(c => c.estado !== 'no_vino').length;
        const sub = !M.abierto(iso) ? (M.FERIADOS.includes(iso) ? 'Feriado' : 'Sin atención') : [nCit ? U.plural(nCit, 'cita') : '', cirs.length ? U.plural(cirs.length, 'cirugía') : ''].filter(Boolean).join(' · ') || 'Libre';
        return '<div class="ag-col' + (iso === hoy ? ' hoy' : '') + '" data-col="' + iso + '"><div class="ag-h"><b>' + esc(U.fechaDia(M.minDia(iso, 12))) + '</b><small>' + esc(sub) + '</small></div><div class="ag-body">' +
          off.map(o => '<i class="ag-off" style="top:' + z(o[0]) + 'px;height:' + (z(o[1]) - z(o[0])) + 'px"></i>').join('') +
          (sala ? '<i class="ag-sala" style="top:' + z(sala[0]) + 'px;height:' + (z(sala[1]) - z(sala[0])) + 'px"><span>Sala de operaciones</span></i>' : '') +
          (iso === hoy && ahora.getHours() >= G.desde && ahora.getHours() < G.hasta ? '<i class="ag-ahora" style="top:' + y(ahora) + 'px" aria-hidden="true"></i>' : '') +
          cirs.map(s => { const k = st().caso(s.caso), p = st().paciente(k.paciente); return '<button class="ag-cita ag-cir e-' + s.estado + '" data-cir="' + s.id + '" style="top:' + y(s.inicio) + 'px;height:' + (s.dur * PX - 3) + 'px"><b>' + U.hora(s.inicio) + ' ' + esc(U.nombreCorto(p.nombre)) + '</b><span>' + esc(st().proc(k.proc).nombre) + '</span>' + (s.estado === 'realizada' ? '<span class="est est-atendida">' + icon('check') + 'Realizada</span>' : '') + '</button>'; }).join('') +
          citas.map(c => { const p = st().paciente(c.paciente); return '<button class="ag-cita t-' + c.tipo + ' e-' + c.estado + (c.dur < 30 ? ' corta' : c.dur < 60 ? ' media' : '') + (idCita === c.id ? ' foco' : '') + '" data-id="' + c.id + '" style="top:' + y(c.inicio) + 'px;height:' + Math.max(16, c.dur * PX - 2) + 'px" title="' + esc(U.hora(c.inicio) + ' ' + p.nombre + ' · ' + st().tipo(c.tipo).nombre + ' · ' + ESTADOS[c.estado].txt) + '"><b>' + U.hora(c.inicio) + ' ' + esc(U.nombreCorto(p.nombre)) + '</b><span>' + esc(st().tipo(c.tipo).nombre) + '</span>' + estado(c) + '</button>'; }).join('') +
          '</div></div>';
      };
      ag.innerHTML = '<p class="muted ayuda">Consultas de lunes a viernes por la tarde y sábados por la mañana. Sala de operaciones martes y jueves por la mañana.' + (medico ? '' : ' Toca un espacio libre para agendar.') + '</p>' +
        '<div class="ag-wrap"><div class="ag-grid" style="--cols:6;--alto:' + (totalMin * PX) + 'px"><div class="ag-horas">' + horas.join('') + '</div>' + dias.map(col).join('') + '</div></div>';
      ag.querySelectorAll('[data-id]').forEach(b => b.onclick = ev => { ev.stopPropagation(); detalle(b.dataset.id); });
      ag.querySelectorAll('[data-cir]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const s = st().cirugia(b.dataset.cir); if (LM.puede('cirugias')) LM.cirugias.caso(s.caso); else U.toast('Cirugía en ' + s.lugar, 'info'); });
      if (!medico) ag.querySelectorAll('.ag-body').forEach(b => b.onclick = ev => {
        if (ev.target.closest('.ag-cita')) return;
        const iso = b.parentElement.dataset.col;
        const min = G.desde * 60 + Math.floor((ev.clientY - b.getBoundingClientRect().top) / PX / 15) * 15;
        const fr = M.franjas(iso).find(f => min >= f[0] && min < f[1]);
        if (!fr) { if (M.hayQuirofano(iso) && min < M.SALA.hasta * 60 && LM.puede('programacion')) LM.ir('programacion', { dia: iso }); else U.toast('En ese horario no hay consulta.', 'info'); return; }
        const ini = M.minDia(iso, Math.floor(min / 60), min % 60);
        nueva({ dia: iso, hora: ini });
      });
      const w = ag.querySelector('.ag-wrap');
      if (semana === lunes(Date.now())) w.scrollTop = Math.max(0, ((Math.max(G.desde, ahora.getHours()) - G.desde) * 60 - 60) * PX);
      else w.scrollTop = (12 - G.desde) * 60 * PX;
      if (idCita && st().cita(idCita)) { const c = st().cita(idCita); w.scrollTop = Math.max(0, y(c.inicio) - 120); }
    }
    function mover(n) { semana = M.diaISO(new Date(semana + 'T12:00').getTime() + n * 7 * DIA); pintar(); }
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => mover(Number(b.dataset.d)));
    el.querySelector('[data-hoy]').onclick = () => { semana = lunes(Date.now()); pintar(); };
    const nb = el.querySelector('[data-nueva]'); if (nb) nb.onclick = () => nueva({});
    el.tabIndex = -1;
    el.onkeydown = e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'ArrowLeft') mover(-1); if (e.key === 'ArrowRight') mover(1); };
    pintar();
    if (idCita && st().cita(idCita)) detalle(idCita);
    if (params.get('nueva') === '1') {
      const p = params.get('ejemplo') ? db().pacientes.find(x => !db().citas.some(c => c.paciente === x.id && c.inicio > Date.now())) : null;
      nueva(p ? { paciente: p.id, tipo: 'T1' } : {});
    }
  }

  LM.agenda = { crear, detalle, nueva, simular, estado, ESTADOS, cambiarEstado, registrar, casoActivo };
  LM.vistas.agenda = { titulo: 'Agenda', icono: 'calendar', modulo: 'agenda', badge: () => db().citas.filter(c => c.estado === 'en_espera').length, render };
})();
