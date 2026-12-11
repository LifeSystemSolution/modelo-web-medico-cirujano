/* Página de planes: simulador de prioridad quirúrgica (mismo motor y misma lista de espera de ejemplo del sistema), planes, "arma tu plan", calculadora y accesos */
(function () {
  const LM = (window.LM = window.LM || {});
  const U = LM.ui, esc = U.esc, icon = LM.icon, M = LM.motor, P = LM.planes;
  const WA = P.WHATSAPP;
  const wa = txt => 'https://wa.me/' + WA + '?text=' + encodeURIComponent(txt);

  function tema(t) {
    try { if (t) localStorage.setItem('lifemed-tema', t); } catch (e) { /* */ }
    let v = 'light';
    try { v = localStorage.getItem('lifemed-tema') || 'light'; } catch (e) { /* */ }
    document.documentElement.dataset.theme = v;
    const b = document.getElementById('btn-tema');
    b.innerHTML = icon(v === 'dark' ? 'sun' : 'moon');
    b.setAttribute('aria-label', v === 'dark' ? 'Usar modo claro' : 'Usar modo oscuro');
  }

  /* ===== Simulador: prioridad de un paciente nuevo frente a la lista de espera de ejemplo ===== */
  function widget() {
    LM.store.init();
    const D = LM.store.db;
    const el = document.getElementById('widget');
    const ahora = Date.now();
    const s = { proc: 'Q02', dias: 120, eva: 4, comp: false, hechos: { lab: true, riesgo: true, imagen: true, consent: false, pago: false } };
    el.innerHTML = '<div class="w-h"><h2>Pruebe la prioridad</h2><p class="muted">Un paciente nuevo entra a la lista quirúrgica de un consultorio de ejemplo. Mueva los datos y vea dónde queda.</p></div>' +
      '<div class="w-c"><label class="campo">Cirugía indicada<select data-w="proc">' + D.procs.map(p => '<option value="' + p.id + '"' + (p.id === s.proc ? ' selected' : '') + '>' + esc(p.nombre) + ' · plazo ' + p.plazo + ' d</option>').join('') + '</select></label>' +
      '<label class="campo">Días esperando <output data-o="dias"></output><input type="range" min="0" max="240" step="5" value="' + s.dias + '" data-w="dias"></label>' +
      '<label class="campo">Dolor o molestias <output data-o="eva"></output><input type="range" min="0" max="10" step="1" value="' + s.eva + '" data-w="eva"></label>' +
      '<label class="l-chk"><input type="checkbox" data-w="comp"> Tuvo una complicación (atascamiento, pancreatitis, sangrado)</label>' +
      '<fieldset class="l-pre"><legend>Preoperatorio listo</legend>' + M.PREOP.map(i => '<label class="l-chk"><input type="checkbox" data-pre="' + i.clave + '"' + (s.hechos[i.clave] ? ' checked' : '') + '> ' + esc(i.nombre) + '</label>').join('') + '</fieldset></div>' +
      '<div class="w-res" data-res></div>';
    function pintar() {
      const proc = LM.store.proc(s.proc);
      const caso = { indicada: ahora - s.dias * M.DIA, eva: s.eva, complicacion: s.comp ? 'Tuvo una complicación' : '', preop: {} };
      Object.keys(s.hechos).forEach(k => { if (s.hechos[k]) caso.preop[k] = ahora - 3 * M.DIA; });
      const r = M.prioridad(caso, proc, D.ajustes.pesos, ahora, D.ajustes.vigencia);
      const lista = LM.store.espera(D.ajustes.pesos);
      const puesto = lista.filter(x => x.prio.puntaje > r.puntaje).length + 1;
      el.querySelector('[data-o=dias]').textContent = U.plural(s.dias, 'día');
      el.querySelector('[data-o=eva]').textContent = s.eva + '/10';
      el.querySelector('[data-res]').innerHTML = U.medidor(r) +
        '<p class="l-puesto"><b>Puesto ' + puesto + ' de ' + (lista.length + 1) + '</b> en la lista de espera de ejemplo.</p>' +
        '<p class="accion">' + icon(r.listo ? 'check' : 'alert') + '<span>' + esc(r.accion) + '</span></p>';
    }
    el.querySelectorAll('[data-w]').forEach(i => i.oninput = () => { s[i.dataset.w] = i.type === 'range' ? Number(i.value) : i.type === 'checkbox' ? i.checked : i.value; pintar(); });
    el.querySelectorAll('[data-pre]').forEach(i => i.onchange = () => { s.hechos[i.dataset.pre] = i.checked; pintar(); });
    pintar();
  }

  /* ===== Planes ===== */
  function planes() {
    const el = document.getElementById('planes-lista');
    const orden = ['basico', 'control', 'completo'];
    el.innerHTML = orden.map((k, i) => {
      const p = P.PLANES[k];
      const nuevos = i === 0 ? p.mods : p.mods.filter(m => !P.PLANES[orden[i - 1]].mods.includes(m));
      return '<article class="l-plan' + (k === 'control' ? ' l-plan-dest' : '') + '"><h3>' + esc(p.nombre) + '</h3><p class="l-plan-para">' + esc(p.para) + '</p>' +
        '<ul>' + (i ? '<li class="mas">' + icon('check') + 'Todo lo del plan ' + esc(P.PLANES[orden[i - 1]].nombre) + '</li>' : '') + nuevos.map(m => '<li>' + icon('check') + '<span><b>' + esc(P.MODULOS[m].nombre) + '</b><small>' + esc(P.MODULOS[m].desc) + '</small></span></li>').join('') + '</ul>' +
        '<div class="l-plan-acc"><a class="btn ' + (k === 'control' ? 'btn-primary' : 'btn-dark') + '" href="app.html?plan=' + k + '">Probar ' + esc(p.nombre) + '</a><a class="btn btn-ghost" target="_blank" rel="noopener" href="' + wa('Hola, quiero cotizar el sistema LifeMed plan ' + p.nombre + ' para mi consultorio.') + '">Cotizar</a></div></article>';
    }).join('');

    const arma = document.getElementById('arma');
    const sel = new Set(P.PLANES.basico.mods);
    const nFijos = Object.keys(P.MODULOS).filter(m => P.MODULOS[m].fijo).length;
    arma.innerHTML = '<div class="l-arma-h"><h3>Arme su plan</h3><p class="muted">Marque solo los módulos que necesita. Los ' + nFijos + ' primeros vienen siempre.</p></div><div class="l-mods">' +
      Object.keys(P.MODULOS).map(m => '<label class="l-mod' + (P.MODULOS[m].fijo ? ' fijo' : '') + '"><input type="checkbox" value="' + m + '"' + (sel.has(m) ? ' checked' : '') + (P.MODULOS[m].fijo ? ' disabled' : '') + '><span><b>' + esc(P.MODULOS[m].nombre) + '</b><small>' + esc(P.MODULOS[m].desc) + '</small></span></label>').join('') +
      '</div><div class="l-arma-f"><span data-n class="num"></span><a class="btn btn-primary" data-probar>Probar mi plan</a><a class="btn btn-line" data-wa target="_blank" rel="noopener">' + icon('whatsapp') + 'Cotizar este plan</a></div>';
    function act() {
      const mods = [...arma.querySelectorAll('input:checked')].map(i => i.value);
      arma.querySelector('[data-n]').textContent = U.plural(mods.length, 'módulo') + ' elegidos';
      arma.querySelector('[data-probar]').href = 'app.html?plan=custom&mods=' + mods.join(',');
      arma.querySelector('[data-wa]').href = wa('Hola, quiero cotizar el sistema LifeMed con estos módulos: ' + mods.map(m => P.MODULOS[m].nombre).join(', ') + '.');
    }
    arma.querySelectorAll('input').forEach(i => i.onchange = act);
    act();
  }

  /* ===== Calculadora (estimación con supuestos a la vista) ===== */
  function calc() {
    const el = document.getElementById('calc');
    const res = document.getElementById('calc-res');
    const C = [
      ['citas', 'Consultas al mes', 200, 10, 5000, 10, ''],
      ['nv', 'De cada 100 citas, cuántas no vienen', 12, 0, 50, 1, '%'],
      ['valor', 'Valor promedio de la consulta', 150, 10, 2000, 10, 'S/'],
      ['rec', 'Inasistencias que se evitan con recordatorio', 40, 0, 90, 5, '%'],
      ['cir', 'Cirugías al mes', 8, 0, 200, 1, ''],
      ['caen', 'De cada 100 cirugías, cuántas se reprograman por preoperatorio incompleto', 10, 0, 50, 1, '%'],
      ['hon', 'Honorario promedio por cirugía', 3000, 100, 50000, 100, 'S/']
    ];
    el.innerHTML = C.map(c => '<label class="campo">' + c[1] + '<span class="l-in"><input type="number" min="' + c[3] + '" max="' + c[4] + '" step="' + c[5] + '" value="' + c[2] + '" data-c="' + c[0] + '" inputmode="decimal"><em>' + c[6] + '</em></span></label>').join('');
    function pintar() {
      const v = {};
      el.querySelectorAll('[data-c]').forEach(i => { v[i.dataset.c] = Math.max(0, Number(i.value) || 0); });
      const noVienen = v.citas * v.nv / 100;
      const evitadas = noVienen * v.rec / 100;
      const caen = v.cir * v.caen / 100;
      const consultas = evitadas * v.valor;
      const cirugias = caen * v.hon;
      res.innerHTML = '<p class="muted">Estimación mensual</p><p class="l-big num">' + U.soles(consultas + cirugias, 0) + '</p><p>al mes en consultas perdidas y en honorarios de cirugías que se mueven de fecha.</p>' +
        '<p class="formula">Consultas: ' + U.num(v.citas) + ' × ' + v.nv + '% no vienen × ' + v.rec + '% evitadas = ' + Math.round(evitadas) + ' citas × S/ ' + v.valor + ' = ' + U.soles(consultas, 0) + '<br>Cirugías: ' + v.cir + ' × ' + v.caen + '% = ' + caen.toFixed(1) + ' cirugías que se mueven × S/ ' + U.num(v.hon) + ' = ' + U.soles(cirugias, 0) + '</p>' +
        '<p class="muted l-sup">Supuestos: los pone usted. Una cirugía reprogramada no siempre se pierde, pero deja el bloque de sala sin usar ese día. El resultado depende de enviar los recordatorios y revisar el checklist; los porcentajes son un punto de partida, no una promesa.</p>';
    }
    el.querySelectorAll('[data-c]').forEach(i => i.oninput = pintar);
    pintar();
  }

  /* ===== Probar por rol ===== */
  function probar() {
    const sel = document.getElementById('plan-sel');
    const roles = document.getElementById('roles');
    let plan = 'completo';
    const R = [
      ['recepcion', 'Recepción', 'Lucía agenda las consultas, marca la llegada y cobra con recibo.', 'ficha', () => 'agenda'],
      ['medico', 'Médico', 'El Dr. Vidal atiende, anota la consulta e indica la cirugía. Ve su lista quirúrgica.', 'estetoscopio', () => 'consulta'],
      ['admin', 'Administración', 'Patricia arma la sala, envía presupuestos y ve ingresos y lista de espera.', 'quirofano', k => (P.PLANES[k].mods.includes('tablero') ? 'tablero' : 'agenda')]
    ];
    sel.innerHTML = ['basico', 'control', 'completo'].map(k => '<button type="button" data-p="' + k + '">Plan ' + P.PLANES[k].nombre + '</button>').join('');
    function pintar() {
      sel.querySelectorAll('[data-p]').forEach(b => { b.classList.toggle('on', b.dataset.p === plan); b.setAttribute('aria-pressed', b.dataset.p === plan); });
      roles.innerHTML = R.map(r => '<a class="l-rol" href="app.html?plan=' + plan + '&demo=' + r[0] + '#/' + r[4](plan) + '">' + LM.illus(r[3], 56) + '<span><b>' + r[1] + '</b><small>' + r[2] + '</small></span>' + icon('arrowR') + '</a>').join('');
    }
    sel.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { plan = b.dataset.p; pintar(); });
    pintar();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('l-logo').innerHTML = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--brand)"/><path d="M5 17h5.5l2.5-6 4 11 3-8 1.5 3H27" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><span class="logo-t oscuro">Life<b>Med</b></span>';
    tema();
    document.getElementById('btn-tema').onclick = () => tema(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    document.getElementById('wa-cierre').href = wa('Hola, vi el demo de LifeMed y quiero verlo con la lista de espera de mi consultorio.');
    widget(); planes(); calc(); probar();
  });
})();
