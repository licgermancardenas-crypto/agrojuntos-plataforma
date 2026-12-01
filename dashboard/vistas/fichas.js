/* Vista «fichas» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

/* ------------------------------------------------------------ decisiones --
   Lo que se decidió, contra qué se decidió, y qué lo daría vuelta.

   Esta vista no calcula nada: lee `decisiones.json`, que arma
   `build_decisiones.py` a partir de los archivos del pipeline. La cifra que
   aquí se lee es la misma que sostiene la vista de al lado, y cuando el dato
   cambia, cambia sola.

   La regla de contenido está en el script y conviene repetirla aquí, porque es
   lo que separa este módulo de una lámina de conclusiones: una decisión abierta
   se publica con su cifra y su bisagra, nunca con un adjetivo. «Conviene
   expandir al sur» no es un dato aunque se le ponga tipografía de dato. */
/* -------------------------------------------------------------- fichas -- */
/* El padrón de SENASA enlazado con el precio de tienda y la dosis registrada.
   Contesta tres preguntas que hasta ahora vivían en tres archivos distintos:
   qué productos comparten molécula y cuánto se paga de más por la misma
   química, qué usos tiene un producto y a cuánto sale la hectárea, y qué
   conviene usar contra una plaga en un cultivo.

   Los enlaces se guardan una sola vez, hacia arriba —el producto conoce su
   molécula, su cultivo y su plaga— y las listas inversas se arman acá al
   cargar. Guardar las dos direcciones duplicaría el archivo sin agregar nada. */
var FCH = null, FCH_IDX = [], FCH_CUL = {}, FCH_PLA = {};

function fchEtiqueta(t) {
  return { molecula: "Molécula", producto: "Producto",
           cultivo: "Cultivo", plaga: "Plaga" }[t] || t;
}

function fchLink(tipo, clave, texto, extra) {
  return '<a href="#fichas/' + tipo + "/" + encodeURIComponent(clave) + '">' +
         esc(texto || clave) +
         (extra ? ' <span class="sub">' + esc(extra) + "</span>" : "") + "</a>";
}

function fchUsd(v) {
  return v == null ? "" : "US$ " + nf(v, 2);
}

function fchMolecula(k) {
  var m = FCH.moleculas[k];
  if (!m) return "<div class='b'><p>Sin ficha.</p></div>";
  var prods = m.l.map(function (c) { return FCH.productos[c]; })
                 .filter(Boolean);
  var conp = prods.filter(function (p) { return p.p != null; });
  var h = ['<div class="h"><h3>' + esc(k) + "</h3>" +
           '<span class="eyebrow">Molécula</span></div><div class="b">'];
  var t = "<b>" + nf(m.n) + " productos registrados</b> en Perú la llevan " +
          "como ingrediente activo";
  if (m.p && m.P && m.p > 0) {
    t += ", y entre el más barato y el más caro hay <b>" +
         nf(m.P / m.p, 1) + "×</b> por los mismos gramos";
  }
  h.push("<p>" + t + ".</p></div>");

  if (conp.length) {
    h.push('<div class="tw"><table id="tFchMol"></table></div>');
  } else {
    h.push('<div class="b"><p class="sub">Ninguno de sus productos tiene ' +
           "precio público todavía: la comparación se puede hacer cuando " +
           "alguno aparezca en una de las tiendas relevadas.</p></div>");
  }
  /* Todos los productos de la molécula, como lista y no como un párrafo de
     enlaces separados por puntos: con cien nombres corridos no había forma de
     recorrerlos con la vista ni con el teclado. Los doce primeros a la vista y
     el resto plegado. */
  var items = prods.map(function (p) {
    return "<li>" + fchLink("producto", p.n.toUpperCase(), p.n) + "</li>";
  });
  var VISTOS = 12;
  h.push('<div class="b"><p class="eyebrow">Todos los registrados · ' +
         nf(items.length) + '</p><ul class="fchlista">' +
         items.slice(0, VISTOS).join("") + "</ul>" +
         (items.length > VISTOS
           ? '<details class="fchmas"><summary>Ver los ' + nf(items.length) +
             '</summary><ul class="fchlista">' + items.slice(VISTOS).join("") +
             "</ul></details>"
           : "") + "</div>");
  return { html: h.join(""), tabla: conp };
}

function fchProducto(k) {
  var p = FCH.productos[k];
  if (!p) return { html: "<div class='b'><p>No está en el padrón.</p></div>" };
  var h = ['<div class="h"><h3>' + esc(p.n) + "</h3>" +
           '<span class="eyebrow">' + esc(p.c || "Producto") +
           "</span></div><div class=\"b\">"];
  h.push("<p>" + (p.f ? esc(p.f) + " · " : "") +
         (p.t ? "titular <b>" + esc(p.t) + "</b> · " : "") +
         "registro <code>" + esc(p.g || "sin dato") + "</code>.</p>");
  if (p.p != null) {
    h.push("<p>Se importa a <b>" + fchUsd(p.fob) + " el kilo</b> y se vende " +
           "a <b>" + fchUsd(p.p) + "</b>" +
           (p.v ? ", <b>" + nf(p.v, 1) + "×</b> el FOB" : "") + ".</p>");
  } else {
    h.push('<p class="sub">Sin precio público relevado, así que no tiene ' +
           "margen ni costo por hectárea calculado.</p>");
  }
  /* El padron de SENASA nombra las moleculas pero no dice cuanto lleva:
     "ABAMECTINA 18 g/L" y "ABAMECTINA 36 g/L" son el mismo renglon del
     registro y dos productos distintos en la gondola. El numero sale de la
     etiqueta oficial, leida aparte, y se muestra pegado a cada molecula.
     El padron manda sobre QUE lleva; la etiqueta, sobre CUANTO. */
  var conc = {};
  (p.k || []).forEach(function (c) {
    if (c[1] != null) conc[c[0]] =
      (+c[1]).toLocaleString("es-PE", { maximumFractionDigits: 2 }) +
      " " + (c[2] || "");
  });
  var activos = p.a.slice();
  (p.k || []).forEach(function (c) {
    if (activos.indexOf(c[0]) === -1) activos.push(c[0]);
  });
  h.push("<p>Ingrediente activo: " +
         (activos.length ? activos.map(function (a) {
           return fchLink("molecula", a) +
             (conc[a] ? ' <b class="conc">' + esc(conc[a]) + "</b>" : "");
         }).join(" · ") : "sin dato") + "</p>");
  if (p.k && p.k.length) {
    h.push('<p class="sub">La concentración sale de la etiqueta oficial ' +
           "registrada en SENASA, no del padrón.</p>");
  }
  h.push("</div>");
  if (p.u && p.u.length) {
    h.push('<div class="tw"><table id="tFchUsos"></table></div>');
    h.push('<div class="b"><p class="sub">El costo por hectárea marcado ' +
           "<b>est</b> se estimó desde la dosis por cilindro y no compite en " +
           "el orden por precio.</p></div>");
  }
  return { html: h.join(""), usos: p.u || [] };
}

function fchCultivo(k) {
  var ops = FCH_CUL[k] || [];
  var h = ['<div class="h"><h3>' + esc(k) + "</h3>" +
           '<span class="eyebrow">Cultivo</span></div><div class="b">' +
           "<p><b>" + ops.length + " plagas</b> con tratamiento registrado " +
           "y precio público.</p></div>"];
  h.push('<div class="tw"><table id="tFchCul"></table></div>');
  return { html: h.join(""), pares: ops };
}

function fchPlaga(k) {
  var ops = FCH_PLA[k] || [];
  var h = ['<div class="h"><h3>' + esc(k) + "</h3>" +
           '<span class="eyebrow">Plaga</span></div><div class="b">' +
           "<p>Aparece en <b>" + ops.length + " cultivos</b>: " +
           ops.map(function (o) { return fchLink("cultivo", o.c); })
              .join(" · ") + "</p></div>"];
  ops.forEach(function (o, i) {
    h.push('<div class="b"><p class="sub">En ' + esc(o.c) +
           ", de lo más barato a lo más caro</p></div>");
    h.push('<div class="tw"><table id="tFchPla' + i + '"></table></div>');
  });
  return { html: h.join(""), pares: ops };
}

function fchVer(tipo, clave) {
  var caja = document.getElementById("fchFicha");
  var r;
  if (tipo === "molecula") r = fchMolecula(clave);
  else if (tipo === "producto") r = fchProducto(clave);
  else if (tipo === "cultivo") r = fchCultivo(clave);
  else if (tipo === "plaga") r = fchPlaga(clave);
  else { caja.innerHTML = "<div class='b'><p>Sin ficha.</p></div>"; return; }

  caja.innerHTML = r.html;
  document.getElementById("fchSug").innerHTML = "";

  if (tipo === "molecula" && r.tabla && r.tabla.length) {
    tabla(document.getElementById("tFchMol"), [
      { k: "n", t: "Producto", l: 1,
        v: function (p) { return p.n; },
        f: function (p) {
          return fchLink("producto", p.n.toUpperCase(), p.n); } },
      { k: "t", t: "Titular", l: 1, v: function (p) { return p.t || ""; },
        f: function (p) { return esc(p.t || ""); } },
      { k: "p", t: "Tienda US$/kg", v: function (p) { return p.p || 0; },
        f: function (p) { return nf(p.p, 2); } },
      { k: "fob", t: "FOB US$/kg", v: function (p) { return p.fob || 0; },
        f: function (p) { return p.fob == null ? "" : nf(p.fob, 2); } },
      { k: "v", t: "Veces FOB", v: function (p) { return p.v || 0; },
        f: function (p) { return p.v == null ? "" : nf(p.v, 1) + "×"; } },
    ], r.tabla, { sort: "p", asc: true });
  }

  if (tipo === "producto" && r.usos && r.usos.length) {
    tabla(document.getElementById("tFchUsos"), [
      { k: "c", t: "Cultivo", l: 1, v: function (u) { return u[0]; },
        f: function (u) { return fchLink("cultivo", u[0]); } },
      { k: "p", t: "Plaga", l: 1, v: function (u) { return u[1]; },
        f: function (u) { return fchLink("plaga", u[1]); } },
      { k: "co", t: "Costo/ha", v: function (u) { return u[2]; },
        f: function (u) {
          return fchUsd(u[2]) + (u[4] ? ' <span class="sub">est</span>' : ""); } },
      { k: "ca", t: "Carencia", v: function (u) { return +u[3] || 0; },
        f: function (u) { return u[3] ? u[3] + " d" : ""; } },
    ], r.usos, { sort: "co", asc: true });
  }

  if (tipo === "cultivo" && r.pares && r.pares.length) {
    tabla(document.getElementById("tFchCul"), [
      { k: "p", t: "Plaga", l: 1, v: function (o) { return o.p; },
        f: function (o) { return fchLink("plaga", o.p); } },
      { k: "n", t: "Opciones", v: function (o) { return o.n; },
        f: function (o) { return nf(o.n); } },
      { k: "b", t: "Más barato", l: 1,
        v: function (o) { return fchMejor(o) ? fchMejor(o)[0] : ""; },
        f: function (o) {
          var m = fchMejor(o);
          return m ? fchLink("producto", m[0].toUpperCase(), m[0]) : ""; } },
      { k: "co", t: "Costo/ha",
        v: function (o) { var m = fchMejor(o); return m ? m[2] : 0; },
        f: function (o) { var m = fchMejor(o); return m ? fchUsd(m[2]) : ""; } },
    ], r.pares, { sort: "n" });
  }

  if (tipo === "plaga" && r.pares) {
    r.pares.forEach(function (o, i) {
      tabla(document.getElementById("tFchPla" + i), [
        { k: "n", t: "Producto", l: 1, v: function (x) { return x[0]; },
          f: function (x) {
            return fchLink("producto", x[0].toUpperCase(), x[0]); } },
        { k: "a", t: "Activo", l: 1, v: function (x) { return x[1] || ""; },
          f: function (x) { return esc(x[1] || ""); } },
        { k: "co", t: "Costo/ha", v: function (x) { return x[2]; },
          f: function (x) {
            return fchUsd(x[2]) +
                   (x[5] ? ' <span class="sub">est</span>' : ""); } },
        { k: "ca", t: "Carencia", v: function (x) { return +x[3] || 0; },
          f: function (x) { return x[3] ? x[3] + " d" : ""; } },
        { k: "t", t: "Toxicidad", l: 1, v: function (x) { return x[4] || ""; },
          f: function (x) { return esc(x[4] || ""); } },
      ], o.o, { sort: "co", asc: true });
    });
  }
}

/* El más barato es el más barato **con dosis directa**. Las estimadas se
   muestran en la lista pero no encabezan: se midió que dan 0.83 de la directa
   en la mediana, así que premiarían a la que se estimó y no a la que cuesta
   menos. */
function fchMejor(o) {
  var d = o.o.filter(function (x) { return !x[5]; });
  return (d.length ? d : o.o)[0];
}

function fchBuscar() {
  var q = document.getElementById("fchQ").value.trim().toLowerCase();
  var caja = document.getElementById("fchSug");
  if (q.length < 2) { caja.innerHTML = ""; return; }
  var hits = [];
  for (var i = 0; i < FCH_IDX.length && hits.length < 30; i++) {
    if (FCH_IDX[i].n.toLowerCase().indexOf(q) >= 0) hits.push(FCH_IDX[i]);
  }
  caja.innerHTML = hits.length
    ? "<p>" + hits.map(function (h) {
        return fchLink(h.t, h.k, h.n, fchEtiqueta(h.t));
      }).join(" · ") + "</p>"
    : '<p class="sub">Nada con ese nombre.</p>';
}

function vistaFichas() {
  cargar("fichas").then(function (D) {
    FCH = D;
    D.decisiones.forEach(function (o) {
      (FCH_CUL[o.c] = FCH_CUL[o.c] || []).push(o);
      (FCH_PLA[o.p] = FCH_PLA[o.p] || []).push(o);
    });
    Object.keys(D.moleculas).forEach(function (k) {
      FCH_IDX.push({ t: "molecula", k: k, n: k, x: D.moleculas[k].n }); });
    Object.keys(D.productos).forEach(function (k) {
      FCH_IDX.push({ t: "producto", k: k, n: D.productos[k].n,
                     x: D.productos[k].u.length }); });
    Object.keys(FCH_CUL).forEach(function (k) {
      FCH_IDX.push({ t: "cultivo", k: k, n: k, x: FCH_CUL[k].length }); });
    Object.keys(FCH_PLA).forEach(function (k) {
      FCH_IDX.push({ t: "plaga", k: k, n: k, x: FCH_PLA[k].length }); });
    FCH_IDX.sort(function (a, b) { return b.x - a.x; });

    document.getElementById("fchMeta").textContent =
      nf(D.cuenta.moleculas) + " moléculas · " +
      nf(D.cuenta.productos) + " productos · " +
      nf(D.cuenta.pares) + " pares cultivo-plaga";
    document.getElementById("fchIntro").innerHTML =
      "Todo plaguicida que puede venderse legalmente en el Perú, enlazado con " +
      "<b>lo que cuesta traerlo</b>, <b>lo que cuesta en la tienda</b> y " +
      "<b>la dosis que SENASA le registró</b> para cada cultivo y cada plaga. " +
      "Parado en una molécula se ve cuánto se paga de más por la misma " +
      "química; parado en una plaga, qué conviene usar. Es la misma pregunta " +
      "desde cualquier lado.";
    document.getElementById("fchNota").innerHTML =
      "Padrón de SENASA (SIGIA), aduana de SUNAT bajo la Ley 27806 y precio " +
      "público con IGV de cuatro comercios peruanos. De los " +
      nf(D.cuenta.productos) + " productos registrados, " +
      nf(D.cuenta.con_precio) + " tienen precio relevado: el resto aparece " +
      "en el catálogo sin margen ni costo por hectárea, porque no se puede " +
      "calcular lo que no se midió.";

    document.getElementById("fchQ").oninput = fchBuscar;
    fchRutear();
  });
}

/* La ficha vive en el hash igual que la vista, así que un enlace a una
   molécula se puede mandar por correo y abre donde tiene que abrir. */
function fchRutear() {
  if (!FCH) return;
  /* La ruta va antes de «?»: el periodo de las cifras puede venir pegado al
     hash en cualquier vista, y sin apartarlo la última pieza de la ficha se
     llevaría el «?cifras=medido» dentro del nombre. */
  var h = decodeURIComponent(leerHash(location.hash).ruta);
  var p = h.split("/");
  if (p[0] === "fichas" && p.length >= 3) {
    fchVer(p[1], p.slice(2).join("/"));
  } else {
    var m = FCH_IDX.filter(function (x) { return x.t === "molecula"; })[0];
    if (m) fchVer("molecula", m.k);
  }
}
