# LifeMed · Demo de sistema para cirujanos y consultorios médicos

Demo de **LifeSystem Solutions** para cirujanos y consultorios en Perú. Tiene tres partes:

| Página | Para quién | Qué muestra |
|---|---|---|
| `index.html` | Médico o administradora que evalúa el sistema | Problema, cómo funciona (capturas reales), simulador de prioridad quirúrgica, **planes Básico / Control / Completo y "Arme su plan"**, calculadora de citas perdidas y cirugías reprogramadas, accesos por rol |
| `web.html` | Pacientes | Web pública del cirujano ficticio **Dr. Andrés Vidal**: servicios, tarifas del sistema, enfermedades que trata, **cita en línea con horarios libres reales**, preguntas frecuentes, WhatsApp y botón **"Ingresar al sistema"** |
| `app.html` | Personal del consultorio | Sistema interno por rol, con los módulos del plan elegido |

Médico, clínica (Clínica LifeSalud), pacientes, teléfonos, CMP y RUC son **ficticios**. La foto del médico es generada con IA. Demo en vivo: https://lifesystemsolution.github.io/modelo-web-medico-cirujano/

## Accesos por rol

| Enlace | Rol |
|---|---|
| `app.html?demo=recepcion` | **Recepción** (Lucía): agenda, cobro, pacientes, recordatorios, caja, tarifas |
| `app.html?demo=medico` | **Médico** (Dr. Vidal): mi consulta, lista quirúrgica, sala de operaciones, agenda, pacientes |
| `app.html?demo=admin` | **Administración** (Patricia): tablero, lista quirúrgica, sala, agenda, reportes, pacientes, recordatorios, cobro, caja, tarifas, ajustes |
| `app.html` | Pantalla para elegir rol |

Plan: `&plan=basico`, `&plan=control` o `&plan=completo` (por defecto). A medida: `&plan=custom&mods=cirugias,programacion`. Los módulos fuera del plan aparecen con candado.

## Enlaces para presentar

- Paciente con más prioridad: `app.html?demo=medico#/cirugias?caso=primero`
- Sugerir la próxima sala: `app.html?demo=admin#/programacion` → **Sugerir pacientes** en un bloque
- Separar consulta como paciente: `web.html#cita` (la cita aparece luego en la agenda de recepción)
- Flujo completo: Recepción marca **Llegó** → el médico atiende en **Mi consulta** e indica una cirugía → el caso entra a la lista quirúrgica → Recepción cobra con recibo.

## Módulos y planes

| Módulo | Básico | Control | Completo |
|---|:-:|:-:|:-:|
| Agenda semanal (consultas, controles, sala; sin cruces) | ✓ | ✓ | ✓ |
| Atención del médico (nota, diagnóstico, indicar cirugía, indicaciones) | ✓ | ✓ | ✓ |
| Historias clínicas (antecedentes, alergias, notas, cirugías) | ✓ | ✓ | ✓ |
| Cobro con recibo por honorarios | ✓ | ✓ | ✓ |
| Caja diaria con arqueo | ✓ | ✓ | ✓ |
| Tarifas de consultas y cirugías | ✓ | ✓ | ✓ |
| Lista quirúrgica con prioridad 0–100 | | ✓ | ✓ |
| Programación de sala con sugerencia | | ✓ | ✓ |
| Presupuestos de cirugía imprimibles | | ✓ | ✓ |
| Tablero de administración | | ✓ | ✓ |
| Recordatorios por WhatsApp (citas de mañana, control postoperatorio) | | | ✓ |
| Citas desde la web | | | ✓ |
| Reportes (CSV) | | | ✓ |

## Lógica central

### Prioridad quirúrgica (0 a 100, por paciente en lista de espera)

| Factor | Peso | Cómo suma |
|---|---|---|
| Urgencia de la patología | 40 | Oncológica 100%, prioritaria 60%, electiva 25%; +35% si tuvo una complicación (tope 100%) |
| Espera frente al plazo | 30 | Días esperando ÷ plazo recomendado del procedimiento (tope 100%) |
| Síntomas | 20 | Dolor o molestias en escala 0–10 del último control |
| Preoperatorio | 10 | Ítems vigentes de 5: análisis (vencen a los 30 días), riesgo quirúrgico (90 días), imágenes, consentimiento, presupuesto pagado |

Prioridad alta desde 65, media desde 40. Cada paciente muestra el desglose y la acción siguiente ("Programar en el próximo quirófano" o "Completar: …"). Los pesos, las vigencias y el tiempo de recambio se editan en **Ajustes** con vista previa del nuevo orden. La prioridad ordena la lista; la decisión clínica es del cirujano.

### Sugerencia de sala
Para un bloque (martes y jueves de 7:00 a 13:00), toma los pacientes con preoperatorio completo en orden de prioridad y los agrega mientras quepan su duración más 30 min de recambio. Explica por qué cada paciente quedó fuera (no entra, preoperatorio incompleto).

### Presupuesto
`Honorarios + ayudante (25% de honorarios) + anestesiólogo (30%) + clínica`. Porcentajes editables en Ajustes.

## Qué está simulado

Recibo por honorarios electrónico de SUNAT, mensajes de WhatsApp y cobro con tarjeta. Se avisa en cada pantalla.

## Datos de ejemplo

- 6 tipos de consulta y 11 procedimientos con precios de Lima; 240 pacientes con historia.
- 30 días de consultas atendidas y cobradas, agenda de hoy y de los próximos 10 días, 20 pacientes en lista de espera, cirugías programadas y realizadas.
- **Hoy empieza en 0** en caja: las citas de hoy están confirmadas, no cobradas.
- Semilla fija, fechas calculadas desde hoy. Se guardan en `localStorage` (`lifemed-datos`) con versión de esquema y se regeneran si cambia el esquema o el día. **Ajustes → Reiniciar datos de ejemplo**.

## Estructura

```
index.html      Planes (landing)          css/landing.css  js/landing.js
web.html        Web pública del médico    css/web.css      js/web.js
app.html        Sistema interno           css/app.css  css/med.css
css/base.css    Marca LifeSystem, modo oscuro, botones
js/icons.js     Íconos e ilustraciones SVG
js/motor.js     Horarios, choques, preoperatorio, prioridad, sugerencia de sala, presupuesto
js/planes.js    Planes y módulos
js/seed.js      Datos de ejemplo
js/store.js     localStorage con versión de esquema
js/ui.js        Formatos, panel, modal, gráficos, CSV, impresión
js/agenda.js consulta.js cobro.js cirugias.js caja.js gestion.js ajustes.js
js/app.js       Arranque: plan, rol, router por hash, tema
img/capturas/   Capturas reales (Chrome headless, 1440×900)
assets/img/     Fotos de la web pública (generadas con IA)
```

## Ver en local

```
python -m http.server 8782
```

Abrir http://localhost:8782/. Al cambiar un CSS o JS, sube el número `?v=N` en `index.html`, `web.html` y `app.html`.

---
Desarrollado por LifeSystem Solutions · WhatsApp 957 111 471
