/* Arranque: plan (?plan=), rol (?demo=recepcion|medico|admin), navegación por hash, tema y atajos */
(function () {
  const LM = (window.LM = window.LM || {});
  LM.vistas = LM.vistas || {};
  const esc = LM.ui.esc, icon = LM.icon;

  const ROLES = {
    recepcion: { persona: 'U1', etiqueta: 'Recepción', desc: 'Lucía agenda las consultas, recibe a los pacientes, cobra y confirma las citas de mañana.', ill: 'agenda', nav: ['agenda', 'cobro', 'pacientes', 'recordatorios', 'caja', 'tarifas'], inicio: 'agenda' },
    medico: { persona: 'U2', etiqueta: 'Médico', desc: 'El Dr. Vidal atiende su consulta, indica cirugías y ordena su lista quirúrgica por prioridad.', ill: 'estetoscopio', nav: ['consulta', 'cirugias', 'programacion', 'agenda', 'pacientes'], inicio: 'consulta' },
    admin: { persona: 'U3', etiqueta: 'Administración', desc: 'Patricia programa la sala, arma los presupuestos y ve ingresos, lista de espera y caja.', ill: 'quirofano', nav: ['tablero', 'cirugias', 'programacion', 'agenda', 'reportes', 'pacientes', 'recordatorios', 'cobro', 'caja', 'tarifas', 'ajustes'], inicio: 'tablero' }
  };
  LM.ROLES = ROLES;
  LM.plan = LM.planes.planActual();

  const modDe = v => (LM.vistas[v] && LM.vistas[v].modulo) || null;
  const habilitada = v => { const m = modDe(v); return !m || LM.plan.mods.includes(m); };
  LM.tieneModulo = m => LM.plan.mods.includes(m);
  const puede = v => LM.sesion && ROLES[LM.sesion.rol].nav.includes(v);
  LM.puede = v => puede(v) && habilitada(v);

  function tema(t) {
    try { if (t) localStorage.setItem('lifemed-tema', t); } catch (e) { /* sin almacenamiento */ }
    let v = 'light';
    try { v = localStorage.getItem('lifemed-tema') || 'light'; } catch (e) { /* claro por defecto */ }
    document.documentElement.dataset.theme = v;
    const b = document.getElementById('btn-tema');
    if (b) { b.innerHTML = icon(v === 'dark' ? 'sun' : 'moon'); b.setAttribute('aria-label', v === 'dark' ? 'Usar modo claro' : 'Usar modo oscuro'); }
  }

  function rolInicial() {
    const q = new URLSearchParams(location.search).get('demo');
    if (q && ROLES[q]) { try { sessionStorage.setItem('lifemed-rol', q); } catch (e) { /* */ } return q; }
    try { return sessionStorage.getItem('lifemed-rol'); } catch (e) { return null; }
  }
  const rolDisponible = rol => !ROLES[rol].requiere || LM.tieneModulo(ROLES[rol].requiere);

  function iniciarSesion(rol) {
    const p = LM.store.persona(ROLES[rol].persona);
    LM.sesion = { rol, personaId: p.id, nombre: p.nombre, cargo: p.cargo, agencia: p.agencia, persona: p };
    document.body.dataset.rol = rol;
  }

  function itemNav(v, tab) {
    const def = LM.vistas[v];
    if (!def) return '';
    const bloq = !habilitada(v);
    const badge = !bloq && def.badge ? def.badge() : 0;
    const txt = tab ? (def.corto || def.menu || def.titulo) : (def.menu || def.titulo);
    return '<a href="#/' + v + '" data-v="' + v + '"' + (bloq ? ' class="bloq" title="Disponible en el plan ' + esc(LM.planes.planDe(def.modulo).nombre) + '"' : '') + '>' + icon(def.icono) + '<span>' + esc(txt) + '</span>' +
      (bloq ? icon('lock', 'ic-lock') : badge ? '<em class="num">' + badge + '</em>' : '') + '</a>';
  }

  function pintarNav() {
    const r = ROLES[LM.sesion.rol];
    document.getElementById('nav').innerHTML = r.nav.map(v => itemNav(v)).join('');
    const prim = r.nav.filter(habilitada).slice(0, r.nav.length <= 3 ? 3 : 4);
    const tb = document.getElementById('tabbar');
    tb.innerHTML = prim.map(v => itemNav(v, true)).join('') + (r.nav.length > prim.length ? '<button type="button" id="tab-mas">' + icon('menu') + '<span>Más</span></button>' : '');
    const mas = document.getElementById('tab-mas');
    if (mas) mas.onclick = abrirMas;
    const u = LM.sesion;
    document.getElementById('side-user').innerHTML = LM.ui.avatar(u.nombre) + '<div><b>' + esc(LM.ui.nombreCorto(u.nombre)) + '</b><span>' + esc(u.cargo) + '</span></div>';
    document.getElementById('btn-sim').hidden = u.rol === 'medico';
    const plan = document.getElementById('plan-pill');
    plan.innerHTML = icon('box') + '<span>Plan ' + esc(LM.plan.nombre) + '</span>';
  }

  function abrirMas() {
    const r = ROLES[LM.sesion.rol];
    const p = LM.ui.panel('<div class="panel-h"><h2>Menú</h2><button class="btn btn-ghost btn-icon" data-close aria-label="Cerrar">' + icon('x') + '</button></div><div class="panel-c mas-menu">' +
      r.nav.map(v => { const d = LM.vistas[v]; return '<a href="#/' + v + '" data-close>' + icon(d.icono) + esc(d.menu || d.titulo) + (habilitada(v) ? '' : icon('lock', 'ic-lock')) + '</a>'; }).join('') +
      '<hr><a href="#" data-cambiar data-close>' + icon('swap') + 'Cambiar de rol</a><a href="web.html">' + icon('globe') + 'Ver la web de la empresa</a><a href="index.html#planes">' + icon('box') + 'Ver los planes</a></div>');
    p.querySelector('[data-cambiar]').onclick = e => { e.preventDefault(); salir(); };
  }

  function ruta() {
    const h = location.hash.replace(/^#\/?/, '');
    const [v, qs] = h.split('?');
    return { vista: v, params: new URLSearchParams(qs || '') };
  }
  LM.ir = (v, params) => { location.hash = '#/' + v + (params ? '?' + new URLSearchParams(params) : ''); };

  /* Vista de módulo no incluido en el plan: explica qué hace y cómo probarlo */
  function renderBloqueada(el, v) {
    const def = LM.vistas[v];
    const mod = LM.planes.MODULOS[def.modulo];
    const plan = LM.planes.planDe(def.modulo);
    const claveP = Object.keys(LM.planes.PLANES).find(k => LM.planes.PLANES[k] === plan);
    const msg = encodeURIComponent('Hola, quiero cotizar el sistema LifeMed con el módulo "' + mod.nombre + '".');
    el.innerHTML = '<div class="bloqueo">' + icon('lock') + '<h2>' + esc(mod.nombre) + ' no está en tu plan</h2><p>' + esc(mod.desc) + '</p><p class="muted">Viene desde el plan <b>' + esc(plan.nombre) + '</b>. Puedes probarlo ahora sin perder nada.</p>' +
      '<div class="fila"><a class="btn btn-primary" href="app.html?plan=' + claveP + '&demo=' + LM.sesion.rol + '#/' + v + '">Probar con plan ' + esc(plan.nombre) + '</a>' +
      '<a class="btn btn-line" target="_blank" rel="noopener" href="https://wa.me/' + LM.planes.WHATSAPP + '?text=' + msg + '">' + icon('whatsapp') + 'Cotizar por WhatsApp</a></div></div>';
  }

  function render() {
    if (!LM.sesion) return;
    LM.ui.cerrarPanel();
    let { vista, params } = ruta();
    const r = ROLES[LM.sesion.rol];
    if (!puede(vista)) { vista = r.nav.find(v => v === r.inicio && habilitada(v)) || r.nav.find(habilitada); history.replaceState(null, '', '#/' + vista); }
    const def = LM.vistas[vista];
    document.getElementById('titulo').textContent = def.titulo;
    document.title = def.titulo + ' · LifeMed';
    document.querySelectorAll('#nav a, #tabbar a').forEach(a => a.classList.toggle('on', a.dataset.v === vista));
    // Nodo nuevo en cada render: así no se acumulan los eventos de la vista anterior
    const viejo = document.getElementById('vista');
    const el = viejo.cloneNode(false);
    viejo.replaceWith(el);
    el.className = 'vista v-' + vista;
    if (!habilitada(vista)) renderBloqueada(el, vista); else def.render(el, params);
    document.getElementById('main').scrollTop = 0;
    window.scrollTo(0, 0);
  }
  LM.refrescar = () => { pintarNav(); render(); };
  LM.refrescarNav = () => { pintarNav(); const { vista } = ruta(); document.querySelectorAll('#nav a, #tabbar a').forEach(a => a.classList.toggle('on', a.dataset.v === vista)); };

  function salir() {
    try { sessionStorage.removeItem('lifemed-rol'); } catch (e) { /* */ }
    LM.sesion = null;
    history.replaceState(null, '', location.pathname);
    mostrarSelector();
  }

  function logo(claro) {
    return '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--brand)"/><path d="M5 17h5.5l2.5-6 4 11 3-8 1.5 3H27" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><span class="logo-t' + (claro ? ' oscuro' : '') + '">Life<b>Med</b></span>';
  }
  LM.logo = logo;

  function mostrarSelector() {
    document.body.classList.add('en-selector');
    const s = document.getElementById('selector');
    s.hidden = false;
    const db = LM.store.db;
    const card = rol => {
      const R = ROLES[rol];
      if (!rolDisponible(rol)) {
        const p = LM.planes.planDe(R.requiere);
        return '<div class="rol rol-bloq">' + LM.illus(R.ill, 56) + '<span><b>' + esc(R.etiqueta) + '</b><span>' + esc(R.desc) + '</span><span class="rol-nota">' + icon('lock') + 'Disponible desde el plan ' + esc(p.nombre) + '</span></span></div>';
      }
      return '<button class="rol" data-rol="' + rol + '">' + LM.illus(R.ill, 56) + '<span><b>' + esc(R.etiqueta) + '</b><span>' + esc(R.desc) + '</span></span>' + icon('arrowR') + '</button>';
    };
    s.innerHTML = '<div class="sel-box"><a class="marca" href="web.html" aria-label="Ir a la web de LifeMed">' + logo(true) + '</a>' +
      '<h1>¿Con qué rol quieres entrar?</h1><p class="sel-sub">Sistema interno de <b>' + esc(db.empresa.razon) + '</b>, con ' + LM.ui.num(db.pacientes.length) + ' pacientes, ' + db.casos.filter(c => c.estado === 'espera').length + ' en lista quirúrgica y ' + LM.ui.num(db.citas.filter(c => c.estado === 'atendida').length) + ' consultas en los últimos 30 días. Estás probando el <b>plan ' + esc(LM.plan.nombre) + '</b>.</p>' +
      '<div class="roles">' + Object.keys(ROLES).map(card).join('') + '</div>' +
      '<p class="sel-nota">' + icon('alert') + 'Demo con datos ficticios: SUNAT, RENIEC y los mensajes de WhatsApp son simulados. No usar con pacientes reales.</p>' +
      '<p class="sel-links"><a href="web.html">' + icon('arrowL') + 'Volver a la web</a><a href="index.html#planes">Ver los planes</a></p></div>';
    s.querySelectorAll('[data-rol]').forEach(b => b.onclick = () => {
      try { sessionStorage.setItem('lifemed-rol', b.dataset.rol); } catch (e) { /* */ }
      history.replaceState(null, '', location.pathname + '?demo=' + b.dataset.rol);
      entrar(b.dataset.rol);
    });
  }

  function entrar(rol) {
    if (!rolDisponible(rol)) { mostrarSelector(); return; }
    iniciarSesion(rol);
    document.getElementById('selector').hidden = true;
    document.body.classList.remove('en-selector');
    pintarNav();
    if (!location.hash) { const r = ROLES[rol]; location.hash = '#/' + (habilitada(r.inicio) ? r.inicio : r.nav.find(habilitada)); } else render();
  }

  function atajos(e) {
    if (!LM.sesion || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.key === 'Escape') { LM.ui.cerrarPanel(); return; }
    if (e.key === '/') { const s = document.querySelector('#vista [data-buscar]'); if (s) { e.preventDefault(); s.focus(); } }
    if ((e.key === 'n' || e.key === 'N') && LM.puede('agenda') && LM.sesion.rol !== 'medico') { e.preventDefault(); LM.agenda.nueva({}); }
    if (e.key === '?') { e.preventDefault(); ayudaAtajos(); }
  }
  function ayudaAtajos() {
    LM.ui.modal('Atajos de teclado', '<dl class="atajos"><dt><kbd>/</kbd></dt><dd>Buscar en la pantalla</dd><dt><kbd>N</kbd></dt><dd>Nueva cita</dd><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Semana anterior o siguiente en la agenda</dd><dt><kbd>Esc</kbd></dt><dd>Cerrar el detalle</dd><dt><kbd>?</kbd></dt><dd>Ver esta ayuda</dd></dl><p class="muted">También puedes usar un lector de código de barras en cualquier buscador: lee el código del producto.</p>', [['ok', 'Entendido', 'btn-dark']]);
  }

  function init() {
    tema();
    LM.store.init();
    document.getElementById('side-logo').innerHTML = logo();
    document.getElementById('btn-tema').onclick = () => tema(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    document.getElementById('btn-salir').onclick = salir;
    document.getElementById('btn-atajos').onclick = ayudaAtajos;
    document.getElementById('btn-sim').onclick = () => {
      const c = LM.agenda.simular();
      if (!c) { LM.ui.toast('No hay horarios libres en los próximos días para una cita de ejemplo.', 'error'); return; }
      LM.ui.toast('Escribió ' + LM.ui.nombreCorto(LM.store.paciente(c.paciente).nombre) + ' por WhatsApp: ' + LM.store.tipo(c.tipo).nombre.toLowerCase() + ' el ' + LM.ui.fechaDia(c.inicio) + ' a las ' + LM.ui.hora(c.inicio), 'info');
      LM.ir('agenda', { cita: c.id });
    };
    window.addEventListener('hashchange', render);
    document.addEventListener('keydown', atajos);
    const rol = rolInicial();
    if (rol && ROLES[rol] && rolDisponible(rol)) entrar(rol); else mostrarSelector();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
