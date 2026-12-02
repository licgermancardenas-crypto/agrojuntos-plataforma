/* Vista «comercio» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

/* -------------------------------------------------------------- comercio -- */
/* Las dos mitades de esta pantalla dejaron de medir lo mismo y conviene
   decirlo donde se piden los datos. La importación de insumos sigue siendo la
   ventana de diez semanas que el sitio anualiza —es lo único que hay—. La
   agroexportación tiene cinco años medidos desde que se bajó el histórico, y
   no había razón para seguir mostrándola extrapolada al lado: se leía como si
   ambas cifras salieran del mismo periodo. Cada una declara el suyo. */
function vistaComercio() {
  Promise.all([cargar("comercio"),
               cargar("exportaciones/mercado"),
               cargar("exportaciones/exportadores_min")])
    .then(function (r) {
      REPINTAR.comercio = function () { pintarComercio(r[0], r[1], r[2]); };
      pintarComercio(r[0], r[1], r[2]);
    }).catch(fallo);
}

/* El último año que ya cerró. El año en curso está incompleto por definición
   —el rezago de regularización— y ponerlo al lado de uno entero inventa una
   caída que no ocurrió. */
function anioCerrado(E) {
  var c = E.anios_con_dato.filter(function (a) { return a < E.anio_en_curso; });
  return c[c.length - 1];
}

function pintarComercio(D, E, W) {
  var m = D.meta, si = m.semanas_imp;
  var anios = E.anios_con_dato, ac = anioCerrado(E);
  var rango = anios[0] + "–" + anios[anios.length - 1];

  /* El periodo elegido arriba mueve la mitad importadora y no la exportadora:
     una cifra medida no se anualiza. El pie de cada KPI dice cuál es cuál. */
  document.getElementById("comKpis").innerHTML = [
    [pFob(m.fob_imp, si), "insumos importados",
     pSuf(si) + ", desde " + si + " semanas medidas"],
    [nf(m.n_imp), "importadores de insumos", "con RUC identificado"],
    [usd(E.por_anio[ac].fob), "agroexportación " + ac,
     "año cerrado, medido sin extrapolar"],
    [nf(E.empresas_con_dato), "agroexportadores", "con RUC, " + rango],
  ].map(function (k) {
    return "<div><span class='v'>" + k[0] + "</span><span class='l'>" +
      k[1] + "</span><span class='s'>" + k[2] + "</span></div>";
  }).join("");

  barras(document.getElementById("comFamilias"),
    D.familias.map(function (r) {
      return { n: r.n, v: r.fob,
               t: pFob(r.fob, si) + " · " + pNum(r.tn, si) + " t" };
    }));

  barras(document.getElementById("comOrigenes"),
    D.origenes.slice(0, 12).map(function (r) {
      return { n: pais(r.n), v: r.fob, t: pFob(r.fob, si) };
    }));

  barras(document.getElementById("comDestinos"),
    E.destinos.slice(0, 12).map(function (r) {
      return { n: pais(r.n), v: r.fob, t: usd(r.fob) };
    }));

  tabla(document.getElementById("tImportadores"), [
    { k: "n", t: "Empresa", l: 1, f: function (r) {
        return "<b>" + esc(r.n) + "</b><span class='sub2'>" + r.r +
          (r.dep ? " · " + esc(r.dep) : "") + "</span>"; } },
    { k: "rubro", p: 2, t: "Rubro", l: 1, f: function (r) {
        return "<span class='tag'>" + esc(r.rubro) + "</span>"; } },
    { k: "fob", t: "CIF " + pSuf(si), f: function (r) {
        return pFob(r.fob, si); } },
    { k: "tn", p: 2, t: "Toneladas", f: function (r) { return pNum(r.tn, si); } },
    { k: "pct", p: 3, t: "% del total", f: function (r) { return pct(r.pct, 2); } },
  ], D.importadores, { sort: "fob", pagina: 25 });

  /* El ranking exportador sale del recorte de cinco años, no de la ventana.
     El departamento que acompaña al RUC es el ubigeo del manifiesto, que
     apunta al fundo: por eso Camposol aparece en La Libertad y no en Lima. */
  var top = W.emp.map(function (e) {
    return { r: e.r, n: e.n, d: e.d, t: e.t, ult: e.a[ac] || 0,
             np: e.np, o: e.o };
  }).sort(function (a, b) { return b.t - a.t; }).slice(0, 100);

  tabla(document.getElementById("tExportadores"), [
    { k: "n", t: "Empresa", l: 1, f: function (r) {
        return "<b>" + esc(r.n) + "</b><span class='sub2'>" + r.r +
          (r.d ? " · " + esc(depNom(r.d)) : "") + "</span>"; } },
    { k: "t", t: "FOB " + rango, f: function (r) { return usd(r.t); } },
    { k: "ult", t: "FOB " + ac, f: function (r) { return usd(r.ult); } },
    { k: "np", t: "Destinos", f: function (r) { return nf(r.np); } },
    { k: "o", t: "Embarques", f: function (r) { return nf(r.o); } },
  ], top, { sort: "t", pagina: 25 });

  document.getElementById("comNota").innerHTML =
    "Esta pantalla junta dos relojes y conviene leerlos por separado. " +
    "<b>La importación de insumos</b> mide " + si + " semanas y las " +
    "anualiza: el mensual y el anual extrapolan esa ventana sin corregir " +
    "estacionalidad, así que son orden de magnitud y no el cierre del año. " +
    "El selector de periodo actúa solo sobre esa mitad. " +
    "<b>La agroexportación</b> ya no se extrapola: son " + rango + " " +
    "medidos sobre " + nf(E.total.semanas) + " semanas de manifiesto y " +
    nf(E.operaciones) + " series de embarque, depuradas de las " +
    "republicaciones con que SUNAT rectifica una declaración ya publicada. " +
    "Por eso no se mueve al cambiar el periodo, y por eso " + anios[anios.length - 1] +
    " no se compara con un año cerrado. El detalle por producto, destino y " +
    "territorio está en <a href='#exportacion'>Exportación</a>. " +
    "Fuente: microdatos de manifiestos de SUNAT, publicados bajo la Ley " +
    "27806 de transparencia. La agroexportación se restringe a los capítulos " +
    "arancelarios 07, 08, 09, 12, 18, 20 y 21: el archivo de aduanas trae la " +
    "exportación completa del país, donde el mineral de cobre y el oro por sí " +
    "solos son el 60% del FOB.";
}
