/* Web pública del Dr. Andrés Vidal: tarifas del sistema y cita en línea con los horarios libres de la agenda */
(function () {
  const LM = (window.LM = window.LM || {});
  const U = LM.ui, esc = U.esc, M = LM.motor;
  const WA = 'https://wa.me/51957111471?text=' + encodeURIComponent('Hola, vi la web de ejemplo del Dr. Andrés Vidal y quiero una web así para mi consultorio.');

  function tarifas() {
    const D = LM.store.db;
    document.getElementById('tarifas').innerHTML = '<h3>Tarifas de consulta</h3><ul>' + D.tipos.map(t => '<li><span>' + esc(t.nombre) + '<small>' + t.dur + ' min</small></span><b>' + (t.precio ? U.soles(t.precio, 0) : 'Incluido') + '</b></li>').join('') + '</ul>';
  }

  function reserva() {
    const D = LM.store.db;
    const box = document.getElementById('reserva');
    const tipos = D.tipos.filter(t => ['T1', 'T2', 'T4'].includes(t.id));
    const s = { tipo: null, dia: null, hora: null, ok: null };
    function pintar() {
      if (s.ok) {
        const c = s.ok;
        box.innerHTML = '<div class="w-ok"><h3>Listo, ' + esc(LM.store.paciente(c.paciente).nombre.split(' ')[0]) + '</h3><p>Su <b>' + esc(LM.store.tipo(c.tipo).nombre.toLowerCase()) + '</b> quedó separada para el <b>' + U.fechaDia(c.inicio) + ' a las ' + U.hora(c.inicio) + '</b>. Le escribiremos por WhatsApp para confirmar.</p>' +
          '<p class="w-nota">Demo: la cita se guardó en este navegador. Entre a <a href="app.html?demo=recepcion#/agenda?cita=' + c.id + '">Ingresar al sistema → Recepción</a> y la verá en la agenda.</p><button type="button" class="w-btn w-btn-l" data-otra>Separar otra cita</button></div>';
        box.querySelector('[data-otra]').onclick = () => { s.ok = null; s.hora = null; pintar(); };
        return;
      }
      const tp = s.tipo ? LM.store.tipo(s.tipo) : null;
      const dias = tp ? M.proximosLibres({ dur: tp.dur, citas: D.citas }, 6) : [];
      if (tp && (!s.dia || !dias.some(d => d.iso === s.dia))) s.dia = dias[0] ? dias[0].iso : null;
      const horas = tp && s.dia ? (dias.find(d => d.iso === s.dia) || { horas: [] }).horas : [];
      box.innerHTML = '<div class="w-paso"><h3>1. ¿Qué necesita?</h3><div class="w-ops">' + tipos.map(t => '<button type="button" class="w-op' + (s.tipo === t.id ? ' on' : '') + '" data-t="' + t.id + '" aria-pressed="' + (s.tipo === t.id) + '"><b>' + esc(t.nombre) + '</b><small>' + t.dur + ' min · ' + U.soles(t.precio, 0) + '</small></button>').join('') + '</div></div>' +
        '<div class="w-paso' + (tp ? '' : ' off') + '"><h3>2. ¿Qué día?</h3>' + (tp ? '<div class="w-ops w-fila">' + dias.map(d => '<button type="button" class="w-op' + (s.dia === d.iso ? ' on' : '') + '" data-d="' + d.iso + '"><b>' + esc(U.fechaDia(M.minDia(d.iso, 12))) + '</b><small>' + d.horas.length + (d.horas.length === 1 ? ' libre' : ' libres') + '</small></button>').join('') + '</div>' : '<p class="w-sub">Primero elija el tipo de consulta.</p>') + '</div>' +
        '<div class="w-paso' + (tp ? '' : ' off') + '"><h3>3. ¿A qué hora?</h3>' + (horas.length ? '<div class="w-ops w-fila">' + horas.map(h => '<button type="button" class="w-op w-hora' + (s.hora === h ? ' on' : '') + '" data-h="' + h + '"><b>' + U.hora(h) + '</b></button>').join('') + '</div>' : '') + '</div>' +
        '<form class="w-paso' + (s.hora ? '' : ' off') + '" data-form novalidate><h3>4. Sus datos</h3><div class="w-campos"><label>Nombres y apellidos<input name="n" autocomplete="name"' + (s.hora ? '' : ' disabled') + '></label><label>DNI<input name="dni" inputmode="numeric" maxlength="8"' + (s.hora ? '' : ' disabled') + '></label><label>Celular<input name="cel" inputmode="tel" maxlength="9" autocomplete="tel"' + (s.hora ? '' : ' disabled') + '></label></div>' +
        '<p class="w-error" data-err role="alert"></p><button class="w-btn w-btn-p"' + (s.hora ? '' : ' disabled') + '>Separar ' + (s.hora ? U.fechaDia(s.hora) + ' ' + U.hora(s.hora) : 'consulta') + '</button></form>';
      box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { s.tipo = b.dataset.t; s.hora = null; pintar(); });
      box.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { s.dia = b.dataset.d; s.hora = null; pintar(); });
      box.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { s.hora = Number(b.dataset.h); pintar(); box.querySelector('[name=n]').focus(); });
      const f = box.querySelector('[data-form]');
      f.onsubmit = e => {
        e.preventDefault();
        const n = f.n.value.trim(), dni = f.dni.value.trim(), cel = f.cel.value.trim(), err = box.querySelector('[data-err]');
        if (n.split(/\s+/).length < 2) { err.textContent = 'Escriba sus nombres y apellidos.'; f.n.focus(); return; }
        if (!/^\d{8}$/.test(dni)) { err.textContent = 'El DNI debe tener 8 dígitos.'; f.dni.focus(); return; }
        if (!/^9\d{8}$/.test(cel)) { err.textContent = 'El celular debe tener 9 dígitos y empezar con 9.'; f.cel.focus(); return; }
        if (M.choca(D.citas, s.hora, tp.dur)) { err.textContent = 'Ese horario se acaba de ocupar. Elija otro, por favor.'; s.hora = null; pintar(); return; }
        let p = D.pacientes.find(x => x.dni === dni);
        if (!p) { p = { id: 'P' + String(LM.store.nextId('paciente')).padStart(3, '0'), nombre: n, sexo: '', edad: '', dni, cel, seguro: 'Particular', antecedentes: 'Por registrar en la consulta', alergias: '', notas: [], desde: Date.now() }; D.pacientes.push(p); }
        const c = { id: 'C' + LM.store.nextId('cita'), paciente: p.id, tipo: tp.id, inicio: s.hora, dur: tp.dur, estado: 'reservada', origen: 'web', creado: Date.now() };
        D.citas.push(c);
        D.historial.unshift({ t: Date.now(), usuario: 'Web del consultorio', accion: 'Cita en línea', detalle: p.nombre + ' · ' + tp.nombre + ' · ' + U.fechaDia(c.inicio) + ' ' + U.hora(c.inicio) });
        LM.store.save();
        s.ok = c;
        pintar();
        box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    }
    pintar();
  }

  document.addEventListener('DOMContentLoaded', () => {
    LM.store.init();
    const E = LM.store.db.empresa;
    document.getElementById('w-cmp').textContent = E.cmp + ' (ficticios)';
    document.getElementById('w-dir').textContent = E.direccion + ' · ' + E.horario.replace(/\.?$/, '.');
    document.getElementById('w-razon').textContent = E.razon + ' · RUC ' + E.ruc + ' (ficticio)';
    document.querySelectorAll('.whatsapp').forEach(b => b.addEventListener('click', () => window.open(WA, '_blank', 'noopener,noreferrer')));
    tarifas();
    reserva();
  });
})();
