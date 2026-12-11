/* Cobro de consultas con recibo por honorarios (simulado) y tarifas */
(function () {
  const LM = (window.LM = window.LM || {});
  const U = LM.ui, esc = U.esc, icon = LM.icon;
  const db = () => LM.store.db;
  const st = () => LM.store;
  const MEDIOS = ['Yape', 'Efectivo', 'Tarjeta', 'Plin', 'Transferencia'];

  function reciboHTML(v) {
    const E = db().empresa, p = v.paciente ? st().paciente(v.paciente) : null;
    return '<div class="doc"><h1>Recibo por honorarios electrónico</h1><p><b>' + esc(v.serie + '-' + v.num) + '</b> · ' + U.fechaLarga(v.t) + ' ' + U.hora(v.t) + '</p><p>' + esc(E.razon) + ' · RUC ' + esc(E.ruc) + ' (ficticio)<br>' + esc(E.direccion) + '</p><hr>' +
      (p ? '<p><b>Recibí de:</b> ' + esc(p.nombre) + ' · DNI ' + esc(p.dni) + '</p>' : '') +
      '<table class="doc-t"><tbody>' + v.lineas.map(l => '<tr><td>' + esc(l.concepto) + '</td><td class="r">' + U.soles(l.monto) + '</td></tr>').join('') + '</tbody><tfoot><tr><td><b>Total</b></td><td class="r"><b>' + U.soles(v.total) + '</b></td></tr></tfoot></table>' +
      '<p>Medio de pago: ' + esc(v.medio) + '</p><p><small>Documento de demostración: el envío a SUNAT es simulado. Montos de honorarios por debajo del límite no llevan retención.</small></p></div>';
  }
  function verVenta(id) {
    const v = st().venta(id);
    const pn = U.panel('<div class="panel-h"><h2>Recibo ' + esc(v.serie + '-' + v.num) + '</h2><button class="btn btn-ghost btn-icon" data-close aria-label="Cerrar">' + icon('x') + '</button></div><div class="panel-c">' + reciboHTML(v) + '</div><div class="panel-f"><button class="btn btn-primary" data-print>' + icon('print') + 'Imprimir</button></div>');
    pn.querySelector('[data-print]').onclick = () => U.imprimir(reciboHTML(v));
  }

  function render(el, params) {
    const D = db();
    const cita = params.get('cita') ? st().cita(params.get('cita')) : null;
    const porCobrar = st().porCobrar().sort((a, b) => (b.atendida || 0) - (a.atendida || 0));
    const s = { lineas: [], paciente: cita ? cita.paciente : null, desc: 0, medio: 'Yape', cita: cita && !cita.venta ? cita : null };
    if (s.cita) { const tp = st().tipo(cita.tipo); s.lineas.push({ concepto: tp.nombre, monto: tp.precio }); }
    const hoyCob = D.ventas.filter(v => U.esHoy(v.t) && !v.anulada);
    el.innerHTML = '<div class="cob">' +
      '<section class="cob-izq"><h2 class="h-sec">Por cobrar</h2>' + (porCobrar.length ? '<div class="cob-lista">' + porCobrar.map(c => '<a class="cob-cita' + (s.cita && s.cita.id === c.id ? ' on' : '') + '" href="#/cobro?cita=' + c.id + '"><b>' + esc(st().paciente(c.paciente).nombre) + '</b><span>' + esc(st().tipo(c.tipo).nombre) + ' · ' + U.hora(c.inicio) + '</span><em>' + U.soles(st().tipo(c.tipo).precio, 0) + '</em></a>').join('') + '</div>'
        : U.vacio('check', 'No hay consultas por cobrar', 'Cuando el doctor termine una consulta, aparecerá aquí.')) +
      '<h2 class="h-sec">Cobro sin cita</h2><p class="muted">Para un procedimiento o una lectura de resultados que no estaba agendada.</p><div class="cob-prods">' + D.tipos.filter(t => t.precio > 0).map(t => '<button type="button" class="cob-prod" data-t="' + t.id + '">' + LM.illus('ficha', 32) + '<span><b>' + esc(t.nombre) + '</b><small>' + U.soles(t.precio) + '</small></span></button>').join('') + '</div>' +
      (hoyCob.length ? '<h2 class="h-sec">Cobrado hoy</h2><ul class="desglose">' + hoyCob.slice().reverse().map(v => '<li><span>' + esc(v.serie + '-' + v.num) + ' · ' + esc(v.paciente ? U.nombreCorto(st().paciente(v.paciente).nombre) : 'Sin paciente') + '<small>' + U.hora(v.t) + ' · ' + esc(v.medio) + '</small></span><b class="num">' + U.soles(v.total) + '</b></li>').join('') + '</ul>' : '') + '</section>' +
      '<aside class="cob-der caja caja-p" id="cuenta"></aside></div>';
    const cuenta = el.querySelector('#cuenta');
    if (cita && cita.venta) { cuenta.innerHTML = '<h2>Ya cobrada</h2><p class="muted">Esta consulta se cobró con el recibo ' + esc(st().venta(cita.venta).serie + '-' + st().venta(cita.venta).num) + '.</p><button class="btn btn-line" data-v>' + icon('receipt') + 'Ver recibo</button>'; cuenta.querySelector('[data-v]').onclick = () => verVenta(cita.venta); return; }
    function pintar() {
      const sub = s.lineas.reduce((a, l) => a + l.monto, 0);
      const total = Math.max(0, sub - s.desc);
      const p = s.paciente ? st().paciente(s.paciente) : null;
      if (!s.lineas.length) { cuenta.innerHTML = '<h2>Cuenta</h2>' + U.vacio('receipt', 'Elige qué cobrar', 'Toca un paciente de "Por cobrar" o un concepto de "Cobro sin cita".'); return; }
      cuenta.innerHTML = '<h2>Cuenta' + (p ? ' de ' + esc(U.nombreCorto(p.nombre)) : '') + '</h2>' +
        (!p ? '<label class="campo">Paciente (DNI)<input data-dni inputmode="numeric" maxlength="8" placeholder="DNI del paciente"></label>' : '') +
        '<ul class="car-items">' + s.lineas.map((l, i) => '<li><div><b>' + esc(l.concepto) + '</b></div><b class="num">' + U.soles(l.monto) + '</b>' + (s.cita && i === 0 ? '' : '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-q="' + i + '" aria-label="Quitar">' + icon('x') + '</button>') + '</li>').join('') + '</ul>' +
        '<label class="campo">Descuento (S/)<input type="number" min="0" step="10" data-desc value="' + (s.desc || '') + '" placeholder="0"></label>' +
        '<dl class="car-tot"><dt>Subtotal</dt><dd class="num">' + U.soles(sub) + '</dd>' + (s.desc ? '<dt>Descuento</dt><dd class="num">−' + U.soles(s.desc) + '</dd>' : '') + '<dt class="t">Total</dt><dd class="t num">' + U.soles(total) + '</dd></dl>' +
        '<div class="medios" role="radiogroup" aria-label="Medio de pago">' + MEDIOS.map(m => '<button type="button" data-medio="' + m + '"' + (s.medio === m ? ' class="on"' : '') + '>' + m + '</button>').join('') + '</div>' +
        '<button class="btn btn-primary btn-lg car-ok" data-ok>' + icon('check') + 'Cobrar ' + U.soles(total) + '</button><p class="muted res-nota">Se emite recibo por honorarios electrónico (simulado).</p>';
      cuenta.querySelector('[data-desc]').onchange = e => { const d = Math.max(0, Number(e.target.value) || 0); if (d > sub) U.toast('El descuento no puede ser mayor que el subtotal.', 'error'); else s.desc = d; pintar(); };
      cuenta.querySelectorAll('[data-medio]').forEach(b => b.onclick = () => { s.medio = b.dataset.medio; pintar(); });
      cuenta.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { s.lineas.splice(Number(b.dataset.q), 1); pintar(); });
      const dn = cuenta.querySelector('[data-dni]');
      if (dn) dn.onchange = () => { const x = D.pacientes.find(y => y.dni === dn.value.trim()); if (x) { s.paciente = x.id; pintar(); } else U.toast('No hay un paciente con ese DNI. Regístralo en Pacientes.', 'error'); };
      cuenta.querySelector('[data-ok]').onclick = cobrar;
    }
    function cobrar() {
      if (!s.paciente) { U.toast('Indica el DNI del paciente para emitir el recibo.', 'error'); return; }
      const sub = s.lineas.reduce((a, l) => a + l.monto, 0);
      const lineas = s.lineas.map(l => Object.assign({}, l));
      if (s.desc) lineas.push({ concepto: 'Descuento', monto: -s.desc });
      const v = { id: 'V' + st().nextId('venta'), t: Date.now(), paciente: s.paciente, cita: s.cita ? s.cita.id : null, lineas, total: Math.max(0, sub - s.desc), medio: s.medio, serie: 'E001', num: st().nextId('recibo'), tipo: 'consulta', por: LM.sesion.personaId };
      D.ventas.push(v);
      if (s.cita) s.cita.venta = v.id;
      st().log('Cobró', 'E001-' + v.num + ' · ' + U.soles(v.total) + ' · ' + v.medio);
      st().save();
      LM.refrescarNav();
      el.querySelectorAll('.cob-cita.on').forEach(a => a.remove());
      cuenta.innerHTML = '<div class="listo">' + LM.illus('cobro', 64) + '<h2>Recibo E001-' + v.num + '</h2><p class="num">' + U.soles(v.total) + ' · ' + esc(v.medio) + '</p><div class="fila"><button class="btn btn-primary" data-print>' + icon('print') + 'Imprimir recibo</button><a class="btn btn-line" href="#/cobro">Cobrar otro</a></div>' +
        (!db().cajaHoy && v.medio === 'Efectivo' ? '<p class="alerta">' + icon('alert') + '<span>La caja de hoy no está abierta. <a href="#/caja">Ábrela</a> para cuadrar el efectivo.</span></p>' : '') + '</div>';
      cuenta.querySelector('[data-print]').onclick = () => U.imprimir(reciboHTML(v));
    }
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = st().tipo(b.dataset.t); s.lineas.push({ concepto: t.nombre, monto: t.precio }); pintar(); });
    pintar();
  }

  /* ===== Tarifas ===== */
  function renderTarifas(el) {
    const D = db();
    const edita = LM.sesion.rol === 'admin';
    el.innerHTML = '<section class="sec"><div class="sec-h"><h2>Consultas</h2><p>' + (edita ? 'Cambia el precio y guarda.' : 'Solo administración cambia las tarifas.') + '</p></div><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Tipo</th><th class="r">Duración</th><th class="r">Precio</th></tr></thead><tbody>' +
      D.tipos.map(t => '<tr><td>' + esc(t.nombre) + '</td><td class="r num">' + t.dur + ' min</td><td class="r">' + (edita ? '<input class="in-num" type="number" min="0" step="10" data-t="' + t.id + '" value="' + t.precio + '" aria-label="Precio de ' + esc(t.nombre) + '">' : '<span class="num">' + (t.precio ? U.soles(t.precio, 0) : 'Incluido') + '</span>') + '</td></tr>').join('') + '</tbody></table></div></section>' +
      '<section class="sec"><div class="sec-h"><h2>Cirugías</h2><p>Honorarios del cirujano, estimado de clínica y plazo recomendado para operar.</p></div><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Procedimiento</th><th>Tipo</th><th class="r">Duración</th><th class="r">Honorarios</th><th class="r hide-m">Clínica (estimado)</th><th class="r hide-m">Plazo</th></tr></thead><tbody>' +
      D.procs.map(x => '<tr><td>' + esc(x.nombre) + '</td><td>' + esc(LM.motor.CATS[x.cat].txt) + '</td><td class="r num">' + x.dur + ' min</td><td class="r">' + (edita ? '<input class="in-num" type="number" min="0" step="100" data-h="' + x.id + '" value="' + x.hon + '" aria-label="Honorarios de ' + esc(x.nombre) + '">' : '<span class="num">' + U.soles(x.hon, 0) + '</span>') + '</td><td class="r num hide-m">' + U.soles(x.clinica, 0) + '</td><td class="r num hide-m">' + x.plazo + ' días</td></tr>').join('') + '</tbody></table></div></section>' +
      (edita ? '<button class="btn btn-primary" data-g>' + icon('check') + 'Guardar tarifas</button>' : '');
    const g = el.querySelector('[data-g]');
    if (g) g.onclick = () => {
      const c = [];
      el.querySelectorAll('[data-t]').forEach(i => { const t = st().tipo(i.dataset.t), v = Math.max(0, Number(i.value) || 0); if (v !== t.precio) { c.push(t.nombre + ': ' + t.precio + ' → ' + v); t.precio = v; } });
      el.querySelectorAll('[data-h]').forEach(i => { const x = st().proc(i.dataset.h), v = Math.max(0, Number(i.value) || 0); if (v !== x.hon) { c.push(x.nombre + ': ' + x.hon + ' → ' + v); x.hon = v; } });
      if (!c.length) return U.toast('No hay cambios que guardar', 'info');
      st().log('Cambió tarifas', c.join(' · ')); st().save(); U.toast('Tarifas guardadas');
    };
  }

  LM.cobro = { verVenta, reciboHTML };
  LM.vistas.cobro = { titulo: 'Cobro', icono: 'cash', modulo: 'cobro', badge: () => st().porCobrar().length, render };
  LM.vistas.tarifas = { titulo: 'Tarifas', icono: 'receipt', modulo: 'tarifas', render: renderTarifas };
})();
