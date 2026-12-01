/* Vista «exportacion» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

/* Una sparkline de barras para meter dentro de un KPI.

   Barras y no línea porque estas series son magnitudes anuales, no una
   medición continua: unir 2022 con 2023 con una recta sugiere que hubo algo
   entre medio, y no lo hay.

   El año en curso va aparte, rayado. Es la misma regla que ya usa la serie
   grande de la vista: un año con cinco meses medidos dibujado como los cerrados
   parecería una caída, y no es una caída, es un año que todavía no terminó.
   Quien mire de reojo tiene que ver la diferencia sin leer nada.

   `puntos` es una lista de {n, v, parcial}. */
function chispa(puntos, etiqueta) {
  if (!puntos || puntos.length < 2) return "";
  var W = 78, H = 24, hueco = 2;
  var max = Math.max.apply(null, puntos.map(function (p) { return p.v || 0; }));
  if (!max) return "";
  var an = (W - hueco * (puntos.length - 1)) / puntos.length;

  var barras = puntos.map(function (p, i) {
    var h = Math.max(1, (H - 2) * (p.v || 0) / max);
    var x = i * (an + hueco), y = H - h;
    if (p.parcial) {
      /* Rayado: el mismo recurso que la serie grande para «medido a medias». */
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' +
        an.toFixed(1) + '" height="' + h.toFixed(1) +
        '" fill="url(#rayas)" stroke="currentColor" stroke-width=".6"' +
        ' opacity=".85"/>';
    }
    return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' +
      an.toFixed(1) + '" height="' + h.toFixed(1) + '" fill="currentColor"/>';
  }).join("");

  return '<svg class="chispa" viewBox="0 0 ' + W + " " + H + '" width="' + W +
    '" height="' + H + '" role="img" aria-label="' + esc(etiqueta) + '">' +
    '<defs><pattern id="rayas" width="3" height="3" patternUnits="userSpaceOnUse"' +
    ' patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="3"' +
    ' stroke="currentColor" stroke-width="1.4"/></pattern></defs>' +
    barras + "</svg>";
}


/* ---------------------------------------------------------- exportación --
   El gemelo exportador del módulo de importación, y con la misma disciplina:
   años medidos, nunca anualizados, y cada año con las semanas que lo
   respaldan. Se lee de `exportaciones/mercado` —43 KB— y de
   `exportaciones/exportadores_min`, el recorte de 1.2 MB del directorio de
   4,062 empresas; el archivo completo pesa 7.7 MB y lleva por empresa un cubo
   de producto × destino × partida que esta vista no muestra.

   Dos advertencias viajan con los datos y se pintan, no se omiten:

   1. El último mes nunca está completo. El embarque se declara al salir pero
      el archivo se arma al regularizar, y de ahí sale una frontera de
      completitud que aquí se dice en palabras.
   2. El origen sale del ubigeo del manifiesto, que apunta al fundo y no al
      domicilio fiscal, pero que SUNAT dejó de llenar. El corte se limita a
      los años que lo traen y la vista lo declara. */
var EXPM = null, EXPE = null, EXPQ = { anio: "" };
var EXP_COMPLETO = 45;   /* semanas archivadas para llamar completo a un año */
var MESES_EXP = ["Ene", "Feb", "Mar", "Abr", "May", "Jun",
                 "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];

function expCompleto(a) {
  return (EXPM.cobertura_semanas[a] || 0) >= EXP_COMPLETO;
}
function expEnCurso(a) { return a === EXPM.anio_en_curso; }
function expEt(a) { return expEnCurso(a) ? a + " YTD" : a; }
function expPie(a) {
  var s = EXPM.cobertura_semanas[a] || 0;
  if (!s) return "pendiente de carga";
  if (expEnCurso(a)) {
    return s + " semanas al " + EXPM.ultimo_registro +
      " · el último mes sigue regularizando";
  }
  return s + " semanas archivadas";
}
function expPico(r) {
  if (!r.perfil || !r.perfil.length) return -1;
  return r.perfil.indexOf(Math.max.apply(null, r.perfil));
}

/* La serie por año. Misma gramática de barras que la de importación: medida,
   parcial —rayada, con asterisco— o sin descargar —hueco punteado—. */
function expSerie(el, anios) {
  var vals = anios.map(function (a) {
    var b = EXPM.por_anio[a];
    return { a: a, hay: !!b, v: b ? b.fob : 0, emp: b ? b.empresas : 0,
             ops: b ? b.ops : 0 };
  });
  var mx = Math.max.apply(null, vals.map(function (f) {
    return f.hay ? f.v : 0; })) || 1;
  el.innerHTML = '<div class="serie">' + vals.map(function (f) {
    if (!f.hay) {
      return '<div class="sb vacio" title="' + esc(f.a +
        "\n\nSin semanas descargadas: no hay información para este año") +
        '"><i></i><b>' + f.a + "</b></div>";
    }
    var par = !expCompleto(f.a);
    var h = Math.max(2, Math.round(100 * f.v / mx));
    return '<div class="sb' + (par ? " parcial" : "") + '" title="' +
      esc(expEt(f.a) + "\n\nFOB: US$ " + nf(f.v) +
          "\nExportadores: " + nf(f.emp) +
          "\nOperaciones: " + nf(f.ops) + "\n" + expPie(f.a)) +
      '"><i style="height:' + h + '%"></i><b>' + f.a +
      (par ? "*" : "") + "</b></div>";
  }).join("") + "</div>";
}

function vistaExportacion() {
  Promise.all([cargar("exportaciones/mercado"),
               cargar("exportaciones/exportadores_min")])
    .then(function (r) {
      EXPM = r[0];
      EXPE = r[1].emp;
      /* Se abre en el último año completo, no en el año en curso: un año a
         medias de titular invita a compararlo con años enteros. */
      var completos = EXPM.anios_con_dato.filter(function (a) {
        return !expEnCurso(a) && expCompleto(a); });
      EXPQ.anio = completos[completos.length - 1] || EXPM.anio_en_curso;

      var sel = document.getElementById("expAnio");
      sel.innerHTML = EXPM.anios_pedidos.map(function (a) {
        return '<option value="' + a + '"' +
          (a === EXPQ.anio ? " selected" : "") + ">" + expEt(a) + "</option>";
      }).join("");
      sel.onchange = function () { EXPQ.anio = sel.value; pintarExpAnio(); };

      REPINTAR.exportacion = function () { pintarExportacion(); };
      pintarExportacion();
      pintarAcopio();
    }).catch(fallo);
}

/* Las tres cifras del puente. La oficial y la que suma los capítulos que la
   plataforma no cuenta como agro vienen de contrastar a mano contra MIDAGRI
   (ver docs/oleada-v1.md); la medida sale del archivo. El puente solo
   muestra cifras que reconcilian entre sí: nada de desglose por capítulo. */
var PUENTE_EXP = { anio: "2025", oficial: 15013, con_no_agro: 15206 };

/* Tres puntos sobre un eje recortado —no empieza en cero, y lo dice—, con la
   diferencia entre cada par de puntos seguidos. */
function pintarPuente(el, medido) {
  if (!medido) { el.innerHTML = ""; return; }
  var P = [
    { n: "Medido aquí", v: medido, c: "var(--forest)" },
    { n: "Oficial MIDAGRI", v: PUENTE_EXP.oficial, c: "var(--ink2)" },
    { n: "Con capítulos no agro", v: PUENTE_EXP.con_no_agro, c: "var(--lima)" }
  ];
  /* El eje va de 100 por debajo del menor a 100 por encima del mayor, en
     múltiplos de 100: 14,600 a 15,400 para las cifras de 2025. */
  /* Se dibuja al ancho real de la caja, sin escalar: en un teléfono el texto
     mide lo mismo que en escritorio. Los nombres de los extremos van en una
     segunda fila para no pisarse con el del medio. */
  var W = Math.max(280, el.clientWidth || 640), izq = 22, der = 22, y = 62;
  /* Angosto: los tres nombres en tres filas, y el eje sin el margen de 100 a
     cada lado, para que las cifras no se toquen. */
  var angosto = W < 520, H = angosto ? 146 : 128, margen = angosto ? 0 : 100;
  var lo = Math.floor(P[0].v / 100) * 100 - margen;
  var hi = Math.ceil(P[2].v / 100) * 100 + margen;
  function X(v) { return izq + (W - izq - der) * (v - lo) / (hi - lo); }
  /* Una marca cada 100, con rótulo solo donde entra (unos 48px por rótulo). */
  var paso = 100;
  while ((W - izq - der) * paso / (hi - lo) < 48) paso += 100;
  var marcas = "";
  for (var t = lo; t <= hi; t += 100) {
    marcas += '<line x1="' + X(t) + '" x2="' + X(t) + '" y1="' + (y - 4) + '" y2="' + (y + 4) +
      '" class="pt-marca"/>' + ((t - lo) % paso === 0
        ? '<text x="' + X(t) + '" y="' + (y + 20) + '" class="pt-eje">' + nf(t) + "</text>"
        : "");
  }
  var dif = "";
  for (var i = 1; i < P.length; i++) {
    var a = X(P[i - 1].v), b = X(P[i].v), d = P[i].v - P[i - 1].v;
    dif += '<path d="M' + a + " " + (y - 30) + " C" + a + " " + (y - 46) + " " + b + " " +
      (y - 46) + " " + b + " " + (y - 30) + '" class="pt-arco"/>' +
      '<text x="' + (a + b) / 2 + '" y="' + (y - 44) + '" class="pt-dif">' +
      (d >= 0 ? "+" : "−") + nf(Math.abs(d)) + "</text>";
  }
  var pts = P.map(function (p, i) {
    var ancla = i === 0 ? "start" : i === P.length - 1 ? "end" : "middle";
    var dx = i === 0 ? -6 : i === P.length - 1 ? 6 : 0;
    return '<circle cx="' + X(p.v) + '" cy="' + y + '" r="6" style="fill:' + p.c + '"/>' +
      '<text x="' + (X(p.v) + dx) + '" y="' + (y - 14) + '" class="pt-v" style="fill:' + p.c +
      ';text-anchor:' + ancla + '">' + nf(p.v) + "</text>" +
      '<text x="' + (X(p.v) + dx) + '" y="' + (y + (i === 1 ? 38 : angosto ? 38 + 18 * (i === 0 ? 1 : 2) : 56)) +
      '" class="pt-n" style="text-anchor:' +
      ancla + '">' + esc(p.n) + "</text>";
  }).join("");
  el.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H +
    '" role="img" aria-label="' +
    esc("Agroexportación " + PUENTE_EXP.anio + ", en millones de US$: medido aquí " +
        nf(P[0].v) + "; oficial de MIDAGRI " + nf(P[1].v) + " (" +
        (P[1].v >= P[0].v ? "+" : "−") + nf(Math.abs(P[1].v - P[0].v)) +
        "); sumando los capítulos que esta plataforma no cuenta como agro, " +
        nf(P[2].v) + " (" + (P[2].v >= P[1].v ? "+" : "−") +
        nf(Math.abs(P[2].v - P[1].v)) + " sobre el oficial). Eje recortado de " +
        nf(lo) + " a " + nf(hi) + ".") + '">' +
    '<line x1="' + izq + '" x2="' + (W - der) + '" y1="' + y + '" y2="' + y + '" class="pt-linea"/>' +
    marcas + dif + pts + "</svg>";
}

function pintarExportacion() {
  var y = EXPQ.anio, yoy = EXPM.yoy;

  /* La serie que acompaña a la cifra: FOB por año, con el año en curso
     marcado. No se calcula aquí ninguna variación propia. El `yoy` del archivo
     compara tramos equivalentes —solo los meses cuya maduración llega al
     99.5%— y esa es la única comparación que significa algo mientras el año
     esté abierto; una división entre el total de 2026 y el de 2025 daría una
     caída inventada por el calendario. */
  var anios = Object.keys(EXPM.por_anio).sort();
  var puntos = anios.map(function (a) {
    return { n: a, v: EXPM.por_anio[a].fob, parcial: expEnCurso(a) };
  });
  var leyenda = "FOB por año: " + puntos.map(function (p) {
    return p.n + " " + usd(p.v) + (p.parcial ? " (año en curso)" : "");
  }).join("; ");

  document.getElementById("expKpis").innerHTML = [
    [usd(EXPM.por_anio[y] ? EXPM.por_anio[y].fob : 0),
     "agroexportado en " + expEt(y), expPie(y),
     chispa(puntos, leyenda)],
    [nf(EXPM.empresas_con_dato), "exportadores con RUC",
     "en " + EXPM.anios_con_dato.length + " años medidos"],
    [nf(EXPM.familias.length), "familias de producto",
     "a cuatro dígitos de partida"],
    [yoy ? (yoy.variacion_pct >= 0 ? "+" : "") + nf(yoy.variacion_pct, 1) + "%"
         : "N/D",
     yoy ? yoy.tramo.replace("-", " a ") + " de " + yoy.anios[1] : "variación",
     yoy ? "contra " + yoy.anios[0] + ", solo meses cerrados" : ""],
  ].map(function (k) { return kpi(esc(k[0]), k[1], k[2], k[3]); }).join("");

  // El total no coincide con el oficial y hay que decirlo donde se lee la
  // cifra, no en una nota al pie: es la diferencia entre publicar una
  // medición y publicarla como si fuera la estadística del país.
  var _a = PUENTE_EXP.anio;
  var _nuestro = EXPM.por_anio[_a] ? EXPM.por_anio[_a].fob / 1e6 : 0;
  var _ofi = PUENTE_EXP.oficial;
  ponerCorte("exportacion", EXPM.ultimo_registro);
  document.getElementById("expHallazgo").innerHTML = _nuestro ?
    "Esta plataforma mide <b>" + usd(_nuestro * 1e6) + "</b> de agroexportación en " +
    _a + ", un " + nf(Math.abs(100 * (_nuestro - _ofi) / _ofi), 1) + "% " +
    (_nuestro < _ofi ? "menos" : "más") + " que los <b>" + usd(_ofi * 1e6) +
    "</b> que publica MIDAGRI." : "";
  pintarPuente(document.getElementById("expPuente"), _nuestro);
  document.getElementById("expAviso").innerHTML = _nuestro ?
    "<span class='h'>Por qué no coincide con el oficial</span>" +
    "Contrastar el total contra MIDAGRI destapó que <b>SUNAT republica cada " +
    "declaración con el valor rectificado</b>: en " + _a + " el 51% del " +
    "valor estaba repetido entre semanas, y sumarlo contaba varias veces el " +
    "mismo embarque. Lo que resta está medido y es el universo: la diferencia " +
    "son capítulos que esta plataforma no cuenta como agro —aceites, " +
    "preparaciones de cereales, quinua, pisco, esencias—. Con ellos, el total " +
    "pasa la cifra oficial por un " +
    nf(100 * (PUENTE_EXP.con_no_agro - _ofi) / _ofi, 1) + "%." : "";

  expSerie(document.getElementById("expSerie"), EXPM.anios_pedidos);
  document.getElementById("expSerieNota").innerHTML =
    "El asterisco marca el año que no está completo. El último embarque " +
    "registrado es del " + esc(EXPM.ultimo_registro) + ", pero la serie solo " +
    "se puede leer hasta el <b>" + esc(EXPM.rezago.frontera_completitud) +
    "</b>: el embarque se declara al salir y el archivo se arma cuando la " +
    "declaración se regulariza, " + EXPM.rezago.mediana + " días después en " +
    "la mediana. Lo posterior a esa fecha está incompleto por rezago, no " +
    "porque haya caído.";

  /* El corte territorial no depende del año elegido: se calcula sobre los
     años en que el manifiesto trae el ubigeo, y decir cuáles son es parte
     del dato. */
  var dep = EXPM.departamentos, du = dep.anios_usados;
  var ult = du[du.length - 1];
  document.getElementById("expDepEt").textContent =
    "Ubigeo del manifiesto · " + du[0] + "–" + ult;
  tabla(document.getElementById("tExpDeps"), [
    { k: "n", t: "Departamento", l: 1, f: function (r) {
        return "<b>" + esc(depNom(r.n)) + "</b><span class='sub2'>" +
          nf(r.empresas) + " empresas</span>"; } },
    { k: "fob", t: "FOB " + du[0] + "–" + ult, f: function (r) {
        return usd(r.fob); } },
    { k: "pct", t: "% del total", f: function (r) { return pct(r.pct, 1); } },
    { k: "pico", t: "Mes pico", v: expPico, f: function (r) {
        var i = expPico(r);
        return i < 0 ? "—" : "<span class='tag'>" + MESES_EXP[i] + "</span>" +
          "<span class='sub2'>" + pct(r.perfil[i], 0) + " de su año</span>"; } },
  ], dep.lista, { sort: "fob" });

  var cob = dep.cobertura_fob_por_anio;
  document.getElementById("expDepNota").innerHTML =
    "<span class='h'>Fundo, no oficina — y por cuánto tiempo</span>" +
    "El ubigeo del manifiesto no es el domicilio fiscal: cruzado contra el " +
    "padrón de SUNAT sobre " + ult + " coincide en el distrito el 26.6% de " +
    "las veces y en el departamento el 48.8%, y donde el manifiesto dice Ica " +
    "o La Libertad el padrón dice Lima. Apunta al lugar de producción, que " +
    "es el dato que sirve para ubicar demanda de insumo. <b>Pero SUNAT lo " +
    "está dejando de llenar</b>: viene en el " + pct(cob[ult], 0) + " del " +
    "FOB en " + ult + " y en el " + pct(cob[EXPM.anio_en_curso], 1) + " en " +
    EXPM.anio_en_curso + ", así que el corte se limita a " + du[0] + "–" +
    ult + " y no se extiende a los demás años.";

  pintarExpAnio();
}

/* Lo que sí depende del año elegido: quién embarcó y cuánto. La composición
   por producto y destino se muestra acumulada de los cinco años —es lo que
   `mercado.json` trae sumado— y se etiqueta como tal, en vez de recortarla a
   un año que el archivo no separa. */
function pintarExpAnio() {
  var y = EXPQ.anio;
  var rango = EXPM.anios_con_dato[0] + "–" +
              EXPM.anios_con_dato[EXPM.anios_con_dato.length - 1];
  document.getElementById("expAnioPie").textContent = expPie(y);

  barras(document.getElementById("expFamilias"),
    EXPM.familias.slice(0, 5).map(function (r) {
      return { n: r.n, v: r.fob, t: usd(r.fob), p: r.pct };
    }));
  document.getElementById("expFamEt").textContent =
    "Top 5 · FOB acumulado " + rango;

  barras(document.getElementById("expDestinos"),
    EXPM.destinos.slice(0, 5).map(function (r) {
      return { n: pais(r.n), v: r.fob, t: usd(r.fob), p: r.pct };
    }));
  document.getElementById("expDestEt").textContent =
    "Top 5 · FOB acumulado " + rango;

  var filas = EXPE.filter(function (e) { return (e.a[y] || 0) > 0; });
  document.getElementById("expTopEt").textContent =
    nf(filas.length) + " con embarque en " + expEt(y) + " · 100 mayores";
  tabla(document.getElementById("tExpEmpresas"), [
    { k: "n", t: "Empresa", l: 1, f: function (r) {
        return "<b>" + esc(r.n) + "</b><span class='sub2'>" + esc(r.r) +
          (r.d ? " · " + esc(depNom(r.d)) : "") + "</span>"; } },
    { k: "fob", t: "FOB " + expEt(y), v: function (r) { return r.a[y] || 0; },
      f: function (r) { return usd(r.a[y] || 0); } },
    { k: "prod", t: "Producto principal", l: 1,
      v: function (r) { return r.f.length ? r.f[0].n : ""; },
      f: function (r) {
        return r.f.length ? "<span class='tag'>" + esc(r.f[0].n) + "</span>"
                          : "—"; } },
    { k: "dest", t: "Destino principal", l: 1,
      v: function (r) { return r.p.length ? r.p[0].n : ""; },
      f: function (r) {
        return r.p.length
          ? esc(pais(r.p[0].n)) + "<span class='sub2'>" + nf(r.np) +
            " destinos</span>" : "—"; } },
    { k: "t", t: "FOB total · " + rango, f: function (r) {
        return usd(r.t); } },
  ], filas, { sort: "fob", limite: 100, pagina: 25 });

  document.getElementById("expNota").innerHTML =
    "Fuente: microdatos de manifiestos de SUNAT bajo la Ley 27806, " +
    nf(EXPM.operaciones) + " líneas de embarque en " +
    nf(EXPM.declaraciones) + " declaraciones, último registro " +
    esc(EXPM.ultimo_registro) + ". Nada aquí se anualiza: son años medidos. " +
    "La tabla muestra los 100 mayores del año elegido, de " +
    nf(EXPE.length) + " exportadores con RUC. Quedan fuera " +
    usd(EXPM.reservado.fob) + " en " + nf(EXPM.reservado.ops) +
    " operaciones de exportadores persona natural, cuyo titular SUNAT no " +
    "publica por la Ley 29733: están en los totales del mercado y en ningún " +
    "corte por empresa.";
}


/* ------------------------------------------------ dónde está la carga ----
   El resto de la plataforma reparte el valor exportado por el domicilio
   fiscal, que lo acumula en Lima. Este bloque lo sitúa con el ubigeo del
   manifiesto, que apunta al fundo, y por eso contesta una pregunta que las
   otras vistas no pueden: a cuánta carga llega cada centro según el radio
   que se acepte, y dónde hay carga que ningún centro alcanza. */
function pintarAcopio() {
  cargar("acopio").then(function (A) {
    var s = A.senasa || {};
    document.getElementById("expAcopioEt").textContent =
      nf(A.distritos) + " distritos · " + A.anios[0] + "–" +
      A.anios[A.anios.length - 1] + " · ubigeo del manifiesto";

    tabla(document.getElementById("tAcopioHub"), [
      { k: "hub", t: "Centro", l: 1, f: function (r) {
          return "<b>" + esc(r.hub) + "</b><span class='sub2'>" +
            nf(r.distritos) + " distritos</span>"; } },
      { k: "fob_2h_mm", t: "Alcanza a 2 h", f: function (r) {
          return usd(r.fob_2h_mm * 1e6); } },
      { k: "fob_4h_mm", t: "a 4 h", f: function (r) {
          return usd(r.fob_4h_mm * 1e6); } },
      { k: "fob_6h_mm", t: "a 6 h", f: function (r) {
          return usd(r.fob_6h_mm * 1e6); } },
    ], A.hubs, { sort: "fob_2h_mm", limite: 8 });

    var sc = A.sin_centro;
    document.getElementById("expAcopioNota").innerHTML =
      "La pregunta de inventario no es cuánto mercado hay sino cuánto se " +
      "alcanza: el mismo centro cambia de valor con el radio que se " +
      "comprometa. Y <b>" + usd(sc.fob) + " en " + sc.distritos +
      " distritos no tienen centro que los sirva</b> —" +
      sc.mayores.slice(0, 2).map(function (x) {
        return esc(x.n) + " son " + usd(x.fob); }).join(", ") +
      "—: no es carga cero, es carga fuera de alcance. Y hay otra brecha, " +
      "más grande: <b>" + usd(A.huerfanos.fob) + " en " +
      A.huerfanos.distritos + " distritos (" + nf(A.huerfanos.pct, 0) +
      "%)</b> no caen en ninguno de los 57 territorios de venta, que se " +
      "trazaron sobre la densidad del mercado de insumos —donde la " +
      "exportación no se concentra—. Los mayores son " +
      A.huerfanos.top.slice(0, 4).map(function (x) {
        return esc(x.n); }).join(", ") + ".";

    tabla(document.getElementById("tAcopioDist"), [
      { k: "n", t: "Distrito", l: 1, f: function (r) {
          return "<b>" + esc(r.n) + "</b><span class='sub2'>" + esc(r.dep) +
            " · pico " + esc(r.mes) + "</span>"; } },
      { k: "fob", t: "FOB", f: function (r) { return usd(r.fob); } },
      { k: "empresas", t: "Empresas", f: function (r) {
          return nf(r.empresas); } },
    ], A.top_distritos, { sort: "fob", limite: 10 });

    tabla(document.getElementById("tAcopioTer"), [
      { k: "n", t: "Territorio", l: 1, f: function (r) {
          return "<b>" + esc(r.n) + "</b><span class='sub2'>" +
            nf(r.cartera) + " en cartera · " + nf(r.importadores) +
            " importadores</span>"; } },
      { k: "fob", t: "FOB export", f: function (r) { return usd(r.fob); } },
      { k: "empresas_export", t: "Exportadores", f: function (r) {
          return nf(r.empresas_export); } },
    ], A.territorios, { sort: "fob", limite: 10 });

    /* Las plantas certificadas no ubican nada —SENASA da región y nada más
       fino— pero dicen quién tiene infraestructura de acopio, que es lo que
       separa a un socio posible de una razón social. */
    if (s.empacadoras) {
      var reg = Object.keys(s.por_region || {}).slice(0, 4).join(", ");
      document.getElementById("expSenasa").innerHTML =
        "<span class='h'>Quién tiene planta, y quién no la usa para exportar</span>" +
        "SENASA certifica establecimientos por producto y mercado: hay <b>" +
        nf(s.empacadoras) + " plantas de empaque</b> y " +
        nf(s.lugares_produccion) + " lugares de producción en las listas de " +
        esc((A.senasa_cobertura || {productos: []}).productos.join(", ")) +
        ". De las plantas, <b>" +
        nf(s.sin_embarque_propio) + " no embarcan a su nombre</b>: tienen " +
        "acopio y venden por medio de terceros, que es el perfil de un socio " +
        "logístico. Están sobre todo en " + esc(reg) + ". Los fundos " +
        "certificados no son socios: son demanda de insumo con certificación " +
        "encima. Estas listas no ubican —traen región y nada más fino—, así " +
        "que se usan como atributo sobre empresas que el manifiesto ya sitúa. " +
        "De " + esc((A.senasa_cobertura || {sin_lista: []}).sin_lista.join(" y ")) +
        " SENASA publica solo los protocolos por mercado, sin lista de " +
        "establecimientos: de esos dos no se sabe quién tiene planta, pero el " +
        "manifiesto sí los sitúa.";
      /* Y se sitúan aquí: es lo único que hay para los dos productos que la
         capa de certificación no cubre, y son 6,070 MM entre ambos. */
      var sl = A.sin_lista_senasa || {};
      var filas = [];
      Object.keys(sl).forEach(function (k) {
        sl[k].top.slice(0, 5).forEach(function (t) {
          filas.push({prod: k, n: t.n, dep: t.dep, fob: t.fob,
                      empresas: t.empresas,
                      hub: t.hub || "sin centro",
                      horas: t.horas === null ? 99 : t.horas});
        });
      });
      if (filas.length) {
        var cont = document.getElementById("expSinLista");
        cont.innerHTML = "<div class='eyebrow'>Uva y espárrago · dónde están, " +
          "según el manifiesto</div><div class='tw'><table id='tSinLista'></table></div>" +
          "<p class='sub'>" + esc(Object.keys(sl).map(function (k) {
            return k + ": " + sl[k].salvedad; }).join(" · ")) + "</p>";
        tabla(document.getElementById("tSinLista"), [
          { k: "prod", t: "Producto", l: 1, f: function (r) {
              return "<span class='tag'>" + esc(r.prod) + "</span>"; } },
          { k: "n", t: "Distrito", l: 1, f: function (r) {
              return "<b>" + esc(r.n) + "</b><span class='sub2'>" +
                esc(r.dep) + "</span>"; } },
          { k: "fob", t: "FOB", f: function (r) { return usd(r.fob); } },
          { k: "empresas", t: "Empresas", f: function (r) {
              return nf(r.empresas); } },
          { k: "horas", t: "Al centro", f: function (r) {
              return r.horas === 99 ? "—" : nf(r.horas, 1) + " h"; } },
        ], filas, { sort: "fob" });
      }
    }
  }).catch(fallo);
}

/* El puente se dibuja al ancho de su caja: al cambiar el ancho de la ventana
   se vuelve a dibujar, si la vista está a la vista. */
(function () {
  var t = null;
  window.addEventListener("resize", function () {
    clearTimeout(t);
    t = setTimeout(function () {
      var el = document.getElementById("expPuente");
      if (!el || !el.clientWidth || !EXPM || !EXPM.por_anio[PUENTE_EXP.anio]) return;
      pintarPuente(el, EXPM.por_anio[PUENTE_EXP.anio].fob / 1e6);
    }, 150);
  });
})();
