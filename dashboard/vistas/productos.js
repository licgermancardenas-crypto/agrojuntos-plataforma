/* Vista «productos» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

/* ------------------------------------------------------------ productos -- */
/* Tres preguntas que el resto del sitio no respondía: qué se siembra en cada
   departamento, qué producto se exporta y por qué aduana sale. Las dos
   primeras vienen de fuentes distintas —MIDAGRI para la tierra, SUNAT para el
   embarque— y no se suman entre sí: una mide hectáreas, la otra dólares FOB. */
/* Dos fuentes que miden cosas distintas y no se suman: la superficie es de
   MIDAGRI —hectáreas cosechadas— y el embarque es de SUNAT —dólares FOB—. Lo
   que cambió es de dónde sale el embarque: era la ventana de diez semanas
   anualizada, y son cinco años medidos.

   El corte por departamento del embarque no llega hasta 2026 sino hasta 2024,
   porque es el último año en que SUNAT llenó el ubigeo del manifiesto; y ese
   ubigeo apunta al fundo, no al domicilio fiscal, que es justamente lo que lo
   hace comparable con la hectárea de al lado. Las dos salvedades viajan a la
   vista, porque una cifra sin su salvedad viaja más rápido que la salvedad. */
function vistaProductos() {
  Promise.all([cargar("productos"), cargar("exportaciones/mercado")])
    .then(function (r) {
      REPINTAR.productos = function () { pintarProductos(r[0], r[1]); };
      pintarProductos(r[0], r[1]);
    }).catch(fallo);
}

function pintarProductos(D, E) {
    var m = D.meta;
    var dep = "";                       // "" = todo el país
    var anios = E.anios_con_dato;
    var cerrado = anios.filter(function (a) {
      return a < E.anio_en_curso; }).pop();
    var rango = anios[0] + "–" + anios[anios.length - 1];
    var aduNom = {};                    // código -> nombre y vía
    D.aduanas.forEach(function (a) { aduNom[a.c] = a; });
    var aduMed = E.aduanas.map(function (a) {
      var i = aduNom[a.n] || {};
      return {c: a.n, n: i.n || a.n, via: i.via || "—", fob: a.fob,
              tn: Math.round(a.kg / 1000), emp: a.empresas,
              mezcla: a.mezcla || []};
    });
    var depMed = {};
    E.departamentos.lista.forEach(function (x) { depMed[x.n] = x; });
    var anTer = E.departamentos.anios_usados;

    document.getElementById("proKpis").innerHTML = [
      [nf(m.ha), "hectáreas cosechadas", "en " + nf(m.cultivos) + " cultivos"],
      [D.cultivos[0].n, "mayor superficie", nf(D.cultivos[0].ha) + " ha"],
      [usd(E.por_anio[cerrado].fob), "agroexportación " + cerrado,
       "año cerrado, medido sin extrapolar"],
      [aduMed[0].n, "principal salida",
       pct(100 * aduMed[0].fob / E.total.fob, 0) + " del FOB de " + rango],
    ].map(function (k) {
      return "<div><span class='v'>" + esc(k[0]) + "</span><span class='l'>" +
        k[1] + "</span><span class='s'>" + esc(k[2]) + "</span></div>";
    }).join("");

    /* ---- selector de departamento ---- */
    var deps = Object.keys(D.cult_dep).sort(function (a, b) {
      return a.localeCompare(b, "es"); });
    document.getElementById("fProDep").innerHTML =
      '<option value="">Todo el Perú</option>' +
      deps.map(function (d) {
        return '<option value="' + esc(d) + '">' + esc(d) + "</option>"; }).join("");

    function pintarDep() {
      var cult = dep ? (D.cult_dep[dep] || []) : null;
      var titC = document.getElementById("proCultTit");
      var titE = document.getElementById("proExpTit");

      if (cult) {
        titC.textContent = "Cultivos de " + dep;
        barras(document.getElementById("proCultivos"),
          cult.map(function (c) {
            return { n: c.n, v: c.ha, t: nf(c.ha) + " ha", p: c.pct }; }));
      } else {
        titC.textContent = "Cultivos de mayor superficie del país";
        barras(document.getElementById("proCultivos"),
          D.cultivos.slice(0, 12).map(function (c) {
            return { n: c.n, v: c.ha, t: nf(c.ha) + " ha" }; }));
      }

      /* Qué familias entraron al ampliar el universo arancelario. El total
         de agroexportación subió un 12% de una versión a la otra, y sin
         marcar cuáles son nuevas el salto parece un error del sitio en vez
         de lo que es: capítulos que antes no se contaban. La lista la trae
         `mercado.json` en su bloque `universo`. */
      var NUEVAS = {};
      ((E.universo || {}).familias_ampliacion || []).forEach(function (n) {
        NUEVAS[n] = 1; });
      function marca(n) { return NUEVAS[n] ? n + " · nuevo" : n; }

      var fila = dep ? depMed[dep.toUpperCase()] : null;
      var ex = fila ? fila.familias : null;
      titE.textContent = dep ? "Qué exporta " + dep : "Qué se exporta del país";
      var fuente = ex || E.familias.slice(0, 8).map(function (f) {
        return { n: f.n, v: f.fob }; });
      if (!fuente.length) {
        document.getElementById("proExpDep").innerHTML =
          "<p class='sub'>Sin agroexportación con ubigeo en " +
          anTer.join(", ") + ".</p>";
      } else {
        barras(document.getElementById("proExpDep"),
          fuente.map(function (p) {
            return { n: marca(p.n), v: p.v, t: usd(p.v) }; }));
      }

      document.getElementById("proExpNota").innerHTML = dep
        ? (fila
            ? "<b>" + nf(fila.empresas) + "</b> empresas embarcaron desde " +
              esc(dep) + ": " + usd(fila.fob) + " en " + anTer.join(", ") +
              ", medidos y no anualizados. El origen es el <b>ubigeo del " +
              "manifiesto</b>, que apunta al fundo y no al domicilio fiscal " +
              "—por eso se puede mirar al lado de la hectárea—, y el corte se " +
              "detiene en " + anTer[anTer.length - 1] + " porque es el último " +
              "año en que SUNAT llenó ese campo."
            : "Ninguna operación con ubigeo de " + esc(dep) +
              " en " + anTer.join(", ") + ".")
        : "La superficie es de MIDAGRI y el FOB de SUNAT: miden cosas " +
          "distintas —hectáreas cosechadas y dólares embarcados— y no se " +
          "suman entre sí. El embarque son " + rango + " medidos; el corte " +
          "por departamento se limita a " + anTer.join(", ") + ", que son los " +
          "años con ubigeo en el manifiesto." +
          (((E.universo || {}).por_capitulo || []).length
            ? " Las familias marcadas <b>nuevo</b> entraron al ampliar el " +
              "universo arancelario a " +
              E.universo.por_capitulo.length + " capítulos más —los mayores, " +
              E.universo.por_capitulo.slice(0, 3).map(function (c) {
                return c.n.toLowerCase() + " " + usd(c.fob); }).join(", ") +
              "—: " + usd(E.universo.fob_ampliacion) + " en total, el " +
              pct(E.universo.pct_ampliacion, 0) + " del período, y " +
              E.universo.exportadores_solo_ampliacion + " exportadores que " +
              "antes no aparecían. Sin ellas la medición quedaba 12% por " +
              "debajo de la cifra oficial de MIDAGRI; con ellas, 1.5%."
            : "");

      var tot = cult
        ? cult.reduce(function (a, c) { return a + c.ha; }, 0) : m.ha;
      document.getElementById("proDepMeta").textContent = cult
        ? nf(tot) + " ha en los " + cult.length + " cultivos principales"
        : nf(m.ha) + " ha en " + nf(m.cultivos) + " cultivos";

      tabla(document.getElementById("tCultivos"), cult ? [
        { k: "n", t: "Cultivo", l: 1, f: function (r) {
            return "<b>" + esc(r.n) + "</b>"; } },
        { k: "tipo", t: "Tipo", l: 1, f: function (r) {
            return "<span class='tag'>" +
              (r.tipo === "tran" ? "transitorio" : "permanente") + "</span>"; } },
        { k: "ha", t: "Hectáreas", f: function (r) { return nf(r.ha); } },
        { k: "pct", t: "% del dep.", f: function (r) { return pct(r.pct, 1); } },
        { k: "usd", t: "Mercado de insumos", f: function (r) {
            return usd(r.usd); } },
        { k: "mes", t: "Pico de siembra", f: function (r) { return r.mes; } },
      ] : [
        { k: "n", t: "Cultivo", l: 1, f: function (r) {
            return "<b>" + esc(r.n) + "</b>"; } },
        { k: "ha", t: "Hectáreas", f: function (r) { return nf(r.ha); } },
        { k: "usd", t: "Mercado de insumos", f: function (r) {
            return usd(r.usd); } },
        { k: "usdha", t: "US$ por ha", f: function (r) {
            return nf(r.usdha); } },
        { k: "deps", t: "Departamentos", f: function (r) { return nf(r.deps); } },
        { k: "lider", t: "Dónde se concentra", l: 1, f: function (r) {
            return esc(r.lider) + "<span class='sub2'>" + pct(r.pct, 1) +
              " de la superficie</span>"; } },
      ], cult || D.cultivos, { sort: "ha", pagina: 25 });
    }

    document.getElementById("fProDep").onchange = function () {
      dep = this.value; pintarDep();
      mapaEn("mapPro", dep ? "#dep=" + slugU(dep) : "#peru");
    };
    pintarDep();

    /* ---- qué se exporta ---- */
    /* Familias y no partidas: el agregado de cinco años trabaja por familia,
       que es la unidad con la que se decide una línea de producto. La partida
       vive en el panel exportador, para quien la necesite. */
    tabla(document.getElementById("tProductos"), [
      { k: "n", t: "Producto", l: 1, f: function (r) {
          return "<b>" + esc(r.n) + "</b>"; } },
      { k: "fob", t: "FOB " + rango, f: function (r) { return usd(r.fob); } },
      { k: "kg", t: "Toneladas", f: function (r) {
          return nf(Math.round(r.kg / 1000)); } },
      { k: "empresas", t: "Empresas", f: function (r) {
          return nf(r.empresas); } },
      { k: "pct", t: "% del FOB", f: function (r) { return pct(r.pct, 1); } },
    ], E.familias, { sort: "fob", pagina: 25 });

    /* ---- por dónde sale ---- */
    tabla(document.getElementById("tAduanas"), [
      { k: "n", t: "Aduana", l: 1, f: function (r) {
          return "<b>" + esc(r.n) + "</b><span class='sub2'>código " +
            r.c + "</span>"; } },
      { k: "via", t: "Vía", l: 1, f: function (r) {
          return "<span class='tag'>" + esc(r.via) + "</span>"; } },
      { k: "fob", t: "FOB " + rango, f: function (r) { return usd(r.fob); } },
      { k: "tn", t: "Toneladas", f: function (r) { return nf(r.tn); } },
      { k: "emp", t: "Empresas", f: function (r) { return nf(r.emp); } },
      { k: "lider", t: "Producto principal", l: 1, f: function (r) {
          var p = r.mezcla[0];
          if (!p) return "—";
          return esc(p.n) + "<span class='sub2'>" +
            pct(100 * p.v / r.fob, 1) + " de su FOB</span>"; } },
    ], aduMed, { sort: "fob" });

    /* La mezcla de producto de cada aduana explica por qué existe: Paita es
       café, Pisco es uva. Se despliega al pulsar la fila. */
    var tA = document.getElementById("tAduanas");
    tA.onclick = function (ev) {
      var tr = ev.target.closest("tbody tr");
      if (!tr) return;
      var nombre = (tr.querySelector("td.l b") || {}).textContent;
      var a = aduMed.filter(function (x) { return x.n === nombre; })[0];
      if (!a) return;
      var mezcla = a.mezcla || [];
      document.getElementById("proAduDet").innerHTML =
        "<div class='eyebrow'>Mezcla de producto · " + esc(a.n) + "</div>" +
        "<div class='barras compact' id='proMez'></div>";
      barras(document.getElementById("proMez"), mezcla.map(function (p) {
        return { n: p.n, v: p.v, t: usd(p.v) }; }));
    };

    /* La salvedad que esta nota traía —que el reparto por departamento usaba
       el domicilio fiscal porque en 2026 el ubigeo viene vacío— dejó de
       aplicar: la pantalla ya no se alimenta de las diez semanas de 2026 sino
       del agregado, y el agregado se limita a los años en que el campo viene
       lleno. La salvedad que queda es la contraria y hay que decirla igual:
       el corte territorial se detiene en 2024. */
    document.getElementById("proNota").innerHTML =
      "Superficie cosechada del anuario de producción agrícola de MIDAGRI " +
      "(2023); agroexportación de los microdatos de manifiestos de SUNAT bajo " +
      "la Ley 27806, <b>" + rango + " medidos y sin anualizar</b>. La aduana " +
      "de salida sale del campo <span class='mono'>CADU</span> del manifiesto " +
      "y se nombra con la Tabla 4 del Anexo 01 de SUNAT; el código 370 " +
      "corresponde a Chancay, habilitada el 21 de octubre de 2024 y todavía " +
      "ausente de ese anexo. " +
      "El reparto por departamento se limita a <b>" + anTer.join(", ") +
      "</b>: son los años en que SUNAT llena el ubigeo del manifiesto —el " +
      "100% del FOB— y ese campo apunta al lugar de producción y no a la " +
      "oficina, que es lo que permite mirarlo junto a la hectárea. Desde 2025 " +
      "el campo se apaga y el corte no se extiende: extenderlo sería dibujar " +
      "el mapa de la caída del registro, no el de la producción. " +
      "Las dos mitades de esta pantalla no se suman entre sí: una mide " +
      "hectáreas y la otra dólares embarcados.";
}
