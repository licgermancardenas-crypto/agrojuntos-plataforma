/* Vista «empresas» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

function vistaEmpresas() {
  if (EMP) return;
  var tbl = document.getElementById("tEmpresas");
  esqueleto(tbl);

  cargar("empresas").then(function (D) {
    /* El índice de búsqueda se arma aquí y no en el servidor: duplicar el
       nombre normalizado en el JSON agregaba medio megabyte a la descarga
       para ahorrar un recorrido que el navegador hace en milisegundos. */
    var filas = D.filas.map(function (f) {
      var dep = f[3] >= 0 ? D.deps[f[3]] : "";
      var prov = f[4] >= 0 ? D.provs[f[4]] : "";
      return {
        ruc: f[0], n: f[1], c: f[2], dep: dep, prov: prov,
        dist: f[5] >= 0 ? D.dists[f[5]] : "",
        x: f[6] * 1000, i: f[7] * 1000,
        z: f[8] >= 0 ? D.ters[f[8]] : "",
        h: f[9] >= 0 ? D.hubs[f[9]] : "",
        s: (f[1] + " " + f[0] + " " + dep + " " + prov)
             .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      };
    });
    EMP = { d: D, filas: filas, clase: -1, reg: "", ter: "", q: "",
            sem: D.semanas || 10 };
    /* Importador de insumos es la clase 6, pero una empresa del padron agro
       que importa queda clasificada por su clase del padron: se cuenta a
       cualquiera con FOB de importacion registrado. */
    EMP_IMPORTADORES = filas.filter(function (f) {
      return f.c === 6 || f.i > 0; }).length;

    var sel = document.getElementById("fReg");
    sel.innerHTML = '<option value="">Todas las regiones</option>' +
      D.deps.map(function (r) {
        return '<option value="' + esc(r) + '">' + esc(r) + "</option>"; }).join("");

    /* "Fuera de territorio" va al final y no en orden alfabético: es la
       respuesta que más empresas tiene y encabezando la lista tapa a los
       territorios, que es lo que se viene a buscar aquí. */
    var FUERA = "Fuera de territorio";
    var selT = document.getElementById("fTer");
    selT.innerHTML = '<option value="">Todos los territorios</option>' +
      D.ters.filter(function (t) { return t !== FUERA; })
        .map(function (t) {
          return '<option value="' + esc(t) + '">' + esc(t) + "</option>"; }).join("") +
      (D.ters.indexOf(FUERA) >= 0
        ? '<option value="' + esc(FUERA) + '">' + esc(FUERA) + "</option>" : "");
    selT.onchange = function (e) {
      EMP.ter = e.target.value;
      pintarEmpresas();
      /* El rango viaja en el propio catalogo: deducirlo cruzando el texto
         del territorio seria la misma trampa que ya rompio la ubicacion de
         las empresas. */
      var i = D.ters.indexOf(EMP.ter);
      var rk = i >= 0 && D.ters_rank ? D.ters_rank[i] : -1;
      mapaEn("mapEmp", rk > 0 ? "#ter=" + rk : "#peru");
    };

    var CL = ["P", "A", "C", "V", "O", "E", "I"];
    document.getElementById("fClase").innerHTML =
      '<button class="chip" data-c="-1" aria-pressed="true">Todas</button>' +
      D.clases.map(function (n, i) {
        return '<button class="chip" data-c="' + i + '" aria-pressed="false">' +
               esc(n) + "</button>";
      }).join("");

    document.querySelectorAll("#fClase .chip").forEach(function (b) {
      b.onclick = function () {
        EMP.clase = +b.dataset.c;
        document.querySelectorAll("#fClase .chip").forEach(function (o) {
          o.setAttribute("aria-pressed", String(o === b)); });
        pintarEmpresas();
        panelImportadores(EMP.clase === 6);
      };
    });
    var t = null;
    document.getElementById("q").oninput = function (e) {
      clearTimeout(t);
      var v = e.target.value;
      t = setTimeout(function () {
        EMP.q = v.normalize("NFD").replace(/[̀-ͯ]/g, "")
                 .toLowerCase().trim();
        pintarEmpresas();
      }, 140);
    };
    sel.onchange = function (e) { EMP.reg = e.target.value; pintarEmpresas(); };

    pintarEmpresas();
  }).catch(fallo);
}

/* El panel de la subcategoria se arma una sola vez y despues solo se muestra
   u oculta: su cubo pesa 0.45 MB y no hay razon para repedirlo. El estado del
   recorrido —ano, categoria, partida— sobrevive a ocultarlo, de modo que
   volver al chip devuelve al usuario donde estaba. */
var IMP_PANEL = false;
function panelImportadores(mostrar) {
  var caja = document.getElementById("impPanel");
  if (!caja) return;
  caja.hidden = !mostrar;
  if (!mostrar || IMP_PANEL) return;
  IMP_PANEL = true;
  Promise.all([cargar("importaciones/panel"),
               cargar("importaciones/precios")])
    .then(function (r) { IMPPR = r[1]; iniPanelImp(r[0]); })
    .catch(function () { IMP_PANEL = false; });
}
/* Los importadores del directorio. El chip de clase muestra solo los que no
   estan en el padron agro; el universo real incluye a los que si estan y
   ademas importan, y ese es el numero que corresponde declarar. */
var EMP_IMPORTADORES = 0;

/* ---------------------------------------- «Qué importa este mercado» ------
   El bloque deja recorrer mercado → año → categoría → partida → empresa sin
   salir del módulo de empresas. Todo sale de `importaciones/panel`, un cubo de
   0.45 MB que ya trae cada corte sumado, de modo que moverse entre niveles no
   pide nada a la red.

   Dos reglas gobiernan lo que se puede afirmar:

   1. Un año sin semanas descargadas no vale cero. Vale «pendiente de carga»,
      y así se dice. Un año medido en el que nadie importó sí es un cero.
   2. No se compara contra un año que no da para comparar. La variación
      interanual exige dos años completos —45 de 52 semanas archivadas—; si
      alguno no llega, la respuesta es N/D con el motivo a la vista. */
var IMPP = null;
var IMPQ = { vista: "anio", anio: "", cat: "", part: "", tope: 10, q: "",
             serie: "" };

function impCompleto(a) {
  return (IMPP.cobertura_semanas[a] || 0) >= IMPP.semanas_completo;
}
function impMedido(a) { return (IMPP.cobertura_semanas[a] || 0) > 0; }
function impEnCurso(a) { return a === IMPP.anio_en_curso; }

/* Cómo se nombra un año en la interfaz. El año en curso nunca aparece a secas:
   arrastra su «YTD» a todas partes para que nadie lo lea como año cerrado. */
function impEt(a) {
  if (impEnCurso(a)) return a + " YTD";
  return a;
}
function impDiasFalta(a) {
  return (IMPP.dias_sin_cubrir_por_anio || {})[a] || 0;
}

function impPie(a) {
  var s = IMPP.cobertura_semanas[a] || 0;
  if (!s) return "pendiente de carga";
  // Las semanas archivadas no siempre cubren el año entero, así que el pie
  // dice los días que ningún archivo respalda. Cuando faltaban, era porque la
  // semana que cruza el año viene partida en dos archivos y el pipeline solo
  // pedía el entero; recuperados, hoy suele no faltar ninguno.
  var f = impDiasFalta(a);
  var cola = f ? " · faltan " + f + (f > 1 ? " días" : " día") : "";
  if (impEnCurso(a)) return s + " semanas al " + IMPP.ultimo_registro + cola;
  return s + " de 52 semanas archivadas" + cola;
}

/* Variación interanual. Solo entre dos años completos: contra un año a medias
   la cifra diría más de lo que la medición aguanta. */
function impVar(a, valAct, valPrev) {
  var prev = String(+a - 1);
  if (!impCompleto(a)) {
    return "N/D · " + (impEnCurso(a) ? "año en curso" : "año incompleto");
  }
  if (!impMedido(prev)) return "N/D · " + prev + " sin descargar";
  if (!impCompleto(prev)) return "N/D · " + prev + " incompleto";
  if (!valPrev) return "N/D · sin base en " + prev;
  var v = 100 * (valAct - valPrev) / valPrev;
  var f = impDiasFalta(a) + impDiasFalta(prev);
  return (v >= 0 ? "+" : "") + nf(v, 1) + "% vs " + prev +
    (f ? " (faltan " + f + " días entre ambos)" : "");
}

/* Serie temporal de FOB por año. Tres estados de barra, que son tres cosas
   distintas: medida, medida a medias —rayada, no comparable— y sin medir
   —hueco punteado—. */
function impSerie(el, filas, titulo) {
  var mx = Math.max.apply(null, filas.map(function (f) {
    return f.hay ? f.v : 0; }));
  if (!isFinite(mx) || mx <= 0) mx = 1;
  el.innerHTML = '<div class="serie">' + filas.map(function (f) {
    var a = f.a;
    if (!f.hay) {
      return '<div class="sb vacio" title="' + esc(titulo + "\n" + a +
        "\n\nSin semanas descargadas: no hay información para este año") +
        '"><i></i><b>' + a + "</b></div>";
    }
    var par = !impCompleto(a);
    var h = Math.max(2, Math.round(100 * f.v / mx));
    return '<div class="sb' + (par ? " parcial" : "") +
      (f.v > 0 ? "" : " cero") + '" title="' + esc(titulo + "\n" + impEt(a) +
      "\n\nFOB: US$ " + nf(f.v) +
      (f.p !== undefined ? "\nParticipación: " + nf(f.p, 1) + "%" : "") +
      (f.ops !== undefined ? "\nOperaciones: " + nf(f.ops) : "") +
      (f.emp !== undefined ? "\nImportadores: " + nf(f.emp) : "") +
      "\n" + impPie(a)) + '"><i style="height:' + (f.v > 0 ? h : 2) +
      '%"></i><b>' + a + (par ? "*" : "") + "</b></div>";
  }).join("") + "</div>";
}

/* Filas de composición que además llevan a algún lado. Se reutiliza la misma
   rejilla de `.bar` del resto del sitio y solo se agrega la columna del
   indicador, para que un bloque que ahora se puede recorrer siga pareciendo
   el mismo bloque. */
function barrasClic(el, filas, alClic) {
  var mx = Math.max.apply(null, filas.map(function (r) { return r.v; })) || 1;
  el.innerHTML = filas.map(function (r) {
    return '<div class="bar clic" role="button" tabindex="0" data-k="' +
      esc(r.k) + '" title="' + esc(r.tt || "") + '">' +
      '<span class="bn">' + esc(r.n) + "</span>" +
      '<span class="bv mono">' + r.t + "</span>" +
      '<span class="bt"><i style="width:' + (100 * r.v / mx).toFixed(1) +
      '%"></i></span>' +
      '<span class="bp mono">' + pct(r.p, 1) + "</span>" +
      '<span class="bx">&rsaquo;</span></div>';
  }).join("");
  function ir(ev) {
    var f = ev.target.closest(".bar.clic");
    if (f) alClic(f.dataset.k);
  }
  el.onclick = ir;
  el.onkeydown = function (ev) {
    if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ir(ev); }
  };
}

/* ------------------------------------------------------------ controles -- */
function impControles() {
  var sel = document.getElementById("impAnio");
  var esEvol = IMPQ.vista === "evol";
  document.querySelectorAll("#impVista .chip").forEach(function (b) {
    b.setAttribute("aria-pressed", String(b.dataset.v === IMPQ.vista)); });

  sel.innerHTML = IMPP.anios_pedidos.map(function (a) {
    var hay = impMedido(a);
    return '<option value="' + a + '"' + (hay ? "" : " disabled") +
      (a === IMPQ.anio ? " selected" : "") + ">" + impEt(a) +
      (hay ? "" : " · pendiente de carga") + "</option>";
  }).join("");
  document.getElementById("impAnio").hidden = esEvol;
  document.getElementById("impAnioEt").hidden = esEvol;

  var ser = document.getElementById("impSerie");
  ser.hidden = !esEvol;
  document.getElementById("impSerieEt").hidden = !esEvol;
  if (esEvol) {
    var cats = Object.keys(IMPP.cats).sort();
    ser.innerHTML = '<option value="">Mercado total</option>' +
      cats.map(function (c) {
        return '<option value="' + esc(c) + '"' +
          (c === IMPQ.serie ? " selected" : "") + ">" + esc(c) + "</option>";
      }).join("");
  }
}

/* --------------------------------------------------------------- migas --- */
function impMigas() {
  var m = [["Empresas", ""], ["Importaciones", "raiz"]];
  if (IMPQ.cat) m.push([IMPQ.cat, "cat"]);
  if (IMPQ.part) m.push([impNombreParte(IMPQ.part), "part"]);
  var caja = document.getElementById("impMiga");
  caja.innerHTML = m.map(function (x, i) {
    var ult = i === m.length - 1;
    if (!x[1] || ult) return "<span>" + esc(x[0]) + "</span>";
    return '<a href="#" data-n="' + x[1] + '">' + esc(x[0]) + "</a>";
  }).join(' <span class="sep">&rsaquo;</span> ');
  caja.onclick = function (ev) {
    var a = ev.target.closest("a[data-n]");
    if (!a) return;
    ev.preventDefault();
    if (a.dataset.n === "raiz") { IMPQ.cat = ""; IMPQ.part = ""; }
    if (a.dataset.n === "cat") IMPQ.part = "";
    IMPQ.q = ""; IMPQ.tope = 10;
    pintarPanelImp();
  };
}

function impNombreParte(p) {
  var n = IMPP.nombres_partida[p];
  var cod = p.slice(0, 4) + "." + p.slice(4);
  return n ? n + " (" + cod + ")" : "Partida " + cod;
}

/* ---------------------------------------------------- nivel 0 · mercado -- */
function impNivelMercado() {
  var a = IMPQ.anio, T = IMPP.total[a];
  var caja = document.getElementById("impResumen");
  if (!T) {
    caja.innerHTML =
      kpi(nf(EMP_IMPORTADORES), "importadores identificados",
          "con RUC, cruzados contra el padrón") +
      kpi("N/D", "con operación verificada en " + a, "sin información") +
      kpi("N/D", "FOB importado " + a, "año pendiente de carga") +
      kpi("N/D", "operaciones aduaneras", "no hay manifiestos de " + a);
    document.getElementById("impMercadoCat").innerHTML =
      '<p class="sub">Sin información disponible para ' + a + ". Los " +
      "manifiestos de ese año todavía no se descargan, de modo que no hay " +
      "nada que repartir. No es que se haya importado por US$ 0.</p>";
    return;
  }
  caja.innerHTML =
    kpi(nf(EMP_IMPORTADORES), "importadores identificados",
        "con RUC, cruzados contra el padrón") +
    kpi(nf(T.emp), "con operación verificada en " + impEt(a), impPie(a)) +
    kpi(usd(T.fob), "FOB importado " + impEt(a),
        impCompleto(a) ? "año completo, medido" : "año incompleto: " +
          impPie(a)) +
    kpi(nf(T.ops), "operaciones aduaneras", "una fila por declaración");

  var filas = Object.keys(IMPP.cats).map(function (c) {
    var x = IMPP.cats[c].anios[a];
    return x ? { k: c, n: c, v: x.fob, t: usd(x.fob),
                 p: 100 * x.fob / T.fob,
                 tt: c + "\n" + impEt(a) + "\n\nFOB: US$ " + nf(x.fob) +
                   "\nParticipación: " + nf(100 * x.fob / T.fob, 1) +
                   "%\nOperaciones: " + nf(x.ops) + "\nImportadores: " +
                   nf(x.emp) + "\n\nVer detalle" } : null;
  }).filter(Boolean).sort(function (x, y) { return y.v - x.v; });

  barrasClic(document.getElementById("impMercadoCat"), filas, function (c) {
    IMPQ.cat = c; IMPQ.part = ""; IMPQ.tope = 10; IMPQ.q = "";
    pintarPanelImp();
  });
}

/* -------------------------------------------------- nivel 0 · evolución -- */
function impNivelEvolucion() {
  var c = IMPQ.serie;
  var dat = c ? IMPP.cats[c].anios : IMPP.total;
  var nom = c || "Mercado total de insumos";
  var medidos = IMPP.anios_pedidos.filter(impMedido);
  var acum = medidos.reduce(function (s, a) {
    return s + (dat[a] ? dat[a].fob : 0); }, 0);
  var completos = medidos.filter(impCompleto);
  var ult = completos.length ? completos[completos.length - 1] : null;

  document.getElementById("impResumen").innerHTML =
    kpi(nf(medidos.length), "años con información",
        "de los " + IMPP.anios_pedidos.length + " pedidos") +
    kpi(usd(acum), "FOB acumulado medido", "no anualizado ni estimado") +
    kpi(ult ? usd(dat[ult].fob) : "N/D",
        ult ? "FOB " + ult + ", año completo" : "último año completo",
        ult ? impPie(ult) : "ningún año completo descargado") +
    kpi(dat[IMPP.anio_en_curso] ? usd(dat[IMPP.anio_en_curso].fob) : "N/D",
        "FOB " + IMPP.anio_en_curso + " YTD",
        "acumulado al " + IMPP.ultimo_registro + ", año en curso");

  document.getElementById("impMercadoCat").innerHTML = "";
  var ev = document.getElementById("impEvol");
  ev.hidden = false;
  ev.innerHTML = '<div class="eyebrow">Evolución · ' + esc(nom) +
    " · FOB importado</div><div id='impEvolSerie'></div>" +
    "<p class='sub' id='impEvolNota'></p>";

  var tot = IMPP.total;
  impSerie(document.getElementById("impEvolSerie"),
    IMPP.anios_pedidos.map(function (a) {
      var x = dat[a];
      return { a: a, hay: !!x && impMedido(a), v: x ? x.fob : 0,
               ops: x ? x.ops : undefined, emp: x ? x.emp : undefined,
               p: (c && x && tot[a]) ? 100 * x.fob / tot[a].fob : undefined };
    }), nom);

  var sin = IMPP.anios_pedidos.filter(function (a) { return !impMedido(a); });
  var parc = medidos.filter(function (a) { return !impCompleto(a); });
  document.getElementById("impEvolNota").textContent =
    (parc.length ? "* " + parc.map(function (a) {
        return a + " (" + IMPP.cobertura_semanas[a] + " de 52 semanas" +
          (impEnCurso(a) ? ", año en curso" : "") + ")"; }).join(", ") +
      ": años incompletos, no comparables contra uno entero. " : "") +
    (sin.length ? sin.join(" y ") + " aparecen en hueco: sus manifiestos no " +
      "se han descargado. No son años sin importaciones." : "");
}

/* ------------------------------------------------- nivel 1 · categoría --- */
function impNivelCategoria() {
  var a = IMPQ.anio, c = IMPQ.cat, C = IMPP.cats[c];
  var X = C.anios[a], T = IMPP.total[a];
  var prev = String(+a - 1), P = C.anios[prev];

  var det = document.getElementById("impDetalle");
  document.getElementById("impMercadoCat").innerHTML = "";
  document.getElementById("impEvol").hidden = true;

  if (!X) {
    document.getElementById("impResumen").innerHTML =
      kpi("N/D", "FOB importado " + a,
          impMedido(a) ? "sin operaciones de esta categoría en " + a
                       : "año pendiente de carga");
    det.innerHTML = '<p class="sub">' + esc(c) + " no registra importaciones " +
      "en " + a + (impMedido(a)
        ? ". Ese año sí se midió —" + IMPP.cobertura_semanas[a] +
          " semanas archivadas—, así que la respuesta es que no hubo."
        : ", y ese año todavía no se descarga: no hay información.") + "</p>";
    return;
  }

  document.getElementById("impResumen").innerHTML =
    kpi(usd(X.fob), "FOB importado " + impEt(a),
        impVar(a, X.fob, P ? P.fob : 0)) +
    kpi(pct(100 * X.fob / T.fob, 1), "del mercado en " + impEt(a), impPie(a)) +
    kpi(nf(X.emp), "importadores", impVar(a, X.emp, P ? P.emp : 0)) +
    kpi(nf(X.ops), "operaciones", impVar(a, X.ops, P ? P.ops : 0));

  var tot = IMPP.total;
  det.innerHTML =
    '<div class="eyebrow">Evolución de importaciones · ' + esc(c) + "</div>" +
    "<div id='impCatSerie'></div><p class='sub' id='impCatNota'></p>" +
    "<div class='eyebrow' style='margin-top:14px'>Principales productos y " +
    "partidas · " + esc(impEt(a)) + "</div>" +
    "<div class='barras compact' id='impCatPart'></div>" +
    "<p class='sub'>Nombre oficial de la subpartida NANDINA. La categoría la " +
    "decide el arancel, no la descripción del declarante.</p>" +
    "<div class='eyebrow' style='margin-top:14px'>Principales países de " +
    "origen</div><div class='barras compact' id='impCatPais'></div>" +
    impBloqueEmpresas();

  impSerie(document.getElementById("impCatSerie"),
    IMPP.anios_pedidos.map(function (y) {
      var x = C.anios[y];
      return { a: y, hay: !!x && impMedido(y), v: x ? x.fob : 0,
               ops: x ? x.ops : undefined, emp: x ? x.emp : undefined,
               p: (x && tot[y]) ? 100 * x.fob / tot[y].fob : undefined };
    }), c);
  var sin = IMPP.anios_pedidos.filter(function (y) { return !impMedido(y); });
  document.getElementById("impCatNota").textContent =
    "FOB de " + c + " año por año. " +
    (sin.length ? sin.join(" y ") + " sin descargar: hueco, no cero." : "");

  var parts = C.partidas[a] || [];
  barrasClic(document.getElementById("impCatPart"), parts.map(function (p) {
    return { k: p.p, n: impNombreParte(p.p), v: p.fob, t: usd(p.fob),
             p: 100 * p.fob / X.fob,
             tt: impNombreParte(p.p) + "\n" + impEt(a) + "\n\nFOB: US$ " +
               nf(p.fob) + "\nParticipación en la categoría: " +
               nf(100 * p.fob / X.fob, 1) + "%\nOperaciones: " + nf(p.ops) +
               "\nImportadores: " + nf(p.emp) + "\n\nVer importadores" };
  }), function (p) {
    IMPQ.part = p; IMPQ.tope = 10; IMPQ.q = "";
    pintarPanelImp();
  });

  barras(document.getElementById("impCatPais"),
    (C.paises[a] || []).map(function (p) {
      return { n: pais(p.n), v: p.fob, t: usd(p.fob),
               p: 100 * p.fob / X.fob }; }));

  impPintarEmpresas();
}

/* --------------------------------------------------- nivel 2 · partida --- */
function impNivelPartida() {
  var a = IMPQ.anio, c = IMPQ.cat, p = IMPQ.part;
  var C = IMPP.cats[c], X = C.anios[a];
  var fila = (C.partidas[a] || []).filter(function (x) {
    return x.p === p; })[0];
  document.getElementById("impMercadoCat").innerHTML = "";
  document.getElementById("impEvol").hidden = true;
  var det = document.getElementById("impDetalle");

  if (!fila) {
    document.getElementById("impResumen").innerHTML =
      kpi("N/D", impNombreParte(p) + " en " + a,
          impMedido(a) ? "sin operaciones en este año"
                       : "año pendiente de carga");
    det.innerHTML = '<p class="sub">Sin registros de esta partida en ' + a +
      ".</p>";
    return;
  }
  document.getElementById("impResumen").innerHTML =
    kpi(usd(fila.fob), "FOB importado " + impEt(a), impPie(a)) +
    kpi(pct(100 * fila.fob / X.fob, 1), "de " + esc(c), "dentro de la categoría") +
    kpi(nf(fila.emp), "importadores", "con operación en esta partida") +
    kpi(nf(fila.ops), "operaciones", "una fila por declaración");

  det.innerHTML =
    '<div class="eyebrow">Presencia de la partida año por año</div>' +
    "<div id='impPartSerie'></div>" +
    "<p class='sub'>Subpartida " + esc(p.slice(0, 4) + "." + p.slice(4)) +
    " dentro de " + esc(c) + ".</p>" + bloquePrecio(p, a) +
    impBloqueEmpresas();

  impSerie(document.getElementById("impPartSerie"),
    IMPP.anios_pedidos.map(function (y) {
      var f = (C.partidas[y] || []).filter(function (x) {
        return x.p === p; })[0];
      return { a: y, hay: !!f && impMedido(y), v: f ? f.fob : 0,
               ops: f ? f.ops : undefined, emp: f ? f.emp : undefined };
    }), impNombreParte(p));

  pintarPrecio(p, a);
  impPintarEmpresas();
}

/* ------------------------------------------ precio de importación --------
   US$ por kilo, que ya estaba en los datos —cada operación trae su FOB y su
   peso— y solo hacía falta decidir dónde significa algo.

   No en todas las partidas, y el criterio no es de gusto: se publica precio
   donde el kilo es la unidad en que se comercia y donde la tonelada del mes se
   mueve dentro de una banda estrecha. Los fitosanitarios quedan fuera porque
   se declaran en litros y porque un insecticida de US$ 3/kg y otro de US$ 200
   comparten subpartida. La regla, y el motivo de cada rechazo, viajan en el
   propio archivo. */
var IMPPR = null;

function preciosDe(p) {
  return IMPPR && IMPPR.partidas[p];
}

/* La variación de precio contra el año anterior. A diferencia del FOB, aquí no
   hace falta que el año esté completo para que el promedio signifique algo:
   un valor unitario de once semanas sigue siendo el precio de esas once
   semanas. Lo que sí se declara es sobre cuánta tonelada se calculó. */
function deltaPrecio(x, prev) {
  if (!prev || !prev.uv) return null;
  return 100 * (x.uv - prev.uv) / prev.uv;
}

function upk(v) {
  return "US$ " + nf(v, v < 10 ? 3 : 2) + "/kg";
}
function tons(kg) {
  return kg >= 1e6 ? nf(kg / 1e6, 1) + " M t" : nf(kg / 1000) + " t";
}

function bloquePrecio(p, a) {
  var P = preciosDe(p);
  if (!P) {
    var motivo = IMPPR && IMPPR.rechazadas[p];
    return '<div class="eyebrow" style="margin-top:16px">Precio de ' +
      "importación</div><p class='sub'>Esta subpartida no publica precio por " +
      "kilo" + (motivo ? ": " + esc(motivo) : "") + ". Calcularlo daría un " +
      "número, no un precio.</p>";
  }
  return '<div class="eyebrow" style="margin-top:16px">Precio de importación · ' +
    "US$ por kilo</div>" +
    '<div class="kpis" id="impPrecioKpi" style="margin:6px 0 10px"></div>' +
    "<div id='impPrecioAnual'></div>" +
    "<p class='sub' id='impPrecioNota'></p>" +
    "<div class='eyebrow' style='margin-top:12px'>Precio mes a mes · " +
    esc(impEt(a)) + "</div><div id='impPrecioMes'></div>" +
    "<p class='sub' id='impPrecioMesNota'></p>";
}

function pintarPrecio(p, a) {
  var P = preciosDe(p);
  if (!P) return;
  var x = P.anios[a], prev = P.anios[String(+a - 1)];
  var d = x ? deltaPrecio(x, prev) : null;

  document.getElementById("impPrecioKpi").innerHTML =
    kpi(x ? upk(x.uv) : "N/D", "precio medio " + impEt(a),
        x ? "sobre " + tons(x.kg) + " en " + nf(x.ops) + " operaciones"
          : "sin operaciones con peso en " + a) +
    kpi(d === null ? "N/D" : (d >= 0 ? "+" : "") + nf(d, 1) + "%",
        "vs " + String(+a - 1),
        d === null ? "sin precio del año anterior"
                   : "de " + upk(prev.uv) + " a " + upk(x.uv)) +
    kpi(x ? nf(x.p25, 3) + " – " + nf(x.p75, 3) : "N/D",
        "US$/kg · mitad central del año",
        "la mitad de las operaciones cae en esta banda") +
    kpi(x ? tons(x.kg) : "N/D", "tonelaje importado " + impEt(a),
        "peso neto declarado");

  /* La serie de precio no lleva las marcas de cobertura del FOB. Un año a
     medias importa menos toneladas, pero el precio al que las importó es el
     precio al que las importó: no es una suma incompleta, es un promedio. */
  /* La serie de precio no arranca en cero. Un precio que se movió entre 0.31
     y 0.66 dibujado desde cero da cinco barras casi iguales, que es lo
     contrario de lo que pasó: el fertilizante se abarató a la mitad. Se
     recorta la escala y se dice cuál es, para que nadie lea la altura como si
     fuera proporcional al precio. */
  var anios = IMPP.anios_pedidos;
  var vals = anios.map(function (y) { return P.anios[y]; });
  var us = vals.filter(Boolean).map(function (v) { return v.uv; });
  var hi = Math.max.apply(null, us), lo = Math.min.apply(null, us);
  var piso = lo - (hi - lo) * 0.25;
  if (!(piso > 0)) piso = 0;
  function alto(v) {
    return hi > piso
      ? Math.max(3, Math.round(100 * (v - piso) / (hi - piso))) : 100;
  }
  document.getElementById("impPrecioAnual").innerHTML =
    '<div class="serie">' + anios.map(function (y, i) {
      var v = vals[i];
      if (!v) {
        return '<div class="sb vacio" title="' + y +
          ' · sin operaciones con peso"><i></i><b>' + y + "</b></div>";
      }
      return '<div class="sb" title="' + esc(impNombreParte(p) + "\n" +
        impEt(y) + "\n\nPrecio: " + upk(v.uv) + "\nMitad central: " +
        upk(v.p25) + " a " + upk(v.p75) + "\nTonelaje: " + tons(v.kg) +
        "\nOperaciones: " + nf(v.ops)) + '"><i style="height:' + alto(v.uv) +
        '%"></i><b>' + y + "</b></div>";
    }).join("") + "</div>";

  var conP = anios.filter(function (y) { return P.anios[y]; });
  var pmin = null, pmax = null;
  conP.forEach(function (y) {
    var u = P.anios[y].uv;
    if (pmin === null || u < P.anios[pmin].uv) pmin = y;
    if (pmax === null || u > P.anios[pmax].uv) pmax = y;
  });
  document.getElementById("impPrecioNota").textContent =
    (pmin && pmax && pmin !== pmax
      ? "Del máximo de " + upk(P.anios[pmax].uv) + " en " + pmax +
        " al mínimo de " + upk(P.anios[pmin].uv) + " en " + pmin + ". "
      : "") +
    "Valor unitario: suma de FOB sobre suma de kilos, ponderado por " +
    "tonelada. La escala arranca en " + upk(piso) + " y no en cero, para que " +
    "se vea el movimiento: la altura de la barra no es proporcional al precio.";

  /* Mes a mes del año elegido. */
  var mm = [], hay = [];
  for (var m = 1; m <= 12; m++) {
    var k = a + "-" + (m < 10 ? "0" + m : m);
    var v = P.meses[k];
    hay.push(!!v);
    mm.push(v ? v.uv : 0);
  }
  var conV = mm.filter(function (v, i) { return hay[i]; });
  var hiM = conV.length ? Math.max.apply(null, conV) : 1;
  var loM = conV.length ? Math.min.apply(null, conV) : 0;
  var pisoM = loM - (hiM - loM) * 0.25;
  if (!(pisoM > 0)) pisoM = 0;
  document.getElementById("impPrecioMes").innerHTML =
    '<div class="serie">' + mm.map(function (v, i) {
      if (!hay[i]) {
        return '<div class="sb vacio" title="' + MESES_IMP[i] + " " + a +
          ' · sin operaciones suficientes para un precio"><i></i><b>' +
          MESES_IMP[i] + "</b></div>";
      }
      var k = a + "-" + (i < 9 ? "0" + (i + 1) : i + 1);
      return '<div class="sb" title="' + esc(MESES_IMP[i] + " " + a +
        "\n\nPrecio: " + upk(v) + "\nTonelaje: " + tons(P.meses[k].kg) +
        "\nOperaciones: " + nf(P.meses[k].ops)) + '"><i style="height:' +
        (hiM > pisoM
          ? Math.max(3, Math.round(100 * (v - pisoM) / (hiM - pisoM))) : 100) +
        '%"></i><b>' + MESES_IMP[i] + "</b></div>";
    }).join("") + "</div>";
  var n = hay.filter(Boolean).length;
  document.getElementById("impPrecioMesNota").textContent =
    n + " de 12 meses de " + a + " tienen operaciones suficientes para " +
    "calcular un precio. Escala desde " + upk(pisoM) + ", no desde cero. Un mes sin barra no es un mes sin precio: es un mes " +
    "con menos de cinco operaciones, donde el promedio diría más de lo que " +
    "aguanta." +
    (P.generica ? " Ojo: la subpartida es un casillero «los demás», así que " +
      "este precio es el del producto que domina su tonelada, no el de una " +
      "sola mercancía." : "");
}

/* ------------------------------------------- ranking de importadores ----- */
function impBloqueEmpresas() {
  return "<div class='eyebrow' style='margin-top:16px'>Principales " +
    "importadores</div>" +
    "<div class='filters' style='border-bottom:0; padding:10px 0'>" +
      "<div class='chips' id='impTope'></div>" +
      "<input type='search' id='impBuscar' placeholder='Buscar empresa o RUC…' " +
      "aria-label='Buscar empresa o RUC'></div>" +
    "<div class='tw'><table id='impEmpresas'></table></div>" +
    "<p class='sub' id='impEmpNota'></p>";
}

function impFilasEmpresas() {
  var a = IMPQ.anio, C = IMPP.cats[IMPQ.cat];
  if (IMPQ.part) return ((C.emp_part[a] || {})[IMPQ.part] || []);
  return (C.empresas[a] || []);
}

function impPintarEmpresas() {
  var todas = impFilasEmpresas();
  var base = todas.reduce(function (s, e) { return s + e.fob; }, 0) || 1;
  var q = IMPQ.q.trim().toLowerCase();
  var filtradas = !q ? todas : todas.filter(function (e) {
    return e.r.indexOf(q) >= 0 ||
      (IMPP.nombres[e.r] || "").toLowerCase().indexOf(q) >= 0;
  });
  var muestra = IMPQ.tope ? filtradas.slice(0, IMPQ.tope) : filtradas;

  var topes = document.getElementById("impTope");
  topes.innerHTML = [[10, "Top 10"], [25, "Top 25"], [50, "Top 50"],
                     [0, "Todos"]].map(function (t) {
    return '<button class="chip" data-t="' + t[0] + '" aria-pressed="' +
      (IMPQ.tope === t[0]) + '">' + t[1] + "</button>";
  }).join("");
  topes.onclick = function (ev) {
    var b = ev.target.closest("button");
    if (!b) return;
    IMPQ.tope = +b.dataset.t;
    impPintarEmpresas();
  };
  var bus = document.getElementById("impBuscar");
  bus.value = IMPQ.q;
  bus.oninput = function () { IMPQ.q = this.value; impPintarEmpresas(); };

  var t = document.getElementById("impEmpresas");
  /* Dentro de una partida con precio publicable, el ranking gana dos columnas:
     a qué precio compró cada empresa y cuánto se apartó del mercado de ese
     año. Es la pregunta comercial que el FOB solo no contesta —quién compra
     bien— y sale de dividir lo que ya estaba en cada declaración. */
  var pr = IMPQ.part && preciosDe(IMPQ.part);
  var prAnio = pr && pr.anios[IMPQ.anio];
  var prEmp = {};
  if (pr) {
    (pr.empresas[IMPQ.anio] || []).forEach(function (x) { prEmp[x.r] = x; });
  }
  var colP = prAnio ? "<th>US$/kg</th><th>vs mercado</th>" : "";

  t.innerHTML = "<thead><tr><th>#</th><th class='l'>Importador</th>" +
    "<th class='l'>RUC</th><th>FOB</th><th>%</th><th>Oper.</th>" + colP +
    "</tr></thead><tbody>" +
    (muestra.length ? muestra.map(function (e) {
      var x = prEmp[e.r], cel = "";
      if (prAnio) {
        var d = x ? 100 * (x.uv - prAnio.uv) / prAnio.uv : null;
        cel = "<td class='n'>" + (x ? upk(x.uv) : "—") + "</td>" +
          "<td class='n' title='" + (x ? esc("Precio del mercado en " +
            IMPQ.anio + ": " + upk(prAnio.uv) + "\n" +
            "Esta empresa: " + upk(x.uv) + " sobre " + tons(x.kg))
            : "sin peso declarado") +
          "'>" + (d === null ? "—"
            : (d >= 0 ? "+" : "") + nf(d, 1) + "%") + "</td>";
      }
      return "<tr><td class='l n'>" + (todas.indexOf(e) + 1) + "</td>" +
        "<td class='l name'><a href='#empresa=" + e.r + "'>" +
        esc(IMPP.nombres[e.r] || e.r) + "</a></td>" +
        "<td class='l n'>" + e.r + "</td>" +
        "<td class='n'>" + usd(e.fob) + "</td>" +
        "<td class='n'>" + pct(100 * e.fob / base, 1) + "</td>" +
        "<td class='n'>" + nf(e.ops) + "</td>" + cel + "</tr>";
    }).join("") : "<tr><td class='l' colspan='" + (prAnio ? 8 : 6) +
      "'>Ninguna empresa coincide con la búsqueda.</td></tr>") + "</tbody>";

  document.getElementById("impEmpNota").textContent =
    (q ? filtradas.length + " de " + todas.length + " importadores coinciden. "
       : nf(todas.length) + " importadores con operación registrada. ") +
    "El porcentaje es sobre el FOB de " +
    (IMPQ.part ? "la partida" : "la categoría") + " en " + impEt(IMPQ.anio) +
    ". Valor FOB importado, no facturación de la empresa." +
    (prAnio ? " «vs mercado» compara el precio pagado por cada empresa contra " +
      "el valor unitario de la partida ese año (" + upk(prAnio.uv) +
      "); un guion significa que esa empresa no declaró peso." : "");
}

/* ------------------------------------------------------------ orquesta --- */
function pintarPanelImp() {
  impControles();
  impMigas();
  var det = document.getElementById("impDetalle");
  det.innerHTML = "";
  document.getElementById("impEvol").hidden = true;
  if (IMPQ.vista === "evol") { impNivelEvolucion(); }
  else if (IMPQ.part) { impNivelPartida(); }
  else if (IMPQ.cat) { impNivelCategoria(); }
  else { impNivelMercado(); }
  impNotaCobertura();
}

function impNotaCobertura() {
  var con = IMPP.anios_con_dato;
  var faltan = IMPP.anios_pedidos.filter(function (a) {
    return con.indexOf(a) < 0; });
  document.getElementById("impCobertura").innerHTML =
    "<b>Cobertura de la fuente.</b> Los manifiestos de SUNAT se archivan " +
    "semana a semana; hoy hay <b>" +
    Object.keys(IMPP.cobertura_semanas).reduce(function (s, a) {
      return s + IMPP.cobertura_semanas[a]; }, 0) +
    " semanas</b> descargadas: " +
    con.map(function (a) {
      return a + " (" + IMPP.cobertura_semanas[a] + ")"; }).join(", ") + ". " +
    (faltan.length
      ? "<b>" + faltan.join(", ") + "</b> todavía no se descargan: esos años " +
        "no aparecen en cero, aparecen sin dato."
      : (function () {
          var ent = con.filter(function (a) {
            return !impEnCurso(a) && !impDiasFalta(a); });
          var par = con.filter(function (a) {
            return !impEnCurso(a) && impDiasFalta(a); });
          if (!par.length) return "Los cinco años están completos.";
          // Un año con sus 52 semanas todavía puede no estar entero, y es
          // preferible decirlo que dejar que se lea como cierre.
          return "Los cinco años están descargados, pero enteros día por día " +
            "solo lo están " + (ent.join(", ") || "ninguno") + ": a " +
            par.join(", ") + " le faltan días sueltos del calendario.";
        })()) +
    " El valor mostrado es <b>FOB importado</b> y no facturación de la " +
    "empresa." +
    (IMPP.reservado && IMPP.reservado.ops
      ? " <b>" + usd(IMPP.reservado.fob) + "</b> en " + nf(IMPP.reservado.ops) +
        " operaciones corresponden a importadores persona natural, cuyo " +
        "titular SUNAT no publica por la Ley 29733 de protección de datos " +
        "personales: suman en el mercado y quedan fuera de los rankings de " +
        "empresas, porque no son una empresa sino muchas."
      : "");
}

function iniPanelImp(P) {
  IMPP = P;
  if (!IMPQ.anio) {
    var con = P.anios_con_dato;
    IMPQ.anio = con.indexOf(P.anio_en_curso) >= 0
      ? P.anio_en_curso : con[con.length - 1];
  }
  document.getElementById("impVista").onclick = function (ev) {
    var b = ev.target.closest("button");
    if (!b) return;
    IMPQ.vista = b.dataset.v;
    IMPQ.cat = ""; IMPQ.part = "";
    pintarPanelImp();
  };
  document.getElementById("impAnio").onchange = function () {
    IMPQ.anio = this.value; IMPQ.tope = 10; IMPQ.q = "";
    pintarPanelImp();
  };
  document.getElementById("impSerie").onchange = function () {
    IMPQ.serie = this.value;
    pintarPanelImp();
  };
  pintarPanelImp();
}
