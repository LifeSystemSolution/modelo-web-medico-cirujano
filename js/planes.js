/* Planes y módulos. Lo usan la página de planes (index.html) y el sistema (app.html).
   El plan se elige con ?plan=basico|control|completo, o ?plan=custom&mods=a,b,c para "Arma tu plan". */
(function () {
  const LM = (window.LM = window.LM || {});

  const MODULOS = {
    agenda: { nombre: 'Agenda de consultas', plan: 'basico', fijo: true, desc: 'La semana del doctor en una pantalla: consultas, controles y cirugías, sin cruces.' },
    consulta: { nombre: 'Atención del médico', plan: 'basico', fijo: true, desc: 'El doctor ve a quién le toca, su historia y anota la consulta. Al terminar, recepción cobra.' },
    pacientes: { nombre: 'Historias clínicas', plan: 'basico', fijo: true, desc: 'Datos, antecedentes, alergias, notas de cada consulta y cirugías del paciente.' },
    cobro: { nombre: 'Cobro y recibos', plan: 'basico', fijo: true, desc: 'Cobra consultas y procedimientos con efectivo, Yape, Plin o tarjeta. Emite recibo por honorarios.' },
    caja: { nombre: 'Caja diaria', plan: 'basico', desc: 'Apertura, salidas y cierre con arqueo de billetes y monedas.' },
    tarifas: { nombre: 'Tarifas', plan: 'basico', desc: 'Precio y duración de cada tipo de consulta y de cada cirugía.' },
    cirugias: { nombre: 'Lista quirúrgica con prioridad', plan: 'control', desc: 'Cada paciente con cirugía indicada recibe una prioridad de 0 a 100 con el porqué y qué le falta para operarse.' },
    programacion: { nombre: 'Programación de sala', plan: 'control', desc: 'Los bloques de sala de las próximas semanas y una sugerencia de qué pacientes entran, en orden de prioridad.' },
    presupuestos: { nombre: 'Presupuestos de cirugía', plan: 'control', desc: 'Honorarios, ayudante, anestesiólogo y clínica en un presupuesto imprimible para el paciente.' },
    tablero: { nombre: 'Tablero de administración', plan: 'control', desc: 'Consultas de hoy, lo cobrado, la lista de espera y lo que está fuera de plazo.' },
    recordatorios: { nombre: 'Recordatorios por WhatsApp', plan: 'completo', desc: 'Confirma las citas de mañana y avisa a los operados que les toca su control.' },
    reservaweb: { nombre: 'Citas desde la web', plan: 'completo', desc: 'El paciente separa su consulta en tu web con los horarios libres de verdad.' },
    reportes: { nombre: 'Reportes', plan: 'completo', desc: 'Ingresos por consultas y cirugías, inasistencias y tiempos de espera. Exporta a Excel.' }
  };

  const BASICO = ['agenda', 'consulta', 'pacientes', 'cobro', 'caja', 'tarifas'];
  const CONTROL = BASICO.concat(['cirugias', 'programacion', 'presupuestos', 'tablero']);
  const PLANES = {
    basico: { nombre: 'Básico', para: 'Consultorio que quiere dejar el cuaderno: agenda, historias clínicas y cobro.', mods: BASICO },
    control: { nombre: 'Control', para: 'Cirujano que opera cada semana y necesita ordenar su lista de espera y su sala.', mods: CONTROL },
    completo: { nombre: 'Completo', para: 'Consultorio que quiere que nadie se pierda: recordatorios, citas en la web y reportes.', mods: Object.keys(MODULOS) }
  };

  function planActual() {
    const q = new URLSearchParams(location.search);
    let clave = q.get('plan');
    let mods = q.get('mods');
    if (clave) {
      try { sessionStorage.setItem('lifemed-plan', clave); sessionStorage.setItem('lifemed-mods', mods || ''); } catch (e) { /* */ }
    } else {
      try { clave = sessionStorage.getItem('lifemed-plan'); mods = sessionStorage.getItem('lifemed-mods'); } catch (e) { clave = null; }
    }
    if (clave === 'custom') {
      const lista = String(mods || '').split(',').filter(m => MODULOS[m]);
      Object.keys(MODULOS).forEach(m => { if (MODULOS[m].fijo && !lista.includes(m)) lista.push(m); });
      return { clave: 'custom', nombre: 'A tu medida', mods: lista };
    }
    if (!PLANES[clave]) clave = 'completo';
    return Object.assign({ clave }, PLANES[clave]);
  }

  const planDe = mod => (MODULOS[mod] ? PLANES[MODULOS[mod].plan] : null);
  LM.planes = { MODULOS, PLANES, planActual, planDe, WHATSAPP: '51957111471' };
})();
