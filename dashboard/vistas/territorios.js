/* Vista «territorios» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

/* --------------------------------------------------------- territorios -- */
function vistaTerritorios() {
  cargar("territorios").then(function (T) {
    document.getElementById("terMeta").textContent =
      T.length + " núcleos · " +
      T.filter(function (x) { return x.dia; }).length + " de un día";
    tabla(document.getElementById("tTerritorios"), [
      { k: "rank", t: "#", f: function (r) { return r.rank; } },
      { k: "prov", t: "Provincias", l: true, f: function (r) { return esc(r.prov); } },
      { k: "dep", t: "Región", l: true, f: function (r) { return esc(r.dep); } },
      { k: "sam", t: "Mercado anual", f: function (r) { return usd(r.sam); } },
      { k: "cli", t: "Clientes", f: function (r) { return nf(r.cli); } },
      { k: "ha", p: 2, t: "Hectáreas", f: function (r) { return nf(r.ha); } },
      { k: "emp", p: 2, t: "Empresas", f: function (r) { return nf(r.emp); } },
      { k: "exp", p: 2, t: "Agroexport.", f: function (r) { return nf(r.exp); } },
      { k: "hub", t: "Centro", l: true, f: function (r) {
          return r.hub ? esc(r.hub) : "—"; } },
      /* Dos columnas y no una. La promesa vigente es de cuatro horas, pero
         las cifras anteriores de este proyecto se publicaron con vara de dos
         y sin las dos al lado el cambio no se puede leer. */
      { k: "dpr", p: 3, t: "Cartera en promesa", f: function (r) {
          return r.emp ? nf(r.dpr) + " · " +
                 Math.round(100 * r.dpr / r.emp) + "%" : "—"; } },
      { k: "d2h", p: 3, t: "Cartera a <2 h", cls: "faint", f: function (r) {
          return r.emp ? nf(r.d2h) + " · " +
                 Math.round(100 * r.d2h / r.emp) + "%" : "—"; } },
      { k: "horas", p: 2, t: "Horas capital", f: function (r) { return nf(r.horas, 1); } },
      { k: "ext", p: 3, t: "Extensión km", f: function (r) { return nf(r.ext); } },
      { k: "dia", p: 3, t: "Ruta", l: true, f: function (r) {
          return r.dia ? '<span class="tag P">un día</span>'
                       : '<span class="tag">pernocte</span>'; } },
      { k: "mapa", t: "Mapa", l: true, f: function (r) {
          return enlaceMapa("ver", "ter=" + r.rank); } }
    ], T, { sort: "rank", asc: true, pagina: 25 });

    /* Pulsar una fila enfoca su territorio en el mapa de abajo. El enlace
       «ver» de la ultima columna sigue abriendo el atlas completo aparte. */
    var tT = document.getElementById("tTerritorios");
    tT.onclick = function (ev) {
      if (ev.target.closest("a")) return;
      var tr = ev.target.closest("tbody tr");
      if (!tr) return;
      var n = tr.querySelector("td:first-child");
      if (n) mapaEn("mapTer", "#ter=" + n.textContent.trim());
    };
  }).catch(fallo);
}
