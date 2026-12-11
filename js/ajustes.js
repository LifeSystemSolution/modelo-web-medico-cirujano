/* Ajustes: consultorio, pesos de la prioridad quirúrgica, vigencias, presupuesto, mensajes, equipo, historial, datos del demo */
(function () {
  const LM = (window.LM = window.LM || {});
  const U = LM.ui, esc = U.esc, icon = LM.icon, M = LM.motor;
  const db = () => LM.store.db;
  const sec = (t, d, c) => '<section class="aj-sec"><div><h2>' + t + '</h2><p>' + d + '</p></div><div>' + c + '</div></section>';

  function render(el) {
    const D = db(), E = D.empresa, A = D.ajustes;
    el.innerHTML =
      sec('Datos del consultorio', 'Salen en los recibos, presupuestos y en la web.', '<div class="campos"><label class="campo">Nombre<input data-emp="nombre" value="' + esc(E.nombre) + '"></label><label class="campo">Titular<input data-emp="razon" value="' + esc(E.razon) + '"></label><label class="campo">RUC<input data-emp="ruc" value="' + esc(E.ruc) + '" inputmode="numeric" maxlength="11"></label><label class="campo">Dirección<input data-emp="direccion" value="' + esc(E.direccion) + '"></label></div><button class="btn btn-line" data-g-emp>Guardar datos</button>') +
      (LM.tieneModulo('cirugias') ? sec('Prioridad quirúrgica', 'Cuánto pesa cada criterio al ordenar la lista de espera. La suma debería ser 100.', '<div class="pesos">' + Object.keys(M.FACTORES).map(k => '<label class="peso"><span>' + M.FACTORES[k] + '</span><input type="range" min="0" max="60" data-p="' + k + '" value="' + A.pesos[k] + '"><output class="num">' + A.pesos[k] + '</output></label>').join('') + '</div><p class="muted" data-suma></p><h3 class="h-sec">Así quedaría el inicio de la lista</h3><div class="sugs" data-prev></div><div class="fila"><button class="btn btn-primary" data-g-p>Guardar pesos</button><button class="btn btn-ghost" data-reset-p>Volver a los valores de fábrica</button></div>') +
        sec('Preoperatorio y sala', 'Días que vale cada examen y minutos de recambio entre cirugías.', '<div class="campos campos-sm"><label class="campo">Análisis valen<input type="number" min="7" max="180" data-v="lab" value="' + A.vigencia.lab + '"><small>días</small></label><label class="campo">Riesgo quirúrgico vale<input type="number" min="7" max="365" data-v="riesgo" value="' + A.vigencia.riesgo + '"><small>días</small></label><label class="campo">Recambio de sala<input type="number" min="0" max="90" step="5" data-rec value="' + A.recambio + '"><small>minutos</small></label></div><button class="btn btn-line" data-g-v>Guardar</button>') : '') +
      (LM.tieneModulo('presupuestos') ? sec('Presupuesto de cirugía', 'Porcentaje de los honorarios del cirujano que se presupuesta para el ayudante y el anestesiólogo.', '<div class="campos campos-sm"><label class="campo">Ayudante<input type="number" min="0" max="60" data-pr="ayudante" value="' + A.ayudante + '"><small>% de honorarios</small></label><label class="campo">Anestesiólogo<input type="number" min="0" max="80" data-pr="anestesia" value="' + A.anestesia + '"><small>% de honorarios</small></label></div><button class="btn btn-line" data-g-pr>Guardar</button>') : '') +
      (LM.tieneModulo('recordatorios') ? sec('Mensajes de WhatsApp', 'Variables: {nombre} {tipo} {dia} {hora} {dias} {sugerencia}', '<label class="campo">Recordatorio de cita<textarea data-pl="recordatorio" rows="3">' + esc(A.plantillas.recordatorio) + '</textarea></label><label class="campo">Control postoperatorio<textarea data-pl="postop" rows="3">' + esc(A.plantillas.postop) + '</textarea></label><button class="btn btn-line" data-g-pl>Guardar mensajes</button>') : '') +
      sec('Equipo', 'Quién usa el sistema y con qué rol.', '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Persona</th><th>Rol</th></tr></thead><tbody>' + D.personas.map(p => '<tr><td>' + U.avatar(p.nombre, 'avatar-s') + ' <b>' + esc(p.nombre) + '</b></td><td>' + esc(p.cargo) + '</td></tr>').join('') + '</tbody></table></div>') +
      sec('Historial de cambios', 'Quién hizo qué y cuándo.', '<ul class="hist">' + D.historial.slice(0, 25).map(h => '<li><time>' + U.cuando(h.t) + '</time><div><b>' + esc(h.usuario) + '</b> · ' + esc(h.accion) + (h.detalle ? '<small>' + esc(h.detalle) + '</small>' : '') + '</div></li>').join('') + '</ul>') +
      sec('Datos del demo', 'Son ficticios y se regeneran cada día.', '<button class="btn btn-line" data-reset>' + icon('refresh') + 'Reiniciar datos de ejemplo</button>');

    const on = (s, fn) => { const b = el.querySelector(s); if (b) b.onclick = fn; };
    const log = (a, d) => { LM.store.log(a, d); LM.store.save(); };
    on('[data-g-emp]', () => { const c = []; el.querySelectorAll('[data-emp]').forEach(i => { if (E[i.dataset.emp] !== i.value.trim()) { c.push(i.dataset.emp); E[i.dataset.emp] = i.value.trim(); } }); if (!c.length) return U.toast('No hay cambios que guardar', 'info'); log('Cambió datos del consultorio', c.join(', ')); U.toast('Datos guardados'); });
    const leer = () => { const p = {}; el.querySelectorAll('[data-p]').forEach(i => { p[i.dataset.p] = Number(i.value); i.nextElementSibling.textContent = i.value; }); return p; };
    const prev = el.querySelector('[data-prev]');
    const pintar = () => {
      const p = leer(), s = Object.values(p).reduce((a, b) => a + b, 0);
      el.querySelector('[data-suma]').innerHTML = 'Suma: <b class="num">' + s + '</b> de 100' + (s !== 100 ? ' · <span class="aviso">' + (s > 100 ? 'pasa de 100: los puntajes se cortan en 100' : 'menos de 100: nadie llegará a 100') + '</span>' : '');
      const antes = LM.store.espera().map(x => x.c.id);
      prev.innerHTML = LM.store.espera(p).slice(0, 5).map((x, i) => { const d = antes.indexOf(x.c.id) - i; return '<div class="sug"><span class="sug-p num">' + x.prio.puntaje + '</span><span class="sug-t"><b>' + (i + 1) + '. ' + esc(U.nombreCorto(LM.store.paciente(x.c.paciente).nombre)) + ' · ' + esc(x.proc.nombre) + (d ? ' <small class="' + (d > 0 ? 'sube' : 'baja') + '">' + (d > 0 ? '▲ sube ' + d : '▼ baja ' + (-d)) + '</small>' : '') + '</b><small>' + x.prio.factores.map(f => esc(f.etiqueta) + ' +' + f.pts).join(' · ') + '</small></span><span class="sug-bar">' + x.prio.factores.map(f => '<i class="seg-' + f.clave + '" style="width:' + f.pts + '%"></i>').join('') + '</span></div>'; }).join('');
    };
    if (prev) { el.querySelectorAll('[data-p]').forEach(i => i.oninput = pintar); pintar(); }
    on('[data-reset-p]', () => { el.querySelectorAll('[data-p]').forEach(i => { i.value = M.PESOS_BASE[i.dataset.p]; }); pintar(); });
    on('[data-g-p]', () => { const p = leer(); const c = Object.keys(p).filter(k => p[k] !== A.pesos[k]).map(k => M.FACTORES[k] + ': ' + A.pesos[k] + ' → ' + p[k]); if (!c.length) return U.toast('No hay cambios que guardar', 'info'); A.pesos = p; log('Ajustó la prioridad quirúrgica', c.join(' · ')); U.toast('Pesos guardados'); LM.refrescarNav(); });
    on('[data-g-v]', () => { el.querySelectorAll('[data-v]').forEach(i => { A.vigencia[i.dataset.v] = Math.max(1, Number(i.value) || A.vigencia[i.dataset.v]); }); A.recambio = Math.max(0, Number(el.querySelector('[data-rec]').value) || 0); log('Cambió vigencias y recambio', 'Análisis ' + A.vigencia.lab + ' d · riesgo ' + A.vigencia.riesgo + ' d · recambio ' + A.recambio + ' min'); U.toast('Guardado'); LM.refrescar(); });
    on('[data-g-pr]', () => { el.querySelectorAll('[data-pr]').forEach(i => { A[i.dataset.pr] = Math.max(0, Number(i.value) || 0); }); log('Cambió porcentajes del presupuesto', 'Ayudante ' + A.ayudante + '% · anestesiólogo ' + A.anestesia + '%'); U.toast('Guardado'); });
    on('[data-g-pl]', () => { el.querySelectorAll('[data-pl]').forEach(t => { A.plantillas[t.dataset.pl] = t.value.trim(); }); log('Editó mensajes de WhatsApp', ''); U.toast('Mensajes guardados'); });
    on('[data-reset]', async () => { const r = await U.modal('Reiniciar datos de ejemplo', '<p>Se borran las citas, cobros y cambios que hiciste en este navegador y se cargan otra vez los datos de ejemplo.</p>', [['no', 'Cancelar', 'btn-line'], ['ok', 'Reiniciar', 'btn-primary']]); if (r.v !== 'ok') return; LM.store.reset(); U.toast('Datos de ejemplo reiniciados'); LM.refrescar(); });
  }

  LM.vistas.ajustes = { titulo: 'Ajustes', icono: 'settings', render };
})();
