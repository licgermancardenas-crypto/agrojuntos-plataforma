/* Vista «decisiones» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

function vistaDecisiones() {
  cargar("decisiones").then(function (D) {
    var A = D.decisiones.filter(function (d) { return d.estado === "abierta"; });
    var C = D.decisiones.filter(function (d) { return d.estado !== "abierta"; });
    document.getElementById("decMeta").textContent =
      D.abiertas + " abiertas · " + D.decididas + " decididas";
    document.getElementById("decIntro").innerHTML =
      "Cada decisión con <b>la cifra que la sostiene</b>, <b>la alternativa " +
      "que se midió y se descartó</b> —con la suya— y <b>la bisagra</b>: lo " +
      "que tendría que cambiar para darla vuelta. Las cifras salen de los " +
      "archivos del pipeline, no de un texto: cuando el dato cambia, la " +
      "decisión que se lee aquí cambia con él.";

    function tarjeta(d) {
      var abierta = d.estado === "abierta";
      return '<div class="card" style="margin-top:12px">' +
        '<div class="h"><h3>' + esc(d.pregunta) + "</h3>" +
        '<span class="eyebrow">' + esc(d.familia) +
        (abierta ? " · sin decidir" : "") + "</span></div>" +
        '<div class="b">' +
        "<p><b>" + (abierta ? "Dónde está hoy" : "Lo que se decidió") +
        ".</b> " + esc(d.respuesta) + "</p>" +
        "<p><b>La alternativa que se midió.</b> " + esc(d.alternativa) +
        (d.alternativa_historica
          ? ' <span class="sub2">Medido el ' +
            esc(d.alternativa_historica.medido_el) + " por " +
            esc(d.alternativa_historica.por) + "; no se recalcula.</span>"
          : "") + "</p>" +
        "<p><b>Qué la daría vuelta.</b> " + esc(d.bisagra) + "</p>" +
        /* De dónde sale la cifra importa —es lo que permite auditarla— pero
           «out/red_elegida.json · build_hubs.py» no le dice nada a quien viene
           a leer una decisión comercial, y puesto en la tarjeta compite con la
           bisagra, que es lo que sí tiene que leerse. Va plegado: quien audita
           lo abre, quien decide no tropieza con él. */
        "<details class='tecnico'><summary>Detalle técnico</summary>" +
        '<p class="sub">Sale de <span class="mono">' + esc(d.fuente) +
        "</span></p></details>" +
        "</div></div>";
    }

    document.getElementById("decLista").innerHTML =
      (A.length
        ? '<div class="card"><div class="h"><h3>Abiertas</h3>' +
          '<span class="eyebrow">' + A.length + "</span></div></div>" +
          A.map(tarjeta).join("")
        : "") +
      (C.length
        ? '<div class="card" style="margin-top:16px"><div class="h">' +
          "<h3>Decididas</h3><span class=\"eyebrow\">" + C.length +
          "</span></div></div>" + C.map(tarjeta).join("")
        : "");

    document.getElementById("decNota").textContent = D.motivo +
      ". Generado el " + D.generado.replace("T", " ") + ".";
  });
}
