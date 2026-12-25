// ==UserScript==
// @name         PSA Cockpit
// @namespace    awsemjairgarcia.psa-cockpit
// @version      0.16.0
// @updateURL    https://awsemjairgarcia.github.io/PSA_Cockpit/psa-cockpit.user.js
// @downloadURL  https://awsemjairgarcia.github.io/PSA_Cockpit/psa-cockpit.user.js
// @description  Read-only: reads the PSA project header and its 3 reports, uploads the JSON to the private PSA_Cockpit_Data repo. For ProServe LATAM EMs.
// @match        https://proservecrm.lightning.force.com/*
// @match        https://proservecrm--pse.vf.force.com/apex/*
// @match        https://awsemjairgarcia.github.io/PSA_Cockpit/*
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_openInTab
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @connect      api.github.com
// ==/UserScript==
(function () {
  'use strict';
  // Never run inside the report iframes: injecting there breaks Lightning (alohaOrigin error).
  if (window.top !== window.self && !location.hostname.includes('--pse.vf.force.com')) return;
  const VERSION = '0.16.0';
  // <changelog>
  const CHANGELOG = [{"version": "0.16.0", "date": "2026-12-23", "changes": ["Botón «Pasar facturable a no facturable» en «Llenar horas»: para proyectos sin facturación (FIG), por persona y semana suma las horas [Billable] a las [Non Billable] y deja [Billable] en 0. El total de cada persona no cambia. Escribe primero las celdas no facturables, y las semanas sin celda [Non Billable] no se tocan y se avisan."]}, {"version": "0.15.0", "date": "2026-12-21", "changes": ["Las notas de cada timecard (lunes a viernes) ya se leen del reporte y se guardan.", "Nueva tabla «Timecards por aprobar» en el cockpit y en la vista del partner: persona, semana, horas y lo que dice la nota, con total."]}, {"version": "0.14.1", "date": "2026-12-21", "changes": ["Vista del partner: la tabla «Por consultor» ahora trae una fila de totales (aprobadas total, plan, aprobadas y pendientes del mes y diferencia contra el plan)."]}, {"version": "0.14.0", "date": "2026-12-21", "changes": ["Vista para el partner (por ejemplo Nubity), en una dirección aparte con su propia contraseña: solo sus horas (SOW, aprobadas, pendientes, plan contra real por semana y por consultor). No lleva montos, tarifas, presupuestos, Investment ni personal de AWS.", "El CAB del mes se movió abajo de las gráficas de horas por semana y por persona."]}, {"version": "0.13.1", "date": "2026-12-20", "changes": ["Cuadro «SOW del partner» arriba de Indicadores: horas y monto del SOW, horas y monto aprobados, pendientes por aprobar en horas y en pesos, y lo que queda (también si apruebas lo pendiente).", "Tabla por consultor del partner: aprobadas total, plan del mes, aprobadas y pendientes del mes y diferencia contra el plan."]}, {"version": "0.13.0", "date": "2026-12-20", "changes": ["Cuadro arriba del cockpit: por cada bolsa (Bookings, presupuesto del partner, Investment) cuántas horas hay en Submitted, cuánto valen, cuánto queda y cuánto quedaría si apruebas todo.", "CAB del mes (solo proyectos facturables): horas facturables del planner en el mes × Bill Rate, contra lo aprobado en ese mes, con menú para elegir el mes y detalle por persona.", "USD al tipo de cambio de hoy (referencia del BCE vía Frankfurter); si no hay conexión, el de Salesforce.", "Si el reporte del presupuesto del partner falla, se usa la última captura donde cargó y se dice de qué fecha es."]}, {"version": "0.12.2", "date": "2026-12-20", "changes": ["Si la pestaña de un reporte se queda en la pantalla base de Salesforce sin dibujar el reporte, el script lo reintenta una vez antes de marcarlo como fallido (pasaba con el presupuesto del partner)."]}, {"version": "0.12.1", "date": "2026-12-19", "changes": ["Las capturas largas ya no se quedan «esperando» un reporte que terminó hace rato: la pestaña principal espera el resultado por eventos y no por reloj (Chrome frena los relojes de las pestañas que están detrás).", "El reporte de partner budget y otros sin texto de listo se dan por cargados a los 15 s de ver su tabla y su pie (antes 40 s)."]}, {"version": "0.12.0", "date": "2026-12-19", "changes": ["Botón «Llenar horas» en el Project Planner: eliges la semana de inicio, cuántas semanas y las horas por semana de cada fila; te muestra celda por celda lo que cambia, escribe solo si confirmas, verifica y avisa si el planner movió otras semanas. El Save lo das tú. Ya no hace falta el script de consola."]}, {"version": "0.11.3", "date": "2026-12-19", "changes": ["Asignaciones y contactos: además de las ligas, el script busca los IDs en todo el contenido de la página (las listas de Salesforce no siempre traen ligas normales).", "Deja en la consola qué texto vio en la lista cuando no encuentra nada."]}, {"version": "0.11.2", "date": "2026-12-19", "changes": ["Proyectos sin asignaciones en el reporte: el script lee las asignaciones de la pestaña Resourcing del proyecto (y de su «ver todo»), porque la lista relacionada Assignment no está en el layout.", "El Contact de cada persona se toma del campo «Contact Id» de su asignación, sin depender de ligas."]}, {"version": "0.11.1", "date": "2026-12-19", "changes": ["Si el encabezado no trae la moneda del proyecto, se toma la de los montos de Financials (antes las tarifas no se aplicaban).", "Quien tiene timecards pero no fila en el planner recibe igual la tarifa de su asignación."]}, {"version": "0.11.0", "date": "2026-12-19", "changes": ["Las tarifas salen de los recursos en Salesforce (Assignment y Contact), no de timecards ya aprobados. Si el proyecto es nuevo y los reportes vienen vacíos, el script entra a la lista Related → Assignments del proyecto y abre cada asignación.", "Los timecards solo se usan como último recurso cuando no se pudo leer ninguna tarifa, y la tabla lo indica.", "El cockpit relaciona la fila del planner con su asignación por persona y tipo (facturable o no) aunque el nombre no sea idéntico."]}, {"version": "0.10.7", "date": "2026-12-19", "changes": ["Proyectos nuevos: un reporte que Salesforce muestra con «No Results» se da por vacío al instante (antes esperaba hasta fallar), y el script sigue con Financials, tarifas y planner."]}, {"version": "0.10.6", "date": "2026-12-18", "changes": ["Planner: las solicitudes de recurso abiertas (RR-…) se muestran como «solicitud sin asignar», no como una persona no facturable."]}, {"version": "0.10.5", "date": "2026-12-18", "changes": ["Si el reporte de timecards no llegó, el cockpit lo dice como falla de la captura (alerta roja) y no como «proyecto sin timecards»."]}, {"version": "0.10.4", "date": "2026-12-18", "changes": ["Timecards sin enviar: una alerta por persona y estado (Saved o Rechazado) con el conteo, las horas y la semana más vieja, en lugar de una por timecard. En CC Fase II bajan de 44 alertas a 9.", "Los timecards rechazados dicen que hay que corregirlos y reenviarlos.", "Primer proyecto nuevo sin horas cargado (PR-063456)."]}, {"version": "0.10.3", "date": "2026-12-17", "changes": ["Proyectos nuevos sin timecards: el script ya no se queda esperando el reporte de timecards; si ve el pie del reporte sin filas lo da por vacío y sigue con Financials, tarifas y planner.", "El motor y el cockpit aceptan un proyecto sin horas: muestran Investment, planner y tarifas, con una alerta ámbar «Proyecto sin timecards todavía»."]}, {"version": "0.10.2", "date": "2026-12-11", "changes": ["Especialidad partners: si la asignación no trae la liga del Contact, lo busca en la lista de asignaciones del proyecto y, si no, en la búsqueda de Salesforce por nombre."]}, {"version": "0.10.1", "date": "2026-12-11", "changes": ["Especialidad partners: encuentra el Contact de cada asignación aunque la liga del Resource no traiga dirección (antes no encontraba a nadie) y vuelve a leer las asignaciones guardadas sin esa liga.", "Un consultor cuenta como partner si es External Resource, Subcontractor o su cuenta no es AWS.", "El panel dice cuántas asignaciones y personas leyó, y a quién no le encontró el Contact."]}, {"version": "0.10.0", "date": "2026-12-11", "changes": ["Botón «Especialidad partners» en el proyecto: lee hoy la Specialization de cada consultor del partner, propone el valor (Subcontractor Manager → Engagement Management; el resto según las etiquetas del proyecto, p. ej. Connect) y la guarda en cada Contact tras tu confirmación.", "Cada cambio se verifica leyendo el Contact después de guardar; al final da el texto para confirmarle a quien lo pidió."]}, {"version": "0.9.6", "date": "2026-12-03", "changes": ["Reportes grandes: el script achica la vista por pasos (20% hasta 1%) para que Salesforce cargue más filas, en lugar de depender del scroll. Deja en la consola cuántas filas obtuvo en cada paso.", "Presupuesto del partner: se lee aunque el encabezado no se llame «Partner Budget Header» (Nubity - WO-022571 Header)."]}, {"version": "0.9.5", "date": "2026-12-02", "changes": ["Reportes grandes (cientos de timecards): el script recorre la tabla de arriba a abajo varias veces hasta que ya no aparecen filas nuevas. Antes se quedaba en las primeras ~75.", "Si un reporte no termina de cargar, usa el pie del reporte como señal y espera hasta 280 s antes de rendirse.", "El motor toma la tabla con más filas del reporte (antes podía tomar la copia que solo trae el encabezado).", "Alerta roja cuando los timecards leídos son mucho menos que las horas asignadas del proyecto.", "Primer proyecto T&M con partner (GBM CC Fase II, PR-059806).", "Si un proyecto trae datos malos, se omite y los demás se publican igual."]}, {"version": "0.9.4", "date": "2026-11-24", "changes": ["Proyectos sin partner (como Banorte): todos van como AWS y la tarjeta se llama «Costo interno AWS», sin presupuesto ni porcentajes.", "El costo de cada persona sale de su Default Cost Rate; si está en USD se convierte a MXN con el tipo de cambio que Salesforce muestra en sus propios montos.", "Las personas se cruzan con su cuenta (AWS o partner) aunque solo tengan timecards."]}, {"version": "0.9.3", "date": "2026-11-24", "changes": ["Proyectos nuevos: el script saca el PR de las ligas de reportes de la propia página y, si no lo encuentra, lo pide SIN valor por defecto (antes ofrecía el último PR y se mezclaban proyectos).", "Antes de subir, comprueba que los reportes sean del proyecto en pantalla; si no, no sube nada y explica por qué.", "El motor ignora capturas cuyos timecards no coinciden con el proyecto del encabezado."]}, {"version": "0.9.2", "date": "2026-11-23", "changes": ["GAAP revenue: las personas del partner usan su Default Cost Rate (Global Task MXN 1,600/h) en lugar de la tarifa del rate card."]}, {"version": "0.9.1", "date": "2026-11-23", "changes": ["GAAP revenue = horas planeadas en el planner × tarifa de cada persona, para todos los meses (ya no mezcla horas reales). Incluye facturables y no facturables, separado AWS y partner, y se compara contra «PI Planned Revenue» de Salesforce.", "El script abre la pestaña Financials del proyecto, lee Investment Booking, Spent y Remaining (total y AWS), costos, margen y PI Planned Revenue, y regresa a Overview.", "Tarjetas «Financials (Salesforce)» en el cockpit."]}, {"version": "0.9.0", "date": "2026-11-22", "changes": ["Comentarios en cada alerta para anotar cómo se resolvió (se guardan en el navegador).", "Presupuesto del partner (estimado): horas aprobadas, en Saved y planeadas, su monto con la tarifa y la tarifa máxima para que alcance el presupuesto.", "Revenue estimado por mes: horas reales y del planner por persona y mes, tarifa, monto y totales, separado AWS y partner. Las tarifas que falten se escriben a mano.", "La tarifa del partner ya no se calcula como presupuesto ÷ 200 h: esas 200 h son las aprobadas, no las contratadas.", "Tarifas leídas de Salesforce: revenue con Bill Rate o el rate card del rol, Investment con el Investment Rate y costo del partner con su Default Cost Rate (Global Task MXN 1,600/h).", "AWS y partner se separan por la cuenta del Contact; si falta, por el costo en USD de los empleados AWS.", "El script vuelve a leer las Assignments incompletas y toma la liga del Resource para leer a todas las personas."]}, {"version": "0.8.0", "date": "2026-11-22", "changes": ["Tarifas automáticas: después de los reportes, el script abre cada Assignment (Bill Rate, Cost Rate, Resource) y cada persona (Default Cost Rate, si es diaria, Account, External Resource) en una pestaña, lo lee y la cierra.", "Lo leído se guarda 7 días en el navegador, para no abrir las mismas pestañas en cada captura."]}, {"version": "0.7.7", "date": "2026-11-22", "changes": ["Simulador: el doble clic ya abre el editor de la celda (Tampermonkey no aceptaba su ventana en el evento).", "Las filas se identifican una vez y después se usan sus IDs, así la verificación no se confunde cuando el planner se desplaza.", "Si una celda falla, se detiene y dice cuántas alcanzó a escribir."]}, {"version": "0.7.6", "date": "2026-11-22", "changes": ["Simulador: encuentra las filas como discoverIds de los scripts de consola del planner (id de la fila y nombre a la misma altura) y espera a que todas las asignaciones estén dibujadas.", "Edición de celdas igual que los scripts probados: centrar la celda, doble clic, escribir y Enter."]}, {"version": "0.7.5", "date": "2026-11-22", "changes": ["Simulador: el panel muestra la versión del script y por qué no encuentra cada celda.", "Con 0 celdas el botón queda desactivado y ya no dice «quedaron como el escenario»."]}, {"version": "0.7.4", "date": "2026-11-22", "changes": ["El userscript muestra su historial de versiones: clic en «vX.Y.Z · cambios», debajo del botón naranja.", "El historial del userscript y el del cockpit salen del mismo archivo, así siempre dicen lo mismo."]}, {"version": "0.7.3", "date": "2026-11-22", "changes": ["Simulador: busca las celdas del planner igual que la lectura del planner (antes no encontraba ninguna) y deja en la consola por qué no ve una celda."]}, {"version": "0.7.2", "date": "2026-11-22", "changes": ["Simulador: el escenario se toma hasta que el planner dibuja su tabla. Antes lo tomaba la página intermedia, que redirige, y el panel no aparecía."]}, {"version": "0.7.1", "date": "2026-11-22", "changes": ["Simulador del planner en el cockpit: fecha de cierre, recortar o recorrer, efecto por asignación y celdas que cambian.", "«Aplicar en el planner» abre el planner del proyecto y muestra celda por celda el valor actual y el nuevo. Solo escribe si confirmas; después verifica cada celda y avisa si el planner movió horas en otras semanas. El Save lo das tú."]}, {"version": "0.7.0", "date": "2026-11-22", "changes": ["Planner: cada captura se guarda con su hora y el motor las junta. Por cada semana usa la captura más reciente que la incluya, así no se pierde el plan de semanas pasadas aunque «Included dates» empiece después."]}, {"version": "0.6.9", "date": "2026-11-22", "changes": ["Primer planner cargado (12 asignaciones desde el 27-sep): línea del plan en la gráfica y alertas de horas después del cierre.", "Las alertas del planner dicen si la asignación es facturable o no facturable, y muestran la fecha de inicio de cada semana."]}, {"version": "0.6.8", "date": "2026-11-22", "changes": ["En el planner sale un solo botón: si el planner tiene el suyo, la página de Salesforce esconde el repetido."]}, {"version": "0.6.7", "date": "2026-11-22", "changes": ["El script también corre en /apex/plannerscheduler, la dirección a la que redirige el Project Planner (antes no se activaba ahí).", "El ID del proyecto se toma de dimensionId en el planner."]}, {"version": "0.6.6", "date": "2026-11-22", "changes": ["La pestaña del planner muestra un aviso con lo que va haciendo y solo se cierra si salió bien.", "«Generate Fixed Price Milestones» se lee como sí/no (Salesforce lo da como texto)."]}, {"version": "0.6.5", "date": "2026-11-22", "changes": ["Botón «PSA Planner» en la página del planner dentro de Salesforce: abre el planner en su pestaña, lo lee, lo sube y la cierra.", "«PSA Cockpit» espera a que la página del proyecto termine de cargar antes de leer el encabezado."]}, {"version": "0.6.4", "date": "2026-11-22", "changes": ["Alertas: casilla «Resuelto» por alerta y filtro «Resueltas». Se guarda en el navegador; si la siguiente captura ya no trae la alerta, desaparece sola.", "El botón «PSA Planner» aparece aunque el planner se abra dentro de Salesforce (va en un marco).", "Encabezado: los valores (EM, Account, Bookings) se leen del texto visible del campo."]}, {"version": "0.6.3", "date": "2026-11-22", "changes": ["El encabezado lee los nombres del equipo (EM, DPM, Resource Manager, Operations Manager) y la barra de arriba (Account, Bookings, Approved Billings).", "Tipo de cobro desde el campo «ProServe Billing Type»."]}, {"version": "0.6.2", "date": "2026-11-22", "changes": ["Los reportes se leen completos: el script achica la vista para que Lightning dibuje todas las columnas (faltaban horas y montos).", "El motor ignora una captura con columnas incompletas y usa la última buena, en vez de detener la publicación."]}, {"version": "0.6.1", "date": "2026-11-22", "changes": ["Los reportes se abren con la dirección normal de Lightning (/lightning/r/Report/…?fv0=PR); la dirección interna fallaba sola."]}, {"version": "0.6.0", "date": "2026-11-22", "changes": ["Los reportes se leen en una pestaña normal que se abre y se cierra sola (el iframe oculto hacía fallar a Lightning).", "El botón muestra la versión para confirmar que el userscript está al día."]}, {"version": "0.5.2", "date": "2026-11-22", "changes": ["El userscript ya no se ejecuta dentro de los reportes ocultos (eso tumbaba Lightning con el error alohaOrigin).", "Si Lightning falla en un reporte, lo reintenta una vez en lugar de esperar 75 s.", "El motor ignora capturas donde falló el reporte de timecards y usa la última completa."]}, {"version": "0.5.1", "date": "2026-11-22", "changes": ["El userscript lee los reportes aunque Tampermonkey corra aislado de la página.", "Si un reporte no carga, el mensaje dice qué vio el script (diagnóstico).", "Recuerda el PR de cada proyecto: solo lo pide la primera vez.", "Nombre del proyecto sin el sufijo «| Project»."]}, {"version": "0.5.0", "date": "2026-11-21", "changes": ["Herramienta regional para los EMs de ProServe LATAM, no solo GBM LZ.", "Repos renombrados: PSA_Cockpit_Data (privado) y PSA_Cockpit (sitio cifrado, awsemjairgarcia.github.io/PSA_Cockpit).", "El logo del cliente sale solo en su proyecto; la portada y la guía llevan el de AWS.", "El botón aparece aunque llegues al proyecto navegando dentro de Salesforce.", "Guía de instalación con el paso «Allow User Scripts» de Chrome."]}, {"version": "0.4.1", "date": "2026-11-21", "changes": ["Página de instalación para EMs (instalar.html) con los 6 pasos.", "El userscript se instala con un clic desde el sitio y se actualiza solo.", "Contraseña del cockpit definida por Jair."]}, {"version": "0.4.0", "date": "2026-11-21", "changes": ["Botón «PSA Planner» en el Project Planner: lee horas planeadas por persona y semana y las sube al repo.", "La gráfica semanal muestra el plan del planner (línea punteada) contra lo real.", "Alerta nueva: horas planeadas en semanas posteriores a la fecha de cierre."]}, {"version": "0.3.1", "date": "2026-11-21", "changes": ["Publicación en el sitio público: el sitio público solo recibe archivos cifrados.", "El repo de código y datos sigue privado; publica con una deploy key limitada al sitio.", "Candado en el pipeline: si una página no está cifrada, no se publica."]}, {"version": "0.3.0", "date": "2026-11-21", "changes": ["Logos de GBM y AWS en el encabezado y en el pie.", "Historial de versiones: clic en la versión del pie.", "Cockpit publicado con contraseña: los datos van cifrados (AES-GCM), sin la clave no se pueden leer.", "Userscript con botón «PSA Cockpit» en la página del proyecto: lee el encabezado y los 3 reportes.", "Subida automática del JSON al repo privado y regeneración con GitHub Actions."]}, {"version": "0.2.0", "date": "2026-11-21", "changes": ["Colector en consola: lee los reportes por iframe, sin exportar a mano.", "El motor toma psa-raw_*.json de Descargas y lo archiva en data/.", "Cockpit oscuro con gauges, horas por semana, horas por persona y alertas con filtro.", "Alertas de horas fuera de fecha agrupadas por persona."]}, {"version": "0.1.0", "date": "2026-11-21", "changes": ["Primera versión: snapshot JSON, 10 reglas de alertas y cockpit HTML.", "Lectura del reporte pegado en Excel con corrección de fechas día/mes."]}];
  // </changelog>
  const REPO = 'AWSEMJairGarcia/PSA_Cockpit_Data';
  const COCKPIT_URL = 'https://awsemjairgarcia.github.io/PSA_Cockpit/';
  const REPORTS = {
    timecards: { id: '00O8b000007jLaqEAE', ready: /TCH-\d/ },
    est_vs_actuals: { id: '00O8b000007jMVJEA2', ready: /Sum of Actual Hours/ },
    partner_budget: { id: '00O8b000007jMO7EAM', ready: /Partner Budget Header|No Results|No records/ },
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // The opener tab sits in the background while report tabs work. Chrome throttles timers of hidden tabs (after 5 min,
  // chained timers run about once a minute), so polling for a result can notice it minutes late. Value-change events are
  // not timers: wait on them, with a 1 s ticker only for the status text and the timeout.
  function waitResult(token, maxMs, onTick) {
    return new Promise(resolve => {
      const key = 'psaResult_' + token, t0 = Date.now();
      let done = false, lid = null, iv = null;
      const finish = v => { if (done) return; done = true; try { GM_removeValueChangeListener(lid); } catch (e) { } clearInterval(iv); resolve(v); };
      const take = () => { const r = GM_getValue(key, null); if (r) { GM_setValue(key, null); finish(r); return true; } return false; };
      lid = GM_addValueChangeListener(key, () => { take(); });
      iv = setInterval(() => { if (take()) return; if (onTick) onTick(Math.round((Date.now() - t0) / 1000)); if (Date.now() - t0 > maxMs) finish(null); }, 1000);
      take();
    });
  }
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const log = (...a) => console.log('PSA>', ...a);

  // ---------- page header (Lightning record page, LWC with shadow DOM) ----------
  function deepAll(root, sel, out = []) {
    root.querySelectorAll(sel).forEach(e => out.push(e));
    root.querySelectorAll('*').forEach(e => { if (e.shadowRoot) deepAll(e.shadowRoot, sel, out); });
    return out;
  }
  // Text of a node including what lives inside nested shadow roots (lookup links, formatted values).
  function deepText(n) {
    if (!n) return '';
    if (n.nodeType === 3) return n.textContent;
    if (n.nodeType !== 1 && n.nodeType !== 11) return '';
    if (n.nodeName === 'STYLE' || n.nodeName === 'SCRIPT') return '';
    const kids = [...(n.shadowRoot ? n.shadowRoot.childNodes : []), ...n.childNodes];
    return kids.map(deepText).join(' ');
  }
  // Visible text of a field without its label and the hidden helper texts ("Edit X", "Open X Preview", "Help X").
  function fieldValue(item, label) {
    let t = (item.innerText || '').split('\n').map(x => x.trim()).filter(Boolean);
    t = t.filter(x => x !== label && !/^(Edit|Help|Open) |Preview$|^Change Owner/.test(x));
    return clean(t.join(' '));
  }
  // Text of a field that is not on screen (hidden tab): innerText has no line breaks there, so strip the helper words.
  function hiddenValue(item, label) {
    let t = clean(item.textContent || '');
    if (t.startsWith(label)) t = t.slice(label.length);
    return clean(t.replace(/^Help\s+\S.*?(?=[A-Z0-9])/, '').replace(/(Preview)?Edit .*$/, '').replace(/Preview$/, ''));
  }
  const rendered = el => !!(el && el.getClientRects && el.getClientRects().length);
  function readFields() {
    const fields = {}, onScreen = {};
    for (const lbl of deepAll(document, '.test-id__field-label')) {
      const name = clean(lbl.textContent);
      const item = lbl.closest('.slds-form-element') || lbl.parentElement?.parentElement;
      if (!name || !item) continue;
      const vis = rendered(item);
      // A field seen on screen wins over copies that live in hidden tabs.
      if (name in fields && (onScreen[name] || !vis) && fields[name] !== '') continue;
      const box = item.querySelector('input[type=checkbox], img[alt]');
      fields[name] = box ? (box.checked ?? /true|checked/i.test(box.alt)) : (vis ? fieldValue(item, name) : hiddenValue(item, name));
      onScreen[name] = vis;
    }
    // Highlights bar at the top of the record (Account, Engagement Manager, Bookings, Approved Billings).
    for (const it of deepAll(document, 'records-highlights-details-item')) {
      const lines = (it.innerText || '').split('\n').map(x => x.trim()).filter(Boolean);
      if (lines.length >= 2 && !fields[lines[0]]) fields[lines[0]] = fieldValue(it, lines[0]);
    }
    return fields;
  }
  const usDate = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s || ''); return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null; };
  const money = s => { const m = /([A-Z]{3})\s*(-?[\d,]+(?:\.\d+)?)/.exec(s || ''); return m ? { cur: m[1], n: parseFloat(m[2].replace(/,/g, '')) } : null; };
  const pick = (f, ...names) => { for (const n of names) if (f[n] !== undefined && f[n] !== '') return f[n]; return null; };

  function readHeader() {
    const f = readFields();
    log('campos leídos', JSON.stringify(f));
    const sfid = (location.pathname.match(/pse__Proj__c\/(\w{15,18})/) || [])[1] || null;
    const bookings = money(pick(f, 'Bookings'));
    const billed = money(pick(f, 'Approved Billings'));
    // Label present but empty -> null (really empty in Salesforce); label not found -> omitted (keep known value).
    const role = n => (n in f) ? (clean(String(f[n]).replace(/Open .* Preview/g, '')) || null) : undefined;
    return {
      header: {
        capturado: new Date().toISOString(),
        sfid, url: location.href.split('?')[0],
        pr: pick(f, 'Project ID'),
        nombre: pick(f, 'Project Name') || clean(document.title.replace(/\|.*$/, '')),
        cuenta: pick(f, 'Account'),
        tipo_cobro: pick(f, 'ProServe Billing Type', 'Billing Type'),
        estado: pick(f, 'Stage', 'Status'),
        inicio: usDate(pick(f, 'Start Date')),
        fin_salesforce: usDate(pick(f, 'End Date')),
        moneda: bookings ? bookings.cur : null,
        bookings: bookings ? bookings.n : null,
        facturacion_aprobada: billed ? billed.n : null,
        generate_fixed_price_milestones: (v => typeof v === 'boolean' ? v : /^true$/i.test(v) ? true : /^false$/i.test(v) ? false : null)(f['Generate Fixed Price Milestones']),
        equipo: Object.fromEntries(['Engagement Manager', 'Delivery Practice Manager', 'Resource Manager', 'Technical Lead',
          'Security Lead', 'ProServe Cloud Architect', 'Operations Manager'].map(n => [n, role(n)])),
      },
      fields_found: Object.keys(f).length,
    };
  }

  // ---------- reports through the internal report app (same as the Lightning page) ----------
  const cellText = c => clean(c.innerText);
  const readTables = doc => [...doc.querySelectorAll('table')].map(t =>
    [...t.querySelectorAll('tr')].map(tr => [...tr.querySelectorAll('th,td')].map(cellText)).filter(r => r.some(Boolean)));
  const scrollers = doc => [...doc.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 20 &&
    /auto|scroll/.test(getComputedStyle(e).overflowY));

  // Reports are opened in a real tab (a hidden iframe makes Lightning crash with "alohaOrigin").
  // The same userscript runs in that tab, reads the table, hands the result back via GM storage and closes it.
  function docsOf(doc, out = []) {
    out.push(doc);
    doc.querySelectorAll('iframe').forEach(i => { try { if (i.contentDocument && i.contentDocument.body) docsOf(i.contentDocument, out); } catch (e) { } });
    return out;
  }
  async function readReportHere(job) {
    const ready = new RegExp(job.ready);
    // What Salesforce prints for a report with no rows (new project): "No Results · No records returned".
    const EMPTY = /No Results|No records returned/;
    let doc = null, empty = false;
    for (let s = 0; s < 90 && !doc; s++) {
      await sleep(1000);
      const docs = docsOf(document).filter(d => d.body);
      doc = docs.find(d => ready.test(d.body.innerText)) || null;
      if (!doc) { const e = docs.find(d => EMPTY.test(d.body.innerText)); if (e) { doc = e; empty = true; } }
      // Fallback: the report footer ("Row Counts / Detail Rows") shows once the page finished loading.
      if (!doc && s > 15) doc = docs.find(d => /Detail Rows/.test(d.body.innerText) && d.querySelectorAll('table').length > 1) || null;
      if (!doc && s > 25 && docs.some(d => /Sorry to interrupt/.test(d.body.innerText))) throw new Error('Lightning falló: ' + clean(document.body.innerText).slice(0, 160));
    }
    if (!doc) throw new Error(`no cargó en 90 s · marcos=${docsOf(document).length} · texto=${clean(docsOf(document).map(d => d.body ? d.body.innerText : '').join(' ')).slice(0, 200)}`);
    if (empty) return { ok: true, report_id: job.id, rows: 0, vacio: true, text: doc.body.innerText, tables: [], links: [] };
    // Lightning only renders the columns that fit on screen: shrink the report so every column is drawn.
    for (const d of docsOf(document)) { try { d.documentElement.style.zoom = '0.2'; d.defaultView.dispatchEvent(new Event('resize')); } catch (e) { } }
    await sleep(2500);
    const seen = new Map();
    const collect = () => readTables(doc).forEach((rows, ti) =>
      rows.forEach(r => { const k = ti + '|' + r.join('\u241f'); if (!seen.has(k)) seen.set(k, { t: ti, r }); }));
    collect();
    // Lightning loads only as many rows as fit on screen. Zoom out step by step: the page believes the screen
    // is taller, loads more rows (and draws every column). Stop when a step adds no new rows.
    const bigNow = () => Math.max(0, ...readTables(doc).map(r => r.length));
    const zoomAll = z => { for (const d of docsOf(document)) { try { d.documentElement.style.zoom = String(z); d.defaultView.dispatchEvent(new Event('resize')); } catch (e) { } } };
    const deadline = Date.now() + 110000;
    let flat = 0, prevSeen = seen.size;
    const trail = [];
    for (const z of [0.2, 0.12, 0.08, 0.05, 0.035, 0.025, 0.018, 0.012]) {
      if (Date.now() > deadline) break;
      zoomAll(z);
      await sleep(3500); collect();
      for (const d of docsOf(document)) for (const sc of [d.scrollingElement, ...scrollers(d)].filter(Boolean)) {
        sc.scrollTop = sc.scrollHeight; sc.dispatchEvent(new Event('scroll', { bubbles: true }));
      }
      await sleep(1500); collect();
      trail.push(`${z}:${bigNow()}/${seen.size}`);
      flat = seen.size === prevSeen ? flat + 1 : 0; prevSeen = seen.size;
      if (flat >= 2) break;
    }
    // Then walk every scroller once, in case rows are recycled while scrolling.
    for (const d of docsOf(document)) for (const sc of [d.scrollingElement, ...scrollers(d)].filter(Boolean)) {
      const step = Math.max(150, sc.clientHeight - 60);
      for (let y = 0; y <= sc.scrollHeight && Date.now() < deadline + 30000; y += step) {
        sc.scrollTop = y; sc.dispatchEvent(new Event('scroll', { bubbles: true })); await sleep(200); collect();
      }
    }
    log('relleno de filas (zoom:filas visibles/total)', trail.join(' '));
    const tables = [];
    for (const { t, r } of seen.values()) (tables[t] = tables[t] || []).push(r);
    log('columnas por tabla', tables.filter(Boolean).map(t => t[0].length));
    const links = [...new Map(docsOf(document).flatMap(d => [...d.querySelectorAll('a[href]')])
      .map(a => [recordId(a.getAttribute('href')), { t: clean(a.textContent), id: recordId(a.getAttribute('href')) }])
      .filter(([id, l]) => id && l.t)).values()];
    return { ok: true, report_id: job.id, rows: seen.size, text: doc.body.innerText, tables: tables.filter(Boolean), links };
  }
  // Salesforce record id inside a link (/lightning/r/<Obj>/<id>/view, /lightning/r/<id>/view or /<id>).
  function recordId(href) {
    const m = String(href || '').match(/\/lightning\/r\/(?:\w+\/)?([a-zA-Z0-9]{15,18})\/view|^\/([a-zA-Z0-9]{15,18})(?:[?#]|$)/);
    return m ? (m[1] || m[2]) : null;
  }
  // Same tab mechanism as the reports: open a record page, read its fields and links, close it.
  async function recordTabMode(job) {
    GM_setValue('psaJob', null);
    let res;
    try {
      let f = {}, prev = -1, stable = 0;
      for (let i = 0; i < 45; i++) {
        await sleep(1000); f = readFields();
        const n = Object.keys(f).length;
        stable = n >= 5 && n === prev ? stable + 1 : 0; prev = n;
        if (stable >= 3) break;
      }
      if (Object.keys(f).length < 5) throw new Error('la página no cargó sus campos');
      const links = {};
      for (const lbl of deepAll(document, '.test-id__field-label')) {
        const item = lbl.closest('.slds-form-element') || lbl.parentElement?.parentElement;
        const a = item && (item.querySelector('a[href]') || deepAll(item, 'a[href]')[0]);
        const id = a && recordId(a.getAttribute('href'));
        if (id) links[clean(lbl.textContent)] = id;
      }
      // Lookups may render without href: also read data-recordid / data-id, and keep every Contact (003…) on the page.
      for (const lbl of deepAll(document, '.test-id__field-label')) {
        const name = clean(lbl.textContent);
        if (links[name]) continue;
        const item = lbl.closest('.slds-form-element') || lbl.parentElement?.parentElement;
        const el = item && deepAll(item, '[data-recordid], [data-id], a[href]').find(x => /^(00|a)\w{13,16}$/.test(x.getAttribute('data-recordid') || x.getAttribute('data-id') || '') || recordId(x.getAttribute('href')));
        const id = el && (el.getAttribute('data-recordid') || el.getAttribute('data-id') || recordId(el.getAttribute('href')));
        if (id) links[name] = id;
      }
      const contactos = [...new Map(deepAll(document, 'a[href], [data-recordid]').map(x => {
        const id = x.getAttribute('data-recordid') || recordId(x.getAttribute('href'));
        return [id, { id, t: clean(x.textContent) }];
      }).filter(([id, l]) => id && /^003/.test(id) && l.t)).values()];
      res = { ok: true, id: job.id, fields: f, links, contactos };
    } catch (e) { res = { ok: false, id: job.id, error: e.message }; }
    GM_setValue('psaResult_' + job.token, res);
    setTimeout(() => window.close(), 300);
  }
  async function openRecord(id, status, label) {
    const token = 'rec_' + id + '_' + Date.now();
    GM_setValue('psaJob', { token, id, kind: 'record', ts: Date.now() });
    const tab = GM_openInTab(`${location.origin}/lightning/r/${id}/view`, { active: true, insert: true, setParent: true });
    try {
      const r = await waitResult(token, 60000, n => status(`${label}… ${n}s`));
      return r || { ok: false, id, error: 'la pestaña no respondió en 60 s' };
    } finally { try { tab.close(); } catch (e) { } }
  }
  const RATE_TTL = 7 * 24 * 3600 * 1000;
  async function cachedRecord(id, status, label) {
    const c = GM_getValue('rec_' + id, null);
    // Reuse only complete reads made by this collector generation (older ones missed links / fields).
    if (c && c.v === 3 && Date.now() - c.ts < RATE_TTL && c.r.ok && Object.keys(c.r.fields || {}).length >= 10) return c.r;
    const r = await openRecord(id, status, label);
    if (r.ok) GM_setValue('rec_' + id, { v: 3, ts: Date.now(), r });
    return r;
  }
  // Every Salesforce id with the given key prefix that appears anywhere in the page markup (including shadow DOM):
  // lists drawn by lightning-datatable do not always expose real <a href> links.
  function deepIds(prefixRx) {
    const html = [];
    const walk = root => {
      html.push(root.innerHTML !== undefined ? root.innerHTML : '');
      root.querySelectorAll('*').forEach(e => { if (e.shadowRoot) walk(e.shadowRoot); });
    };
    walk(document.documentElement);
    for (const f of document.querySelectorAll('iframe')) { try { if (f.contentDocument) walk(f.contentDocument.documentElement); } catch (e) { } }
    const rx = new RegExp('(?<![A-Za-z0-9])(' + prefixRx + '[A-Za-z0-9]{12,15})(?![A-Za-z0-9])', 'g');
    return [...new Set(html.join(' ').match(rx) || [])];
  }
  // Assignments straight from the project page: Resourcing tab (and its "View All" list when it is longer).
  async function assignmentsFromProject(status) {
    const grab = () => [...new Map(deepAll(document, 'a[href]').map(a => [recordId(a.getAttribute('href')), { id: recordId(a.getAttribute('href')), t: clean(a.textContent) }])
      .filter(([id, l]) => id && /^a3y/.test(id) && l.t)).values()];
    if (!clickTab('Resourcing')) return [];
    let found = [], prev = -1, stable = 0, viewAll = null;
    for (let i = 0; i < 25; i++) {
      status(`Resourcing… ${i + 1}s`); await sleep(1000);
      found = grab();
      for (const id of deepIds('a3y')) if (!found.some(f => f.id.slice(0, 15) === id.slice(0, 15))) found.push({ id, t: id });
      viewAll = viewAll || deepAll(document, 'a[href]').map(a => a.getAttribute('href')).find(h => /\/related\/[^/]+\/view/.test(h || '') && /assign/i.test(h));
      stable = found.length && found.length === prev ? stable + 1 : 0; prev = found.length;
      if (stable >= 3) break;
    }
    clickTab('Overview');
    log('Resourcing: asignaciones visibles', found.length, viewAll ? 'ver todo: ' + viewAll : '');
    if (viewAll) {
      const r = await openLinks(new URL(viewAll, location.origin).href, status, 'Todas las asignaciones');
      const more = (r.contactos || []).filter(c => /^a3y/.test(c.id));
      if (more.length > found.length) found = more;
      log('lista completa de asignaciones', more.length);
    }
    return found;
  }
  // Rates: every Assignment (Bill Rate, Cost Rate, Resource) and every Contact (Default Cost Rate, Account).
  async function collectRates(reports, status) {
    let asg = [...new Map((reports.est_vs_actuals.links || []).filter(l => /^\[(Non )?Billable\]/.test(l.t)).map(l => [l.id, l])).values()];
    if (!asg.length) {
      // New project: Est vs Actuals has no rows yet. Read the assignments from the project's Resourcing tab.
      asg = await assignmentsFromProject(status);
      if (!asg.length) {
        const sfid = (location.pathname.match(/pse__Proj__c\/(\w{15,18})/) || [])[1];
        for (const rel of ['pse__Assignments__r', 'pse__Assignment__r']) {
          const r = await openLinks(`${location.origin}/lightning/r/pse__Proj__c/${sfid}/related/${rel}/view`, status, 'Lista de asignaciones');
          asg = (r.contactos || []).filter(c => /^a3y/.test(c.id));
          if (asg.length) break;
        }
      }
      log('asignaciones desde el proyecto', asg.length);
    }
    const contacts = new Map();
    const tcLinks = (reports.timecards.links || []);
    const out = { asignaciones: [], contactos: [] };
    let i = 0;
    for (const a of asg) {
      i++;
      const r = await cachedRecord(a.id, status, `Tarifas: assignment ${i}/${asg.length}`);
      out.asignaciones.push({ ...r, nombre: (r.fields && r.fields['Assignment Name']) || a.t });
      const cid = r.ok && (r.links['Resource'] || r.links['Contact'] || (r.fields && r.fields['Contact Id']));
      if (cid) contacts.set(cid, (r.fields && r.fields['Resource']) || a.t.split(' - ').pop());
    }
    for (const l of tcLinks) if (/^003/.test(l.id) && !contacts.has(l.id)) contacts.set(l.id, l.t);
    i = 0;
    for (const [cid, name] of contacts) {
      i++;
      const r = await cachedRecord(cid, status, `Tarifas: persona ${i}/${contacts.size}`);
      out.contactos.push({ nombre: name, ...r });
    }
    log('tarifas', out.asignaciones.length, 'assignments,', out.contactos.length, 'personas', out.asignaciones.length ? '' : '· el reporte Est vs Actuals no trajo ligas a assignments');
    return out;
  }
  async function reportTabMode() {
    const rid = new URLSearchParams(location.search).get('reportId') || (location.pathname.match(/Report\/(00O\w+)/) || [])[1];
    const job = GM_getValue('psaJob', null);
    if (!rid || !job || !rid.startsWith(job.id.slice(0, 15)) || Date.now() - job.ts > 180000) return;
    GM_setValue('psaJob', null);
    let res;
    try { res = await readReportHere(job); } catch (e) { res = { ok: false, report_id: job.id, error: e.message }; }
    GM_setValue('psaResult_' + job.token, res);
    setTimeout(() => window.close(), 300);
  }
  // A report tab that only showed the Salesforce shell (report frame never drew) usually loads fine on a second try.
  async function loadReport(key, cfg, pr, status) {
    let r = await loadReportOnce(key, cfg, pr, status);
    if (!r.ok && /no cargó|no respondió/.test(r.error || '')) {
      log(key, 'reintento: la primera pestaña no dibujó el reporte');
      await sleep(2000);
      r = await loadReportOnce(key, cfg, pr, t => status(t + ' (reintento)'));
    }
    return r;
  }
  async function loadReportOnce(key, cfg, pr, status) {
    const token = key + '_' + Date.now();
    GM_setValue('psaJob', { token, id: cfg.id, ready: cfg.ready.source, ts: Date.now() });
    // Standard Lightning report URL: it wraps the report app in its own frame (opened alone, the app crashes).
    const url = `${location.origin}/lightning/r/Report/${cfg.id}/view?fv0=${encodeURIComponent(pr)}`;
    const tab = GM_openInTab(url, { active: true, insert: true, setParent: true });
    try {
      const res = await waitResult(token, 280000, n => status(`${key}… ${n}s`));
      if (res) { log(key, res.ok ? `${res.rows} filas · columnas ${(res.tables || []).map(t => t[0].length).join('/')}` : 'ERROR ' + res.error); return res; }
      log(key, 'ERROR la pestaña del reporte no respondió en 280 s');
      return { ok: false, report_id: cfg.id, error: 'la pestaña del reporte no respondió en 280 s' };
    } finally { try { tab.close(); } catch (e) { } }
  }
  // ---------- GitHub upload (private repo, token kept only in this browser) ----------
  function gh(method, path, body) {
    const token = GM_getValue('ghToken');
    return new Promise((res, rej) => GM_xmlhttpRequest({
      method, url: `https://api.github.com/repos/${REPO}/contents/${path}`,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      data: body ? JSON.stringify(body) : undefined,
      onload: r => res({ status: r.status, json: (() => { try { return JSON.parse(r.responseText); } catch { return {}; } })() }),
      onerror: rej,
    }));
  }
  const b64utf8 = s => btoa(unescape(encodeURIComponent(s)));
  async function upload(path, text, message) {
    const cur = await gh('GET', path);
    const r = await gh('PUT', path, { message, content: b64utf8(text), ...(cur.status === 200 ? { sha: cur.json.sha } : {}) });
    if (r.status >= 300) throw new Error(`GitHub ${r.status}: ${r.json.message || ''}`);
  }


  // ---------- Project Planner (week view): planned hours per assignment and week ----------
  function readPlanner() {
    const heads = [...document.querySelectorAll('.sch-header-row-middle td.sch-column-header[data-date]')];
    if (!heads.length) throw new Error('No veo las columnas del planner. Espera a que cargue.');
    const cols = heads.map(h => { const m = h.getAttribute('data-date').match(/^(\d{4})(\d{2})(\d{2})/); return `${m[1]}-${m[2]}-${m[3]}`; });
    const colW = heads[0].getBoundingClientRect().width || 1;
    const labels = {};
    let rootIndex = Infinity;
    document.querySelectorAll('[id^="treeview-"][data-recordid]').forEach(r => {
      const span = r.querySelector('.f-tree-node-text');
      const idx = Number(r.getAttribute('data-recordindex'));
      if (!span) return;
      labels[r.getAttribute('data-recordid')] = { label: clean(span.textContent), idx };
      rootIndex = Math.min(rootIndex, idx);
    });
    const rows = [];
    document.querySelectorAll('[id^="PlannerScheduler-timelineview-record-"][data-recordid]').forEach(row => {
      const id = row.getAttribute('data-recordid');
      const info = labels[id];
      if (!info || info.idx === rootIndex) return; // skip the project total row
      const bar = row.querySelector('[id^="PlannerScheduler"][style*="left:"]');
      const cells = [...row.querySelectorAll('.planner-event-bar-cell-text')];
      if (!bar || !cells.length) return;
      const left = parseFloat(((bar.getAttribute('style') || '').match(/left:\s*(-?[0-9.]+)px/) || [0, 0])[1]);
      const start = Math.round(left / colW);
      const semanas = {};
      cells.forEach((c, i) => { const v = parseFloat(clean(c.textContent)); const d = cols[start + i]; if (d && Number.isFinite(v)) semanas[d] = v; });
      rows.push({ record_id: id, asignacion: info.label, facturable: /^\[Billable\]/.test(info.label),
                  persona: info.label.split(' - ').pop(), semanas });
    });
    if (!rows.length) throw new Error('No encontré filas de asignaciones en el planner.');
    return { columnas: cols, asignaciones: rows };
  }

  function banner(t, bad) {
    let d = document.getElementById('psa-banner');
    if (!d) { d = document.createElement('div'); d.id = 'psa-banner'; document.body.appendChild(d); }
    d.style.cssText = `position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99999;padding:12px 20px;border-radius:10px;font:600 15px system-ui;color:#0a0a0a;background:${bad ? '#EF4444' : '#FF9900'};box-shadow:0 6px 20px rgba(0,0,0,.35)`;
    d.textContent = 'PSA Cockpit: ' + t;
  }
  async function runPlanner(auto = false) {
    const b = document.getElementById('psa-cockpit-btn') || { textContent: '', disabled: false };
    if (auto) banner('leyendo el planner… no cierres esta pestaña');
    b.disabled = true;
    try {
      const q = new URLSearchParams(location.search);
      const sfid = (q.get('dimensionId') || q.get('id') || '').slice(0, 15);
      let pr = GM_getValue('pr2_' + sfid) || (prompt('¿Qué PR es este proyecto? (PR-xxxxxx)', '') || '').trim().toUpperCase();
      if (!/^PR-\d{4,}$/.test(pr)) throw new Error('PR inválido; no se subió nada.');
      GM_setValue('pr2_' + sfid, pr);
      let plan = null;
      for (let i = 0; i < 60 && !plan; i++) {
        try { plan = readPlanner(); } catch (e) { if (i === 59) throw e; if (auto) banner(`esperando que cargue el planner… ${i + 1}s · ${e.message}`); await sleep(1000); }
      }
      const msg = `Planner de ${pr}: ${plan.asignaciones.length} asignaciones, semanas ${plan.columnas[0]} a ${plan.columnas[plan.columnas.length - 1]}.\n` +
        'Solo se leen las semanas visibles en «Included dates». ¿Subir?';
      if (!auto && !confirm(msg)) return;
      log('planner', plan.asignaciones.length, 'asignaciones', plan.columnas[0], '→', plan.columnas[plan.columnas.length - 1]);
      const raw = { schema: 1, collector: VERSION, pr, sfid, captured: new Date().toISOString(), planner: plan };
      const text = JSON.stringify(raw);
      // One file per capture (with time): the engine merges them, each covers only its visible weeks.
      const name = `psa-planner_${pr}_${raw.captured.slice(0, 16).replace(':', '')}.json`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click();
      if (GM_getValue('ghToken')) { b.textContent = 'Subiendo…'; await upload(`data/${pr}/${name}`, text, `planner(${pr}): ${raw.captured}`); b.textContent = 'Planner subido ✓'; }
      else b.textContent = 'Descargado ✓ (sin token)';
      if (auto) { GM_setValue('psaPlannerDone', { ok: true, n: plan.asignaciones.length, ts: Date.now() }); banner('planner subido ✓'); }
    } catch (e) {
      if (auto) { GM_setValue('psaPlannerDone', { ok: false, error: e.message, ts: Date.now() }); banner('ERROR · ' + e.message, true); } else alert('PSA Cockpit: ' + e.message);
      log(e);
    } finally {
      if (auto && window.top === window.self && document.getElementById('psa-banner')?.textContent.includes('✓')) setTimeout(() => window.close(), 1500);
      setTimeout(() => { b.disabled = false; b.textContent = `PSA Planner v${VERSION}`; }, 5000);
    }
  }

  // Planner opened inside Lightning (one.app#<base64>): the Visualforce address is inside the hash.
  function plannerAddress() {
    if (!/\/one\/one\.app/.test(location.pathname)) return null;
    try {
      const j = JSON.parse(atob(decodeURIComponent(location.hash.slice(1))));
      const a = j && j.attributes && j.attributes.address;
      return a && /ProjectPlanner/.test(a) ? a : null;
    } catch (e) { return null; }
  }
  async function openPlannerTab() {
    const b = document.getElementById('psa-cockpit-btn');
    b.disabled = true;
    try {
      GM_setValue('psaPlannerDone', null);
      GM_setValue('psaPlannerJob', { ts: Date.now() });
      const tab = GM_openInTab(plannerAddress(), { active: true, insert: true, setParent: true });
      log('planner abierto en pestaña', plannerAddress());
      for (let s = 0; s < 120; s++) {
        await sleep(1000); b.textContent = `Planner… ${s + 1}s`;
        const r = GM_getValue('psaPlannerDone', null);
        if (r) {
          if (r.ok) { try { tab.close(); } catch (e) { } }
          b.textContent = r.ok ? `Planner subido ✓ (${r.n})` : 'Error';
          if (!r.ok) alert('PSA Planner: ' + r.error);
          return;
        }
      }
      alert('PSA Planner: la pestaña del planner no respondió en 120 s. Déjala abierta y mándame una captura de lo que muestra (y su consola).');
    } finally { setTimeout(() => { b.disabled = false; b.textContent = `PSA Planner v${VERSION}`; }, 6000); }
  }

  // ---------- Planner simulator: receive a scenario from the cockpit and apply it cell by cell ----------
  if (location.hostname === 'awsemjairgarcia.github.io') {
    // The cockpit is decrypted with document.open(), which drops window listeners: use a DOM flag instead.
    setInterval(() => {
      const b = document.body;
      if (!b || !b.dataset.psaScenario) return;
      let sc; try { sc = JSON.parse(b.dataset.psaScenario); } catch (e) { return; }
      delete b.dataset.psaScenario;
      GM_setValue('psaScenario', { ...sc, ts: Date.now() });
      b.dataset.psaAck = String(Date.now());
      GM_openInTab(`https://proservecrm--pse.vf.force.com/apex/ProjectPlannerForProject?id=${encodeURIComponent(sc.sfid)}`, { active: true, insert: true });
    }, 500);
    return;
  }
  // discoverIds, same method as GBM/scripts/planner-editor-*.js (proven): timeline rows by id,
  // and each row's name is the left-side cell at the same height.
  function plannerGrid() {
    const heads = [...document.querySelectorAll('.sch-header-row-middle td.sch-column-header[data-date]')];
    const cols = heads.map(h => { const m = h.getAttribute('data-date').match(/^(\d{4})(\d{2})(\d{2})/); return `${m[1]}-${m[2]}-${m[3]}`; });
    const colW = (heads[0] && heads[0].getBoundingClientRect().width) || 1;
    const names = [...document.querySelectorAll('.f-tree-node-text, .x-grid-cell-inner, .sch-resource-name')]
      .map(n => ({ t: clean(n.textContent), top: n.getBoundingClientRect().top }))
      .filter(n => / - /.test(n.t));
    const labels = {};
    document.querySelectorAll('[id^="PlannerScheduler-timelineview-record-"]').forEach(r => {
      const top = r.getBoundingClientRect().top;
      let best = null, diff = 9999;
      for (const n of names) { const d = Math.abs(n.top - top); if (d < diff) { diff = d; best = n; } }
      if (best && diff < 25 && !(best.t in labels)) labels[best.t] = r.id.replace('PlannerScheduler-timelineview-record-', '');
    });
    return { cols, colW, labels };
  }
  // The cell for an assignment and week (week START date), or null if the planner does not draw it.
  const cellWhy = {};
  function plannerCell(g, asignacion, week) {
    const id = g.labels[asignacion];
    if (!id) { cellWhy[asignacion] = 'no encontré la fila con ese nombre'; return null; }
    const row = document.getElementById('PlannerScheduler-timelineview-record-' + id);
    const cells = row ? [...row.querySelectorAll('.planner-event-bar-cell')] : [];
    if (!cells.length) { cellWhy[asignacion] = 'la fila no tiene celdas de horas'; return null; }
    const bar = row.querySelector('[id^="PlannerScheduler"][style*="left:"]');
    const left = bar ? parseFloat(((bar.getAttribute('style') || '').match(/left:\s*(-?[0-9.]+)px/) || [0, 0])[1]) : 0;
    const start = Math.round(left / g.colW);
    const i = g.cols.indexOf(week) - start;
    if (!(i >= 0 && i < cells.length)) { cellWhy[asignacion + ' ' + week] = `semana fuera de la barra (col ${g.cols.indexOf(week)}, inicio ${start}, celdas ${cells.length})`; return null; }
    return cells[i];
  }
  const cellValue = c => parseFloat(clean((c.querySelector('.planner-event-bar-cell-text') || c).textContent)) || 0;
  function rowSnapshot(g, asignacion) {
    const out = {};
    g.cols.forEach(w => { const c = plannerCell(g, asignacion, w); if (c) out[w] = cellValue(c); });
    return out;
  }
  async function writeCell(cell, value) {
    cell.scrollIntoView({ block: 'center', inline: 'center' });
    await sleep(300);
    cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    await sleep(500);
    const input = document.activeElement;
    if (!input || !(input.tagName === 'INPUT' || input.isContentEditable)) throw new Error('no se abrió el editor de la celda');
    if (input.select) input.select();
    document.execCommand('insertText', false, String(value));
    await sleep(150);
    for (const type of ['keydown', 'keyup']) input.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    await sleep(800);
  }
  async function scenarioPanel(sc) {
    let g = null;
    // Wait until the assignment rows are drawn and the count stops changing (the project row comes first).
    let prev = -1, stable = 0;
    for (let i = 0; i < 90; i++) {
      g = plannerGrid();
      const n = Object.keys(g.labels).length;
      stable = n > 1 && n === prev ? stable + 1 : 0; prev = n;
      if (g.cols.length && stable >= 2) break;
      banner(`esperando las filas del planner… ${i + 1}s (${n} filas)`);
      await sleep(1000);
    }
    if (!g.cols.length) return;
    if (document.getElementById('psa-sim') || (!sc.directo && !GM_getValue('psaScenario', null))) return;
    if (!sc.directo) GM_setValue('psaScenario', null);
    // Build the change list against what the planner shows right now.
    const changes = [];
    for (const c of sc.cambios) for (const [w, v] of Object.entries(c.semanas)) {
      const cell = plannerCell(g, c.asignacion, w);
      changes.push({ asignacion: c.asignacion, semana: w, nuevo: v, actual: cell ? cellValue(cell) : null, visible: !!cell });
    }
    const todo = changes.filter(c => c.visible && Math.abs(c.actual - c.nuevo) > 0.004);
    log('simulador DIAG', { columnas: g.cols.slice(0, 3).concat('…', g.cols.slice(-2)), filas: Object.keys(g.labels).length, colW: g.colW, por_que: cellWhy });
    const hidden = changes.filter(c => !c.visible);
    const box = document.createElement('div');
    box.id = 'psa-sim';
    box.style.cssText = 'position:fixed;top:60px;right:16px;z-index:99999;width:560px;max-height:78vh;overflow:auto;background:#16161e;color:#eee;border:1px solid #33334a;border-radius:12px;padding:16px;font:13px system-ui;box-shadow:0 10px 30px rgba(0,0,0,.5)';
    const who = a => a.replace(/^\[(Non )?Billable\] .* - /, m => (/Non/.test(m) ? '[NB] ' : '[B] '));
    box.innerHTML = `<div style="font-weight:700;font-size:15px;color:#FF9900">Simulador PSA Cockpit · ${sc.modo} al ${sc.cierre}</div>
      <div style="color:#aaa;margin:6px 0 10px">${todo.length} celdas cambian${hidden.length ? ` · ${hidden.length} no se ven en el planner (amplía «Included dates»)` : ''}. Nada se ha escrito todavía.</div>
      <table style="width:100%;border-collapse:collapse">${todo.map(c => `<tr><td style="padding:3px 4px;border-bottom:1px solid #26263a">${who(c.asignacion)}</td><td>${c.semana}</td><td style="text-align:right">${c.actual}</td><td style="text-align:center">→</td><td style="text-align:right;color:#FF9900;font-weight:700">${c.nuevo}</td></tr>`).join('')}</table>
      <div style="margin-top:10px;color:#FFB020">Antes de aplicar: si la asignación tiene «Total hours held constant», el planner reparte las horas que quitas en otras semanas. Para un recorte usa «End date held constant».</div>
      ${hidden.length ? `<div style="margin-top:10px;color:#EF4444;font-weight:700">Por qué no veo ${hidden.length} celdas</div>
      <div style="color:#bbb;font-size:12px">Planner: ${g.cols.length} semanas (${g.cols[0] || '—'} a ${g.cols[g.cols.length - 1] || '—'}), ${Object.keys(g.labels).length} filas, ancho de columna ${Math.round(g.colW)} px.</div>
      ${Object.entries(cellWhy).slice(0, 8).map(([k, v]) => `<div style="color:#bbb;font-size:12px">· ${who(k)}: ${v}</div>`).join('')}
      <div style="color:#bbb;font-size:12px">Nombres que busco: ${[...new Set(hidden.map(c => c.asignacion))].slice(0, 2).map(who).join(' | ')}</div>
      <div style="color:#bbb;font-size:12px">Nombres en el planner: ${Object.keys(g.labels).slice(0, 2).map(who).join(' | ')}</div>` : ''}
      <div id="psa-sim-res" style="margin-top:10px"></div>
      <div style="margin-top:12px;display:flex;gap:10px"><button id="psa-sim-go" style="background:#FF9900;border:0;border-radius:999px;padding:9px 16px;font-weight:700;cursor:pointer">Aplicar ${todo.length} celdas</button>
      <button id="psa-sim-x" style="background:#26263a;color:#fff;border:0;border-radius:999px;padding:9px 16px;cursor:pointer">Cancelar</button></div>`;
    document.body.appendChild(box);
    banner('revisa los cambios a la derecha; nada se ha escrito');
    document.getElementById('psa-sim-x').onclick = () => { box.remove(); banner('simulación cancelada, no se escribió nada'); };
    if (!todo.length) {
      const go0 = document.getElementById('psa-sim-go'); go0.disabled = true; go0.style.opacity = '.4'; go0.textContent = 'Nada que aplicar';
      banner(hidden.length ? 'no encontré las celdas: mira el motivo en el panel; no se escribió nada' : 'el planner ya coincide con el escenario', !!hidden.length);
      return;
    }
    document.getElementById('psa-sim-go').onclick = async () => {
      if (!confirm(`¿Escribir ${todo.length} celdas en el planner? Después tú das Save.`)) return;
      const go = document.getElementById('psa-sim-go'); go.disabled = true;
      const res = document.getElementById('psa-sim-res');
      const before = {};
      [...new Set(todo.map(c => c.asignacion))].forEach(a => { before[a] = rowSnapshot(g, a); });
      // Rows are mapped once (g, taken before any scroll); afterwards only record ids are used.
      let n = 0, fail = [];
      for (const c of todo) {
        n++; go.textContent = `Escribiendo ${n}/${todo.length}…`;
        try { const cell = plannerCell(g, c.asignacion, c.semana); if (!cell) throw new Error('celda no visible'); await writeCell(cell, c.nuevo); }
        catch (e) { fail.push(`${who(c.asignacion)} ${c.semana}: ${e.message}`); break; }
      }
      await sleep(2000);
      // Verify only what was attempted: target cells hold the new value and no other week of those rows moved.
      const done = todo.slice(0, n - fail.length);
      const wrong = [], moved = [];
      for (const c of done) { const cell = plannerCell(g, c.asignacion, c.semana); const v = cell ? cellValue(cell) : null; if (v === null || Math.abs(v - c.nuevo) > 0.004) wrong.push(`${who(c.asignacion)} ${c.semana}: quedó ${v}, debía ${c.nuevo}`); }
      for (const a of [...new Set(done.map(c => c.asignacion))]) { const after = rowSnapshot(g, a); for (const w of Object.keys(after)) if (!todo.some(c => c.asignacion === a && c.semana === w) && Math.abs((before[a][w] || 0) - after[w]) > 0.004) moved.push(`${who(a)} ${w}: ${before[a][w]} → ${after[w]}`); }
      if (fail.length) fail.unshift(`Me detuve en la celda ${n} de ${todo.length}. Escritas antes del error: ${done.length}.`);
      log('simulador', { escritas: todo.length - fail.length, fallas: fail, distintas: wrong, redistribuidas: moved });
      res.innerHTML = (wrong.length || fail.length || moved.length)
        ? `<div style="color:#EF4444;font-weight:700">Revisar antes de guardar</div>${[...fail, ...wrong].map(x => `<div>${x}</div>`).join('')}${moved.length ? `<div style="color:#FFB020;margin-top:6px">El planner movió horas en otras semanas (Total hours held constant):</div>${moved.map(x => `<div>${x}</div>`).join('')}` : ''}<div style="margin-top:6px">Si algo no te cuadra, da <b>Reload</b> en el planner sin guardar y nada cambia.</div>`
        : `<div style="color:#22C55E;font-weight:700">Las ${todo.length} celdas quedaron como el escenario.</div><div>Revisa el planner y da <b>Save</b> tú. Si no te convence, <b>Reload</b> sin guardar.</div>`;
      go.textContent = 'Aplicado';
      banner(wrong.length || fail.length || moved.length ? 'revisa los avisos antes de dar Save' : 'listo: revisa y da Save en el planner');
    };
  }
  // The project page's "Report Links" carry the PR in their filter (fv0=PR-xxxxxx).
  function findPR() {
    for (const a of deepAll(document, 'a[href]')) {
      const m = decodeURIComponent(a.getAttribute('href') || '').match(/fv0["']?\s*[:=]\s*["']?(PR-\d{4,})/i);
      if (m) return m[1].toUpperCase();
    }
    return '';
  }
  // ---------- Financials tab of the project (Investment, costs, planned revenue) ----------
  const FIN_RX = /Investment|Revenue|Costs|Margin|Hours|Booking|Billings|EAC|Burned|Remaining|Expense|Invoiced|Billed/;
  function clickTab(name) {
    const tab = deepAll(document, '[role="tab"], a[data-label]').find(t => clean(t.textContent) === name || t.getAttribute('data-label') === name);
    if (tab) tab.click();
    return !!tab;
  }
  async function readFinancials(status) {
    if (!clickTab('Financials')) throw new Error('no encontré la pestaña Financials');
    let f = {};
    for (let i = 0; i < 20; i++) {
      status(`Leyendo Financials… ${i + 1}s`); await sleep(1000);
      f = readFields();
      if (f['ProServe Investment Booking'] !== undefined && f['Internal Costs'] !== undefined) break;
    }
    clickTab('Overview');
    const out = {};
    for (const [k, v] of Object.entries(f)) if (FIN_RX.test(k) && typeof v === 'string') out[k] = v;
    if (!Object.keys(out).length) throw new Error('la pestaña Financials no mostró sus campos');
    return out;
  }
  // ---------- Changelog (same history as the cockpit) ----------
  function showChangelog() {
    let m = document.getElementById('psa-cl');
    if (m) { m.remove(); return; }
    m = document.createElement('div');
    m.id = 'psa-cl';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px';
    const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    m.innerHTML = `<div style="background:#16161e;color:#eee;border:1px solid #33334a;border-radius:14px;width:100%;max-width:540px;max-height:80vh;display:flex;flex-direction:column;overflow:hidden;font:14px system-ui">
      <div style="background:linear-gradient(135deg,#1a1a2e,#16213e);padding:14px 20px;display:flex;justify-content:space-between;align-items:center">
        <div><div style="font-weight:700">Historial de versiones</div><div style="color:#8a8a9a;font-size:12px">PSA Cockpit · userscript y cockpit</div></div>
        <button id="psa-cl-x" style="background:none;border:0;color:#ccc;font-size:24px;cursor:pointer">×</button></div>
      <div style="padding:6px 20px;overflow-y:auto">${CHANGELOG.map((e, i) => `<div style="padding:12px 0;border-bottom:1px solid #26263a">
        <div style="margin-bottom:6px"><span style="font-weight:700;padding:2px 9px;border-radius:6px;background:${i ? '#26263a' : '#FF9900'};color:${i ? '#fff' : '#0a0a0a'}">v${esc(e.version)}</span>
        <span style="color:#8a8a9a;font-size:12px;margin-left:8px">${esc(e.date)}</span>${e.version === VERSION ? '<span style="color:#FF9900;font-size:12px;margin-left:8px">instalada</span>' : ''}</div>
        <ul style="margin:0;padding-left:18px">${e.changes.map(c => `<li style="margin:4px 0;color:#c9c9d6">${esc(c)}</li>`).join('')}</ul></div>`).join('')}</div></div>`;
    m.onclick = e => { if (e.target === m) m.remove(); };
    document.body.appendChild(m);
    document.getElementById('psa-cl-x').onclick = () => m.remove();
  }

  // ---------- Partner specialization: check every partner contact and set it after confirmation ----------
  const SPECS = ['Data', 'AI/ML', 'Migrations', 'Modernization', 'Dev Ops', 'Security, Risk & Compliance', 'Engagement Management', 'Connect', 'SAP'];
  const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  // Runs inside a Contact tab: inline-edit Specialization, save, read it back.
  async function specTabMode(job) {
    GM_setValue('psaJob', null);
    let res;
    try {
      let f = {};
      for (let i = 0; i < 45 && f['Specialization'] === undefined; i++) { await sleep(1000); f = readFields(); }
      if (f['Specialization'] === undefined) throw new Error('no encontré el campo Specialization');
      const before = f['Specialization'];
      if (norm(before) === norm(job.value)) { res = { ok: true, before, after: before, sin_cambio: true }; }
      else {
        const pencil = deepAll(document, 'button').find(b => /^Edit Specialization$/i.test(b.getAttribute('title') || '') && rendered(b));
        if (!pencil) throw new Error('no encontré el lápiz de Specialization (¿permiso de edición?)');
        pencil.click();
        let combo = null;
        for (let i = 0; i < 20 && !combo; i++) {
          await sleep(500);
          combo = deepAll(document, 'lightning-combobox, lightning-picklist').find(c => deepAll(c, 'label').some(l => clean(l.textContent).replace(/^\*\s*/, '') === 'Specialization'));
        }
        if (!combo) throw new Error('no se abrió la lista de Specialization');
        const trigger = deepAll(combo, 'button[role="combobox"], input[role="combobox"], button.slds-combobox__input')[0];
        if (!trigger) throw new Error('no encontré el desplegable');
        trigger.click();
        let opt = null;
        for (let i = 0; i < 20 && !opt; i++) {
          await sleep(300);
          opt = deepAll(document, 'lightning-base-combobox-item, [role="option"]').find(o => norm(o.getAttribute('data-value')) === norm(job.value) || norm(clean(o.textContent)) === norm(job.value));
        }
        if (!opt) {
          const vals = deepAll(document, 'lightning-base-combobox-item, [role="option"]').map(o => clean(o.textContent)).filter(Boolean);
          throw new Error(`«${job.value}» no está en la lista. Opciones: ${vals.slice(0, 20).join(' | ')}`);
        }
        opt.click();
        await sleep(600);
        const save = deepAll(document, 'button').find(b => (b.name === 'SaveEdit' || clean(b.textContent) === 'Save') && rendered(b));
        if (!save) throw new Error('no encontré el botón Save');
        save.click();
        let after = null;
        for (let i = 0; i < 30; i++) {
          await sleep(1000);
          const err = deepAll(document, '.pageLevelErrors, .slds-form-element__help, [role="alert"]').map(e => clean(e.textContent)).filter(Boolean).join(' · ');
          if (err && /error|required|review/i.test(err)) throw new Error('Salesforce no guardó: ' + err.slice(0, 220));
          if (!deepAll(document, 'button').some(b => b.name === 'SaveEdit' && rendered(b))) { after = readFields()['Specialization']; break; }
        }
        if (after === null) throw new Error('el guardado no terminó en 30 s');
        if (norm(after) !== norm(job.value)) throw new Error(`quedó «${after}», debía «${job.value}»`);
        res = { ok: true, before, after };
      }
    } catch (e) { res = { ok: false, error: e.message }; }
    GM_setValue('psaResult_' + job.token, res);
    setTimeout(() => window.close(), res && res.ok ? 600 : 4000);
  }
  // Runs in any Lightning page (related list, search): returns every Contact link (003…) with its text.
  async function linksTabMode(job) {
    GM_setValue('psaJob', null);
    const grab = () => [...new Map(deepAll(document, 'a[href], [data-recordid]').map(x => {
      const id = x.getAttribute('data-recordid') || recordId(x.getAttribute('href'));
      return [id, { id, t: clean(x.textContent || x.getAttribute('title') || '') }];
    }).filter(([id, l]) => id && /^(003|a3y)/.test(id) && l.t)).values()];
    let found = [], prev = -1, stable = 0;
    for (let i = 0; i < 40; i++) {
      await sleep(1000);
      for (const d of docsOf(document)) for (const sc of [d.scrollingElement, ...scrollers(d)].filter(Boolean)) sc.scrollTop = sc.scrollHeight;
      found = grab();
      for (const id of deepIds('(?:003|a3y)')) if (!found.some(f => f.id.slice(0, 15) === id.slice(0, 15))) found.push({ id, t: id });
      stable = found.length && found.length === prev ? stable + 1 : 0; prev = found.length;
      if (stable >= 3) break;
    }
    GM_setValue('psaResult_' + job.token, { ok: true, contactos: found, url: location.href, texto: clean(document.body.innerText).slice(0, 300) });
    setTimeout(() => window.close(), 400);
  }
  async function openLinks(url, status, label) {
    const token = 'links_' + Date.now();
    GM_setValue('psaJob', { token, kind: 'links', url, ts: Date.now() });
    const tab = GM_openInTab(url, { active: true, insert: true, setParent: true });
    try {
      const r = await waitResult(token, 70000, n => status(`${label}… ${n}s`));
      return r || { ok: false, contactos: [], error: 'la pestaña no respondió' };
    } finally { try { tab.close(); } catch (e) { } }
  }
  async function editSpec(contactId, value, status, label) {
    const token = 'spec_' + contactId + '_' + Date.now();
    GM_setValue('psaJob', { token, id: contactId, kind: 'spec', value, ts: Date.now() });
    const tab = GM_openInTab(`${location.origin}/lightning/r/${contactId}/view`, { active: true, insert: true, setParent: true });
    try {
      const r = await waitResult(token, 90000, n => status(`${label}… ${n}s`));
      return r || { ok: false, error: 'la pestaña no respondió en 90 s' };
    } finally { try { tab.close(); } catch (e) { } }
  }
  function guessSpec(c, projectTags) {
    if (/manager/i.test(c.fields['Functional Role'] || '')) return 'Engagement Management';
    const t = String(projectTags || '');
    if (/Connect/i.test(t)) return 'Connect';
    if (/Security/i.test(t)) return 'Security, Risk & Compliance';
    if (/Migrat|Landing Zone|LZA/i.test(t)) return 'Migrations';
    if (/Generative AI|AI\/ML|Machine Learning/i.test(t)) return 'AI/ML';
    if (/Analytics|Data/i.test(t)) return 'Data';
    return '';
  }
  async function runSpecs() {
    const b = document.getElementById('psa-spec-btn');
    const status = t => { b.textContent = t; };
    b.disabled = true;
    try {
      if (clickTab('Overview')) await sleep(1200);
      const f = readFields();
      const nombre = f['Project Name'] || clean(document.title.replace(/\|.*$/, ''));
      const pr = f['Project ID'] || findPR() || GM_getValue('pr2_' + ((location.pathname.match(/pse__Proj__c\/(\w{15})/) || [])[1] || ''), '');
      if (!/^PR-\d{4,}$/i.test(pr || '')) throw new Error('no encontré el PR del proyecto; corre primero «PSA Cockpit».');
      // Assignments come from the Est vs Actuals report; each one links to its Resource (Contact).
      const rep = await loadReport('est_vs_actuals', REPORTS.est_vs_actuals, pr, status);
      if (!rep.ok) throw new Error('no se pudo leer el reporte de asignaciones: ' + rep.error);
      if (!String(rep.text || '').includes(nombre)) throw new Error(`el reporte no es de «${nombre}»`);
      const asg = [...new Map((rep.links || []).filter(l => /^\[(Non )?Billable\]/.test(l.t)).map(l => [l.id, l])).values()];
      const contacts = new Map(), sinContacto = [];
      let i = 0;
      for (const a of asg) {
        i++;
        const r = await cachedRecord(a.id, status, `Asignación ${i}/${asg.length}`);
        const rname = (r.fields && r.fields['Resource']) || a.t.split(' - ').pop();
        const cid = r.ok && ((r.links && r.links['Resource']) || (r.fields && r.fields['Contact Id']) || ((r.contactos || []).find(c => c.t === rname) || {}).id);
        if (cid && !contacts.has(cid)) contacts.set(cid, rname);
        if (!cid) sinContacto.push(rname);
      }
      if (sinContacto.length) {
        const sfid = (location.pathname.match(/pse__Proj__c\/(\w{15,18})/) || [])[1];
        const pool = [];
        for (const rel of ['pse__Assignments__r', 'pse__Assignment__r']) {
          const r = await openLinks(`${location.origin}/lightning/r/pse__Proj__c/${sfid}/related/${rel}/view`, status, 'Lista de asignaciones');
          pool.push(...(r.contactos || []).filter(c => /^003/.test(c.id)));
          if (pool.length) break;
        }
        for (const name of [...new Set(sinContacto)]) {
          let hit = pool.find(c => norm(c.t) === norm(name));
          if (!hit) {
            const r = await openLinks(`${location.origin}/lightning/search?searchInput=${encodeURIComponent(name)}`, status, `Buscando ${name}`);
            hit = (r.contactos || []).find(c => norm(c.t) === norm(name));
          }
          if (hit && !contacts.has(hit.id)) contacts.set(hit.id, name);
        }
        sinContacto.splice(0, sinContacto.length, ...[...new Set(sinContacto)].filter(n => ![...contacts.values()].includes(n)));
      }
      const rows = [];
      i = 0;
      for (const [cid, name] of contacts) {
        i++;
        const r = await openRecord(cid, status, `Persona ${i}/${contacts.size}`);   // fresh read: current value
        if (!r.ok) { rows.push({ cid, name, error: r.error }); continue; }
        const fx = r.fields;
        const partner = /^true/i.test(fx['External Resource'] || '') || /subcontractor/i.test(fx['Functional Role'] || '') ||
          (fx['Account Name'] && !/Amazon|AWS/i.test(fx['Account Name']));
        if (!partner) continue;
        rows.push({ cid, name, firm: fx['Account Name'] || '', role: fx['Functional Role'] || '', current: fx['Specialization'] || '',
                    proposal: fx['Specialization'] || guessSpec({ fields: fx }, f['ProServe Category Tags']) });
      }
      const diag = `${asg.length} asignaciones · ${contacts.size} personas leídas${sinContacto.length ? ` · sin liga al Contact: ${[...new Set(sinContacto)].join(', ')}` : ''}`;
      log('especialidades', diag, JSON.stringify(rows));
      specPanel(pr, nombre, rows, diag);
    } catch (e) { alert('PSA Especialidades: ' + e.message); log(e); }
    finally { b.disabled = false; b.textContent = 'Especialidad partners'; }
  }
  function specPanel(pr, nombre, rows, diag) {
    document.getElementById('psa-spec')?.remove();
    const box = document.createElement('div');
    box.id = 'psa-spec';
    box.style.cssText = 'position:fixed;top:70px;right:16px;z-index:100000;width:720px;max-height:80vh;overflow:auto;background:#16161e;color:#eee;border:1px solid #33334a;border-radius:12px;padding:16px;font:13px system-ui;box-shadow:0 10px 30px rgba(0,0,0,.5)';
    const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const opts = v => ['<option value="">— no cambiar —</option>', ...SPECS.map(x => `<option ${norm(x) === norm(v) ? 'selected' : ''}>${esc(x)}</option>`)].join('');
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-weight:700;font-size:15px;color:#FF9900">Especialidad de partners v${VERSION} · ${esc(pr)}</div>
      <button id="psa-spec-x" style="background:none;border:0;color:#ccc;font-size:22px;cursor:pointer">×</button></div>
      <div style="color:#aaa;margin:6px 0 10px">${esc(nombre)}. Valor actual leído hoy de cada Contact en Salesforce. Revisa la propuesta; nada se escribe hasta que confirmes.<br><span style="font-size:12px">${esc(diag || '')}</span></div>
      <table style="width:100%;border-collapse:collapse"><thead><tr style="color:#999;text-align:left"><th></th><th>Consultor</th><th>Firma · rol</th><th>Actual</th><th>Poner</th><th>Resultado</th></tr></thead>
      <tbody>${rows.map((r, k) => `<tr style="border-top:1px solid #26263a">
        <td><input type="checkbox" data-k="${k}" ${!r.error && norm(r.proposal) !== norm(r.current) && r.proposal ? 'checked' : ''} ${r.error ? 'disabled' : ''}></td>
        <td style="padding:5px 4px">${esc(r.name)}</td><td style="color:#aaa">${esc(r.firm)} · ${esc(r.role)}</td>
        <td style="color:${r.current ? '#22C55E' : '#EF4444'}">${r.error ? '<span style="color:#EF4444">' + esc(r.error) + '</span>' : esc(r.current || 'vacío')}</td>
        <td>${r.error ? '' : `<select data-s="${k}" style="background:#1f1f2c;color:#fff;border:1px solid #33334a;border-radius:6px;padding:3px">${opts(r.proposal)}</select>`}</td>
        <td id="psa-spec-r${k}"></td></tr>`).join('') || '<tr><td colspan="6" style="color:#aaa;padding:8px">Este proyecto no tiene consultores de partner.</td></tr>'}</tbody></table>
      <div style="margin-top:12px;display:flex;gap:10px;align-items:center"><button id="psa-spec-go" style="background:#FF9900;border:0;border-radius:999px;padding:9px 16px;font-weight:700;cursor:pointer">Aplicar en Salesforce</button>
      <span id="psa-spec-msg" style="color:#aaa"></span></div>
      <div id="psa-spec-mail" style="margin-top:12px"></div>`;
    document.body.appendChild(box);
    document.getElementById('psa-spec-x').onclick = () => box.remove();
    document.getElementById('psa-spec-go').onclick = async () => {
      const todo = rows.map((r, k) => ({ r, k, v: (box.querySelector(`[data-s="${k}"]`) || {}).value, on: (box.querySelector(`[data-k="${k}"]`) || {}).checked }))
        .filter(x => x.on && x.v && norm(x.v) !== norm(x.r.current));
      if (!todo.length) { document.getElementById('psa-spec-msg').textContent = 'Nada que cambiar.'; return; }
      if (!confirm(`¿Guardar Specialization en ${todo.length} contacto(s) de Salesforce?\n\n` + todo.map(x => `${x.r.name}: ${x.r.current || 'vacío'} → ${x.v}`).join('\n'))) return;
      const go = document.getElementById('psa-spec-go'); go.disabled = true;
      const done = [];
      let n = 0;
      for (const x of todo) {
        n++;
        const cell = document.getElementById('psa-spec-r' + x.k);
        cell.textContent = 'guardando…';
        const res = await editSpec(x.r.cid, x.v, t => { go.textContent = `${n}/${todo.length} · ${t}`; }, x.r.name);
        cell.innerHTML = res.ok ? `<span style="color:#22C55E">✓ ${esc(res.after)}</span>` : `<span style="color:#EF4444">✗ ${esc(res.error)}</span>`;
        if (res.ok) done.push(`${x.r.name}: ${res.after}`);
      }
      log('especialidades guardadas', done);
      go.textContent = 'Listo';
      document.getElementById('psa-spec-msg').textContent = `${done.length} de ${todo.length} guardados y verificados.`;
      if (done.length) document.getElementById('psa-spec-mail').innerHTML = `<div style="color:#aaa;margin-bottom:4px">Texto para confirmar:</div>
        <textarea style="width:100%;height:90px;background:#1f1f2c;color:#fff;border:1px solid #33334a;border-radius:8px;padding:8px">Hi Evandro, done. I set the specialization for the partner consultants on ${pr} (${nombre}): ${done.join('; ')}. Thanks, Jair</textarea>`;
    };
  }

  // ---------- "Llenar horas": fill hours per week for chosen assignments, without the console ----------
  function fillPanel() {
    document.getElementById('psa-fill')?.remove();
    const g = plannerGrid();
    const rows = Object.keys(g.labels).filter(n => / - /.test(n) && /^\[(Non )?Billable\]|^RR-/.test(n));
    if (!g.cols.length || !rows.length) { alert('PSA: todavía no veo las filas del planner. Espera a que cargue y vuelve a dar clic.'); return; }
    const me = GM_getValue('miNombre', 'Jair Garcia');
    const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const who = a => a.replace(/^\[(Non )?Billable\] .* - /, m => (/Non/.test(m) ? '[NB] ' : '[B] '));
    const first = g.cols.find(w => w >= new Date().toISOString().slice(0, 10)) || g.cols[0];
    const box = document.createElement('div');
    box.id = 'psa-fill';
    box.style.cssText = 'position:fixed;top:60px;right:16px;z-index:99999;width:520px;max-height:80vh;overflow:auto;background:#16161e;color:#eee;border:1px solid #33334a;border-radius:12px;padding:16px;font:13px system-ui;box-shadow:0 10px 30px rgba(0,0,0,.5)';
    const inp = 'background:#1f1f2c;color:#fff;border:1px solid #33334a;border-radius:6px;padding:4px 6px';
    box.innerHTML = `<div style="display:flex;justify-content:space-between"><div style="font-weight:700;font-size:15px;color:#FF9900">Llenar horas v${VERSION}</div>
      <button id="psa-fill-x" style="background:none;border:0;color:#ccc;font-size:22px;cursor:pointer">×</button></div>
      <div style="color:#aaa;margin:6px 0 10px">Pon las horas por semana de cada fila. Primero te enseño celda por celda lo que cambia; nada se escribe hasta que confirmes, y el Save lo das tú.</div>
      <div style="display:flex;gap:12px;margin-bottom:10px">
        <label>Desde la semana<br><select id="psa-fill-from" style="${inp}">${g.cols.map(w => `<option ${w === first ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
        <label>Número de semanas<br><input id="psa-fill-n" type="number" min="1" max="${g.cols.length}" value="10" style="${inp};width:70px"></label></div>
      <table style="width:100%;border-collapse:collapse"><thead><tr style="color:#999;text-align:left"><th>Fila del planner</th><th>Horas/semana</th></tr></thead><tbody>
      ${rows.map((r, k) => `<tr style="border-top:1px solid #26263a"><td style="padding:5px 4px">${esc(who(r))}</td>
        <td><input data-r="${k}" type="number" step="0.5" min="0" placeholder="sin cambio" value="${r.includes(me) ? (/^\[Billable\]/.test(r) ? 6 : 8) : ''}" style="${inp};width:90px"></td></tr>`).join('')}
      </tbody></table>
      <div style="color:#aaa;margin-top:8px">Vacío = no se toca la fila. Las filas tuyas (${esc(me)}) traen 6 facturables y 8 no facturables por semana; cámbialas si quieres.
      Si no apareces, agrégate primero con «+» en el planner (una fila [Billable] y una [Non Billable] con su barra).</div>
      <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap"><button id="psa-fill-go" style="background:#FF9900;border:0;border-radius:999px;padding:9px 16px;font-weight:700;cursor:pointer">Revisar cambios</button>
      <button id="psa-fill-nb" title="Para proyectos sin facturación (FIG): por persona y semana, suma las horas [Billable] a las [Non Billable] y deja [Billable] en 0. El total no cambia." style="background:#26263a;color:#fff;border:1px solid #FF9900;border-radius:999px;padding:9px 16px;font-weight:600;cursor:pointer">Pasar facturable a no facturable</button></div>
      <div style="color:#aaa;margin-top:6px">«Pasar facturable a no facturable» usa «Desde la semana» y «Número de semanas», ignora las horas de arriba y conserva el total de cada persona.</div>`;
    document.body.appendChild(box);
    document.getElementById('psa-fill-x').onclick = () => box.remove();
    document.getElementById('psa-fill-nb').onclick = () => {
      const from = document.getElementById('psa-fill-from').value;
      const n = Math.max(1, parseInt(document.getElementById('psa-fill-n').value, 10) || 1);
      const weeks = g.cols.filter(w => w >= from).slice(0, n);
      const person = a => a.replace(/^.* - /, '');
      const pairs = rows.filter(r => /^\[Billable\]/.test(r)).map(b => ({ b, nb: rows.find(r => /^\[Non Billable\]/.test(r) && person(r) === person(b)) })).filter(x => x.nb);
      if (!pairs.length) { alert('No encontré personas con fila [Billable] y [Non Billable] a la vez.'); return; }
      const alta = [], baja = [], sinCelda = [];
      for (const { b, nb } of pairs) {
        const toNb = {}, toB = {};
        for (const w of weeks) {
          const cb = plannerCell(g, b, w), cn = plannerCell(g, nb, w);
          const hb = cb ? cellValue(cb) : 0;
          if (!(hb > 0)) continue;
          if (!cn) { sinCelda.push(`${person(b)} ${w} (${hb} h)`); continue; }
          toNb[w] = cellValue(cn) + hb; toB[w] = 0;
        }
        if (Object.keys(toNb).length) { alta.push({ asignacion: nb, semanas: toNb }); baja.push({ asignacion: b, semanas: toB }); }
      }
      if (!alta.length) { alert('No hay horas [Billable] que pasar en esas semanas.' + (sinCelda.length ? '\nSin celda [Non Billable]: ' + sinCelda.join(', ') : '')); return; }
      if (sinCelda.length && !confirm(`Estas semanas no tienen celda [Non Billable] (la fecha fin de la asignación no llega) y NO se tocan:\n${sinCelda.join('\n')}\n\nExtiende la fecha fin en el PSA para moverlas. ¿Continuar con el resto?`)) return;
      box.remove();
      // Non Billable cells are written first, so a failure in the middle duplicates hours instead of losing them.
      scenarioPanel({ directo: true, modo: 'pasar facturable a no facturable', cierre: `${weeks[0]} a ${weeks[weeks.length - 1]}`, cambios: alta.concat(baja) });
    };
    document.getElementById('psa-fill-go').onclick = () => {
      const from = document.getElementById('psa-fill-from').value;
      const n = Math.max(1, parseInt(document.getElementById('psa-fill-n').value, 10) || 1);
      const weeks = g.cols.filter(w => w >= from).slice(0, n);
      const cambios = rows.map((r, k) => ({ r, v: box.querySelector(`[data-r="${k}"]`).value }))
        .filter(x => x.v !== '' && !isNaN(parseFloat(x.v)))
        .map(x => ({ asignacion: x.r, semanas: Object.fromEntries(weeks.map(w => [w, parseFloat(x.v)])) }));
      if (!cambios.length) { alert('Escribe las horas de al menos una fila.'); return; }
      box.remove();
      scenarioPanel({ directo: true, modo: `llenar ${weeks.length} semanas`, cierre: `${weeks[0]} a ${weeks[weeks.length - 1]}`, cambios });
    };
  }
  // ---------- UI ----------
  function ui(isPlanner) {
    if (document.getElementById('psa-cockpit-btn')) return;
    const b = document.createElement('button');
    b.id = 'psa-cockpit-btn';
    b.textContent = isPlanner ? `PSA Planner v${VERSION}` : `PSA Cockpit v${VERSION}`;
    b.style.cssText = 'position:fixed;right:22px;bottom:22px;z-index:9999;background:#FF9900;color:#0a0a0a;border:0;border-radius:999px;' +
      'padding:12px 20px;font:700 14px system-ui;box-shadow:0 6px 20px rgba(0,0,0,.35);cursor:pointer';
    b.onclick = isPlanner === 'open' ? openPlannerTab : isPlanner ? () => runPlanner(false) : run;
    b.oncontextmenu = e => { e.preventDefault(); const t = prompt('Token de GitHub (fine-grained, solo PSA_Cockpit_Data, Contents: write). Vacío = borrar.', ''); if (t !== null) GM_setValue('ghToken', t.trim()); };
    document.body.appendChild(b);
    const v = document.createElement('span');
    v.id = 'psa-cockpit-ver';
    v.textContent = `v${VERSION} · cambios`;
    v.title = 'Ver historial de versiones';
    v.style.cssText = 'position:fixed;right:26px;bottom:6px;z-index:9999;font:11px ui-monospace,Menlo,monospace;color:#888;cursor:pointer;border-bottom:1px dotted #888;background:rgba(255,255,255,.85);padding:0 4px;border-radius:4px';
    v.onclick = showChangelog;
    document.body.appendChild(v);
    if (isPlanner === true) {
      const f = document.createElement('button');
      f.id = 'psa-fill-btn';
      f.textContent = 'Llenar horas';
      f.title = 'Llena horas por semana en las filas que elijas, con revisión celda por celda antes de escribir.';
      f.style.cssText = 'position:fixed;right:22px;bottom:74px;z-index:9999;background:#26263a;color:#fff;border:1px solid #FF9900;border-radius:999px;padding:8px 14px;font:600 12px system-ui;cursor:pointer';
      f.onclick = fillPanel;
      document.body.appendChild(f);
    }
    if (isPlanner === false) {
      const e = document.createElement('button');
      e.id = 'psa-spec-btn';
      e.textContent = 'Especialidad partners';
      e.title = 'Revisa la Specialization de los consultores del partner y la corrige en Salesforce (pide confirmación).';
      e.style.cssText = 'position:fixed;right:22px;bottom:74px;z-index:9999;background:#26263a;color:#fff;border:1px solid #FF9900;border-radius:999px;padding:8px 14px;font:600 12px system-ui;cursor:pointer';
      e.onclick = runSpecs;
      document.body.appendChild(e);
    }
  }

  async function run() {
    const b = document.getElementById('psa-cockpit-btn');
    const status = t => { b.textContent = t; };
    b.disabled = true;
    try {
      if (clickTab('Overview')) await sleep(1500);
      let hdr = readHeader();
      for (let i = 0; i < 20 && hdr.fields_found < 5; i++) { status(`Esperando la página… ${i + 1}s`); await sleep(1000); hdr = readHeader(); }
      if (hdr.fields_found < 5) throw new Error('la página del proyecto no terminó de cargar. Espera unos segundos y vuelve a dar clic.');
      const { header, fields_found } = hdr;
      try { header.finanzas = await readFinancials(status); log('finanzas', JSON.stringify(header.finanzas)); }
      catch (e) { log('finanzas ERROR', e.message); }
      log('encabezado', fields_found, 'campos', header);
      const PRX = /^PR-\d{4,}$/i;
      // 1) Project ID field, 2) the page's own report links (fv0=PR-xxxxxx), 3) remembered for THIS project, 4) ask (never a default).
      let pr = header.pr || findPR() || (header.sfid && GM_getValue('pr2_' + header.sfid.slice(0, 15))) || '';
      if (!PRX.test(pr || '')) {
        pr = (prompt(`No encontré el Project ID de «${header.nombre}». Escribe su PR (PR-xxxxxx):`, '') || '').trim().toUpperCase();
        if (!PRX.test(pr)) throw new Error('PR inválido o vacío; no se capturó nada.');
      }
      pr = pr.toUpperCase(); header.pr = pr;
      const raw = { schema: 1, collector: VERSION, pr, captured: new Date().toISOString(), header, reports: {} };
      for (const [k, cfg] of Object.entries(REPORTS)) raw.reports[k] = await loadReport(k, cfg, pr, status);
      // Guard: the reports must belong to the project on screen (a wrong PR returns another project's rows).
      const wrongOnes = Object.entries(raw.reports).filter(([, r]) => r.ok && (r.tables || []).some(t => t.length > 1) && header.nombre && !String(r.text || '').includes(header.nombre)).map(([k]) => k);
      if (wrongOnes.length) throw new Error(`El PR ${pr} no es de «${header.nombre}»: los reportes (${wrongOnes.join(', ')}) traen otro proyecto. No se subió nada. Revisa el PR y vuelve a intentar.`);
      if (header.sfid) GM_setValue('pr2_' + header.sfid.slice(0, 15), pr);
      if (raw.reports.est_vs_actuals.ok) {
        try { raw.tarifas = await collectRates(raw.reports, status); } catch (e) { log('tarifas ERROR', e.message); }
      }
      const text = JSON.stringify(raw);
      const name = `psa-raw_${pr}_${raw.captured.slice(0, 10)}.json`;
      // Local copy always.
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click();
      if (!GM_getValue('ghToken')) {
        status('Descargado ✓ (sin token)');
        alert('JSON descargado. Para subirlo solo al repo, da clic derecho en el botón y pega tu token de GitHub.');
      } else {
        status('Subiendo…');
        await upload(`data/${pr}/${name}`, text, `data(${pr}): captura ${raw.captured}`);
        status('Subido ✓ · se actualiza en ~2 min');
        if (confirm('Datos subidos. El cockpit se regenera en unos 2 minutos. ¿Abrirlo?')) window.open(COCKPIT_URL, '_blank');
      }
      const failed = Object.entries(raw.reports).filter(([, r]) => !r.ok).map(([k]) => k);
      if (failed.length) alert('Ojo: estos reportes fallaron: ' + failed.join(', '));
    } catch (e) {
      status('Error'); alert('PSA Cockpit: ' + e.message); log(e);
    } finally {
      setTimeout(() => { b.disabled = false; b.textContent = `PSA Cockpit v${VERSION}`; }, 6000);
    }
  }

  // Lightning is a single-page app: keep the button present after navigations.
  if (/lightningReportApp\.app|\/lightning\/r\/Report\//.test(location.href)) { reportTabMode(); return; }
  {
    const job = GM_getValue('psaJob', null);
    const here = (location.pathname.match(/\/lightning\/r\/(?:\w+\/)?([a-zA-Z0-9]{15,18})\/view/) || [])[1];
    if (job && job.kind === 'record' && here && here.slice(0, 15) === job.id.slice(0, 15) && Date.now() - job.ts < 120000) { recordTabMode(job); return; }
    if (job && job.kind === 'links' && Date.now() - job.ts < 120000 && location.href.split('#')[0].startsWith(job.url.split('?')[0])) { linksTabMode(job); return; }
    if (job && job.kind === 'spec' && here && here.slice(0, 15) === job.id.slice(0, 15) && Date.now() - job.ts < 120000) { specTabMode(job); return; }
  }
  const IS_PLANNER = location.hostname.includes('--pse.vf.force.com') && /planner/i.test(location.pathname);
  // The planner frame has its own button: tell the Lightning page to hide its duplicate.
  let frameHasButton = false;
  window.addEventListener('message', e => {
    if (e.data === 'psa-planner-frame' && /--pse\.vf\.force\.com$/.test(new URL(e.origin).hostname)) {
      frameHasButton = true;
      const b = document.getElementById('psa-cockpit-btn');
      if (b && b.dataset.mode === 'open' && !b.disabled) { b.remove(); document.getElementById('psa-cockpit-ver')?.remove(); }
    }
  });
  if (IS_PLANNER && window.top !== window.self) setInterval(() => { try { window.parent.postMessage('psa-planner-frame', 'https://proservecrm.lightning.force.com'); } catch (e) { } }, 1500);
  if (IS_PLANNER) {
    const sc = GM_getValue('psaScenario', null);
    const here = (new URLSearchParams(location.search).get('dimensionId') || new URLSearchParams(location.search).get('id') || '').slice(0, 15);
    // Consume the scenario only once the grid is drawn: the first page redirects to /plannerscheduler.
    if (sc && Date.now() - sc.ts < 10 * 60000 && sc.sfid && sc.sfid.slice(0, 15) === here) scenarioPanel(sc);
  }
  if (IS_PLANNER) {
    log('script activo en el planner', location.href.slice(0, 120), window.top === window.self ? '(pestaña)' : '(marco)');
    const job = GM_getValue('psaPlannerJob', null);
    if (job && Date.now() - job.ts < 180000) {
      (async () => {
        for (let i = 0; i < 90 && !document.querySelector('.sch-header-row-middle td.sch-column-header[data-date]'); i++) await sleep(1000);
        if (!document.querySelector('.sch-header-row-middle td.sch-column-header[data-date]') || !GM_getValue('psaPlannerJob', null)) return;
        GM_setValue('psaPlannerJob', null); runPlanner(true);
      })();
    }
  }
  setInterval(() => {
    const mode = IS_PLANNER ? true : plannerAddress() ? (frameHasButton ? null : 'open') : /\/lightning\/r\/pse__Proj__c\//.test(location.pathname) ? false : null;
    let btn = document.getElementById('psa-cockpit-btn');
    if (btn && !btn.disabled && btn.dataset.mode !== String(mode)) { btn.remove(); btn = null; document.getElementById('psa-cockpit-ver')?.remove(); document.getElementById('psa-spec-btn')?.remove(); document.getElementById('psa-fill-btn')?.remove(); }
    if (mode !== null && !btn) { ui(mode); document.getElementById('psa-cockpit-btn').dataset.mode = String(mode); }
  }, 1500);
})();
