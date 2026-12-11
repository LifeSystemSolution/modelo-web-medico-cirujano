/* Almacenamiento en localStorage con versión de esquema.
   Si cambia SCHEMA o es otro día, se regeneran los datos de ejemplo: hoy siempre empieza en 0. */
(function () {
  const LM = (window.LM = window.LM || {});
  const KEY = 'lifemed-datos';
  const SCHEMA = 2;

  const store = {
    db: null,
    SCHEMA,
    KEY,
    init() {
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
      if (!raw || raw.schema !== SCHEMA || raw.seedDay !== LM.motor.diaISO(Date.now())) {
        raw = LM.seed();
        raw.schema = SCHEMA;
        raw.seedDay = LM.motor.diaISO(Date.now());
        this.db = raw;
        this.save();
      } else {
        this.db = raw;
      }
      return this.db;
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(this.db)); }
      catch (e) { if (LM.ui) LM.ui.toast('No se pudo guardar en este navegador. Libera espacio o prueba con otro navegador.', 'error'); }
    },
    reset() {
      try { localStorage.removeItem(KEY); } catch (e) { /* sin almacenamiento */ }
      return this.init();
    },
    nextId(tipo) {
      const c = this.db.contadores;
      c[tipo] = (c[tipo] || 0) + 1;
      return c[tipo];
    },
    log(accion, detalle) {
      const u = LM.sesion ? LM.sesion.nombre : 'Sistema';
      this.db.historial.unshift({ t: Date.now(), usuario: u, accion, detalle: detalle || '' });
      if (this.db.historial.length > 300) this.db.historial.length = 300;
    },
    persona(id) { return this.db.personas.find(p => p.id === id); },
    paciente(id) { return this.db.pacientes.find(x => x.id === id); },
    tipo(id) { return this.db.tipos.find(x => x.id === id); },
    proc(id) { return this.db.procs.find(x => x.id === id); },
    cita(id) { return this.db.citas.find(x => x.id === id); },
    venta(id) { return this.db.ventas.find(x => x.id === id); },
    caso(id) { return this.db.casos.find(x => x.id === id); },
    cirugia(id) { return this.db.cirugias.find(x => x.id === id); },
    /* Prioridad de un caso con los pesos y vigencias de Ajustes */
    prioridad(c, pesos) { const A = this.db.ajustes; return LM.motor.prioridad(c, this.proc(c.proc), pesos || A.pesos, Date.now(), A.vigencia); },
    preop(c) { return LM.motor.preop(c, Date.now(), this.db.ajustes.vigencia); },
    /* Lista de espera: casos sin fecha, ordenados por prioridad */
    espera(pesos) {
      return this.db.casos.filter(c => c.estado === 'espera').map(c => ({ c, proc: this.proc(c.proc), prio: this.prioridad(c, pesos) })).sort((a, b) => b.prio.puntaje - a.prio.puntaje);
    },
    /* Minutos de sala ya usados un día (cirugías + recambio) */
    ocupadoSala(iso) {
      const r = this.db.ajustes.recambio;
      return this.db.cirugias.filter(s => s.estado !== 'cancelada' && LM.motor.diaISO(s.inicio) === iso).reduce((t, s) => t + s.dur + r, 0);
    },
    cirugiasDe(iso) { return this.db.cirugias.filter(s => s.estado !== 'cancelada' && LM.motor.diaISO(s.inicio) === iso).sort((a, b) => a.inicio - b.inicio); },
    libres(iso, dur, excluir) { return LM.motor.libres({ iso, dur, citas: this.db.citas, excluir }); },
    porCobrar() { return this.db.citas.filter(c => c.estado === 'atendida' && !c.venta && this.tipo(c.tipo).precio > 0); }
  };

  LM.store = store;
})();
