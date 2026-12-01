/* Vista «empresa» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

function impDatos() {
  return Promise.all([cargar("importaciones/mercado"),
                      cargar("importaciones/importadores")]);
}

/* --------------------------------------------------- perfil de una empresa -- */
function bloqueImportaciones(ruc, M, IMP) {
  var e = IMP[ruc];
  if (!e) {
    return '<div class="card" style="margin-top:16px"><div class="h">' +
      "<h3>Importaciones históricas</h3></div><div class='b'><p>" +
      "Sin información histórica suficiente. Esta empresa figura en el " +
      "directorio, pero no se encontraron operaciones de importación de " +
      "insumos en las semanas de manifiestos descargadas hasta ahora.</p>" +
      "</div></div>";
  }
  var actual = M.anio_en_curso;
  var aniosConDato = Object.keys(e.por_anio).sort();
  var completos = aniosConDato.filter(function (a) {
    return a !== actual && (M.cobertura_semanas[a] || 0) >= 45; });
  var ult = completos.length ? completos[completos.length - 1] : null;

  return '<div class="card" style="margin-top:16px"><div class="h">' +
      "<h3>Importaciones históricas</h3>" +
      '<span class="eyebrow">FOB registrado en aduanas</span></div>' +
    '<div class="b">' +
      '<div class="kpis" style="margin:0 0 14px">' +
        "<div><span class='v'>" + usd(e.por_anio[actual] ? e.por_anio[actual].fob : 0) +
          "</span><span class='l'>importado " + actual + " YTD</span>" +
          "<span class='s'>hasta " + esc(e.ultima) + "</span></div>" +
        "<div><span class='v'>" + (ult ? usd(e.por_anio[ult].fob) : "sin datos") +
          "</span><span class='l'>" + (ult ? "importado " + ult : "último año completo") +
          "</span><span class='s'>" + (ult ? M.cobertura_semanas[ult] +
            " de 52 semanas archivadas" : "sin año completo descargado") +
          "</span></div>" +
        "<div><span class='v'>" + usd(e.total.fob) + "</span><span class='l'>" +
          "acumulado registrado</span><span class='s'>" + nf(e.total.ops) +
          " operaciones · CIF " + usd(e.total.cif) + "</span></div>" +
        "<div><span class='v'>" + nf(e.paises.length) + "</span><span class='l'>" +
          "países de origen</span><span class='s'>" +
          esc(e.primera) + " a " + esc(e.ultima) + "</span></div>" +
      "</div>" +

      '<div class="eyebrow">Corte por año</div>' +
      '<div class="chips" id="impAnioSel" style="margin:6px 0 10px"></div>' +
      '<div id="impMesBloque">' +
        '<div class="eyebrow">Importaciones mensuales · FOB</div>' +
        '<div class="serie" id="impMes"></div>' +
        '<p class="sub" id="impMesNota"></p>' +
      "</div>" +

      '<div class="eyebrow" style="margin-top:14px">Importaciones anuales</div>' +
      '<div class="serie" id="impAnual"></div>' +
      '<p class="sub" id="impAnualNota"></p>' +

      '<div class="grid2" style="margin-top:14px">' +
        "<div><div class='eyebrow'>Principales productos importados</div>" +
          "<div class='barras compact' id='impCat'></div></div>" +
        "<div><div class='eyebrow'>Principales países de origen</div>" +
          "<div class='barras compact' id='impPais'></div></div>" +
      "</div>" +
      "<div class='eyebrow' style='margin-top:12px'>Partidas arancelarias</div>" +
      "<div class='barras compact' id='impPart'></div>" +
      '<p class="sub" id="impCorteNota"></p>' +
      '<p class="sub">Valor <b>FOB importado</b>, no facturación de la empresa. ' +
      'Fuente: microdatos de manifiestos de SUNAT bajo la Ley 27806.</p>' +
    "</div></div>";
}

function pintarImportaciones(ruc, M, IMP) {
  var e = IMP[ruc];
  if (!e) return;
  var actual = M.anio_en_curso;
  var conDato = Object.keys(e.por_anio).sort();

  /* Selector de año. Manda sobre toda la ficha: el mensual, los productos, los
     países y las partidas. Un año se puede elegir si tiene semanas detrás
     —eso lo dice el mercado, no la empresa—; los que no las tienen se muestran
     igual, apagados, para que se vea que el hueco es de la descarga y no de la
     empresa. «Todos» agrega lo medido hasta hoy. */
  var sel = document.getElementById("impAnioSel");
  var medibles = M.anios_pedidos.filter(function (a) {
    return (M.cobertura_semanas[a] || 0) > 0; });
  var elegido = conDato.indexOf(actual) >= 0
    ? actual : (conDato[conDato.length - 1] || medibles[medibles.length - 1]);
  sel.innerHTML = '<button class="chip" data-a="" aria-pressed="false">' +
    "Todos</button>" + M.anios_pedidos.map(function (a) {
    var hay = medibles.indexOf(a) >= 0;
    return '<button class="chip" data-a="' + a + '"' +
      (hay ? "" : " disabled title=\"sin semanas descargadas para " + a + "\"") +
      ' aria-pressed="' + (a === elegido) + '">' + a +
      (a === actual ? " YTD" : "") + "</button>";
  }).join("");

  function barrasDeAnio(anio) {
    var c = anio ? ((e.cubo[anio] || {}).cat || []) : e.categorias;
    var p = anio ? ((e.cubo[anio] || {}).pais || []) : e.paises;
    var t = anio ? ((e.cubo[anio] || {}).part || []) : e.partidas;
    barras(document.getElementById("impCat"), c.slice(0, 8).map(
      function (x) { return { n: x.n, v: x.fob, t: usd(x.fob) }; }));
    barras(document.getElementById("impPais"), p.slice(0, 8).map(
      function (x) { return { n: pais(x.n), v: x.fob, t: usd(x.fob) }; }));
    barras(document.getElementById("impPart"), t.slice(0, 8).map(
      function (x) { return { n: x.n, v: x.fob, t: usd(x.fob) }; }));
    var nota = document.getElementById("impCorteNota");
    if (!nota) return;
    if (!anio) {
      nota.textContent = "Todo lo medido: " + M.total.semanas +
        " semanas archivadas entre " + e.primera + " y " + e.ultima + ".";
    } else if (!c.length) {
      nota.textContent = anio + " sí se midió —" + M.cobertura_semanas[anio] +
        " semanas archivadas— y esta empresa no registra importaciones de " +
        "insumos en ese año.";
    } else {
      nota.textContent = "Corte de " + anio + ", sobre " +
        M.cobertura_semanas[anio] + " semanas archivadas.";
    }
  }

  function mensual(anio) {
    var caja = document.getElementById("impMesBloque");
    if (caja) caja.hidden = !anio;
    if (anio) {
      var val = [], hay = [];
      for (var m = 1; m <= 12; m++) {
        var k = anio + "-" + (m < 10 ? "0" + m : m);
        hay.push(!!M.cobertura_mes[k]);
        val.push(e.por_mes[k] || 0);
      }
      var mx = Math.max.apply(null, val.filter(function (v, i) {
        return hay[i]; }));
      if (!isFinite(mx) || mx <= 0) mx = 1;
      document.getElementById("impMes").innerHTML = val.map(function (v, i) {
        if (!hay[i]) {
          return '<div class="sb vacio" title="' + MESES_IMP[i] + " " + anio +
            ' · sin semanas descargadas"><i></i><b>' + MESES_IMP[i] +
            "</b></div>";
        }
        var h = Math.max(2, Math.round(100 * v / mx));
        return '<div class="sb' + (v > 0 ? '' : ' cero') + '" title="' +
          MESES_IMP[i] + " " + anio + " · " +
          (v > 0 ? usd(v) : "sin importaciones registradas") +
          '"><i style="height:' + (v > 0 ? h : 2) + '%"></i><b>' +
          MESES_IMP[i] + "</b></div>";
      }).join("");
      var conSem = hay.filter(Boolean).length;
      document.getElementById("impMesNota").textContent =
        conSem + " de 12 meses de " + anio + " tienen semanas descargadas. " +
        "Los meses sin barra no son cero: son meses cuyos manifiestos todavía " +
        "no se archivaron.";
    }
    barrasDeAnio(anio);
    sel.querySelectorAll(".chip").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.a === (anio || ""))); });
  }
  sel.onclick = function (ev) {
    var b = ev.target.closest("button");
    if (b && !b.disabled) mensual(b.dataset.a);
  };
  mensual(elegido);

  /* Anual. Hay dos maneras de que un año no tenga barra y significan cosas
     opuestas: que no se hayan descargado sus semanas —no sabemos— o que sí se
     hayan medido y esta empresa no haya importado —sabemos que no importó—.
     La primera es un hueco declarado; la segunda es un cero de verdad, y es la
     única circunstancia en que este módulo puede escribir US$ 0. */
  var va = M.anios_pedidos.map(function (a) {
    return e.por_anio[a] ? e.por_anio[a].fob : 0; });
  var medido = M.anios_pedidos.map(function (a) {
    return (M.cobertura_semanas[a] || 0) > 0; });
  /* Un año con cuatro semanas archivadas no es un año: es una muestra. Dibujar
     su barra al lado de uno completo invita a leer una caída donde solo hay
     archivo faltante, así que se marca y se dice cuántas semanas tiene. */
  var COMPLETO = 45;
  var parcial = M.anios_pedidos.map(function (a) {
    return (M.cobertura_semanas[a] || 0) < COMPLETO; });
  var mxa = Math.max.apply(null, va.filter(function (v, i) {
    return medido[i]; }));
  if (!isFinite(mxa) || mxa <= 0) mxa = 1;
  document.getElementById("impAnual").innerHTML =
    M.anios_pedidos.map(function (a, i) {
      if (!medido[i]) {
        return '<div class="sb vacio" title="' + a +
          ' · sin semanas descargadas: no hay información"><i></i><b>' +
          a + "</b></div>";
      }
      if (!e.por_anio[a]) {
        return '<div class="sb cero" title="' + a + " · " +
          M.cobertura_semanas[a] + ' semanas medidas, sin importaciones ' +
          'registradas de esta empresa"><i style="height:2%"></i><b>' +
          a + "</b></div>";
      }
      var h = Math.max(2, Math.round(100 * va[i] / mxa));
      return '<div class="sb' + (parcial[i] ? " parcial" : "") + '" title="' +
        a + " · " + usd(va[i]) + " · " + M.cobertura_semanas[a] +
        " de 52 semanas archivadas" +
        (parcial[i] ? " · año incompleto, no comparable" : "") +
        '"><i style="height:' + h + '%"></i><b>' + a +
        (parcial[i] ? "*" : "") + "</b></div>";
    }).join("");
  var sinSemanas = M.anios_pedidos.filter(function (a, i) {
    return !medido[i]; });
  var incompletos = M.anios_pedidos.filter(function (a, i) {
    return medido[i] && parcial[i]; });
  document.getElementById("impAnualNota").textContent =
    (incompletos.length
      ? "* " + incompletos.map(function (a) {
          return a + " (" + M.cobertura_semanas[a] + " de 52 semanas" +
            (a === M.anio_en_curso ? ", año en curso" : "") + ")"; }).join(", ") +
        ": barras sobre años incompletos, no comparables contra un año entero. "
      : "") +
    (sinSemanas.length
      ? sinSemanas.join(" y ") + " aparecen en hueco porque sus manifiestos " +
        "todavía no se descargan: no son años sin importaciones, son años sin " +
        "medir."
      : "");

}

/* Un despacho de 263 kg no es «0 t». Por debajo de la tonelada la unidad
   sigue siendo el kilo, y redondear a cero borra el dato. */
function peso(kg) {
  if (kg >= 1e6) return nf(Math.round(kg / 1000)) + " t";
  if (kg >= 1000) return nf(kg / 1000, 1) + " t";
  return nf(Math.round(kg)) + " kg";
}
var MES_LAR = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
               "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre",
               "Diciembre"];
var ANIO_DESDE = 2021;          // el eje anual arranca aquí aunque no haya dato

function ejeTemporal(valores, fechas) {
  valores = valores || [];
  fechas = fechas || [];

  if (PERIODO === "mensual") {
    var vm = new Array(12).fill(0), hay = new Array(12).fill(false);
    fechas.forEach(function (f, i) {
      /* La semana se imputa al mes en que empieza. Una que cruza el cambio de
         mes queda entera del lado en que abre: partirla exigiría el detalle
         diario, que el manifiesto semanal no trae. */
      var m = parseInt(String(f).slice(5, 7), 10) - 1;
      if (m >= 0 && m < 12) { vm[m] += valores[i] || 0; hay[m] = true; }
    });
    return {
      etq: MES_COR, etqLarga: MES_LAR, val: vm, hay: hay,
      titulo: "Continuidad · FOB por mes",
      nota: "Suma medida de cada mes. Los meses sin barra no tienen semanas " +
            "de manifiesto archivadas: no hay registro, no es que no haya " +
            "habido importación."
    };
  }

  if (PERIODO === "anual") {
    var anios = fechas.map(function (f) { return parseInt(String(f).slice(0, 4), 10); })
                      .filter(function (a) { return a > 1900; });
    var hasta = anios.length ? Math.max.apply(null, anios) : ANIO_DESDE;
    var desde = Math.min(ANIO_DESDE, anios.length ? Math.min.apply(null, anios) : ANIO_DESDE);
    var etq = [], va = [], ha = [];
    for (var a = desde; a <= hasta; a++) {
      etq.push(String(a));
      va.push(0);
      ha.push(false);
    }
    fechas.forEach(function (f, i) {
      var k = parseInt(String(f).slice(0, 4), 10) - desde;
      if (k >= 0 && k < va.length) { va[k] += valores[i] || 0; ha[k] = true; }
    });
    return {
      etq: etq, etqLarga: etq, val: va, hay: ha,
      titulo: "Continuidad · FOB por año",
      nota: "Suma medida de cada año. SUNAT mantiene una ventana móvil de diez " +
            "semanas y no un histórico, así que solo el año en curso tiene " +
            "registro; los demás se muestran vacíos y no en cero."
    };
  }

  /* Medido: la semana tal cual, que es la unidad en que llega el manifiesto. */
  return {
    etq: fechas.map(function (f) {
      return String(f).slice(8) + "/" + String(f).slice(5, 7); }),
    etqLarga: fechas.map(function (f) { return "Semana del " + f; }),
    val: valores.slice(),
    hay: valores.map(function () { return true; }),
    titulo: "Continuidad · FOB por semana",
    nota: "Cada barra es una semana de manifiestos, tal como los publica SUNAT."
  };
}

/* Dibuja la serie con el eje que corresponda al periodo. Mantiene la misma
   marca visual de siempre: .serie > .sb > i + b. */
function pintarSerie(el, valores, fechas, elTitulo, elNota) {
  if (!el) return;
  var e = ejeTemporal(valores, fechas);
  var mx = Math.max.apply(null, e.val.filter(function (v, i) { return e.hay[i]; }));
  if (!isFinite(mx) || mx <= 0) mx = 1;
  el.innerHTML = e.val.map(function (v, i) {
    if (!e.hay[i]) {
      return '<div class="sb vacio" title="' + esc(e.etqLarga[i]) +
        ' · sin registro"><i></i><b>' + esc(e.etq[i]) + "</b></div>";
    }
    var h = Math.max(2, Math.round(100 * v / mx));
    return '<div class="sb" title="' + esc(e.etqLarga[i]) + " · " + usd(v) +
      '"><i style="height:' + h + '%"></i><b>' + esc(e.etq[i]) + "</b></div>";
  }).join("");
  if (elTitulo) elTitulo.textContent = e.titulo;
  if (elNota) elNota.textContent = e.nota;
}

function vistaEmpresa(ruc) {
  var caja = document.getElementById("empPerfil");
  esqueleto(caja);
  var grupo = ruc.slice(-2);
  Promise.all([cargar("perfil/" + grupo), cargar("perfil_idx"),
               cargar("geo_min")]).then(function (r) {
    var P = r[0][ruc], IDX = r[1], GEO = r[2];
    if (!P) {
      caja.innerHTML = '<div class="card"><div class="b"><p>No hay perfil ' +
        'para el RUC <span class="mono">' + esc(ruc) + '</span>. El directorio ' +
        'cubre el padrón agrícola y a quien registra comercio exterior.</p>' +
        '<p><a class="vermapa" href="#empresas">Volver al directorio</a></p>' +
        "</div></div>";
      return;
    }
    PERFIL = P;
    var SEM = IDX.semanas;
    var I = P.imp, E = P.exp;

    var kpis = [];
    if (I) {
      kpis.push([pFob(I.fob, SEM), "importación " + pSuf(SEM),
                 usd(I.fob) + " medidos en " + SEM + " semanas"]);
      kpis.push([peso(I.kg), "peso importado",
                 I.partidas + " partidas · " + I.lineas + " despachos"]);
      kpis.push([I.semanas + " de " + IDX.semanas, "semanas con despacho",
                 I.semanas >= IDX.semanas - 1 ? "flujo continuo"
                   : (I.semanas <= 2 ? "compra puntual" : "flujo intermitente")]);
    }
    if (E) {
      kpis.push([pFob(E.fob, SEM), "agroexportación " + pSuf(SEM),
                 usd(E.fob) + " medidos en " + SEM + " semanas"]);
      if (E.kg) {
        kpis.push([peso(E.kg), "peso exportado",
                   (E.partidas || 0) + " partidas · " +
                   (E.lineas || 0) + " embarques"]);
      }
      kpis.push([nf(E.destinos) + (E.destinos === 1 ? " país" : " países"),
                 "destinos", E.semanas
                   ? E.semanas + " de " + SEM + " semanas con embarque" : ""]);
    }
    if (!kpis.length) {
      kpis.push([esc(P.clase || "—"), "clase declarada",
                 "sin comercio exterior registrado"]);
      kpis.push([esc(P.estado || "—"), "estado en el padrón",
                 esc(P.condicion || "")]);
    }

    var loc = [P.dist, P.prov, P.dep].filter(Boolean).join(" · ");
    var pares = [];
    if (P.dir) pares.push(["Domicilio fiscal", esc(P.dir)]);
    if (loc) pares.push(["Ubicación", esc(loc)]);
    if (P.estado) pares.push(["Estado", esc(P.estado) +
      (P.condicion ? " · " + esc(P.condicion) : "")]);
    if (P.ter && P.ter !== "Fuera de territorio")
      pares.push(["Territorio de venta",
        enlaceMapa(esc(P.ter), "ter=" + P.rank)]);
    else if (P.lat !== undefined)
      pares.push(["Territorio de venta", "fuera de todo territorio"]);
    if (P.hub) pares.push(["Centro que la sirve", esc(P.hub) +
      (P.h_hub !== null && P.h_hub !== undefined
        ? " · " + nf(P.h_hub, 1) + " h" : "")]);
    if (P.rubro) pares.push(["Rubro de importación", esc(P.rubro)]);

    caja.innerHTML =
      '<div class="card"><div class="h">' +
        "<h3>" + esc(P.n || ruc) + "</h3>" +
        '<span class="eyebrow"><span class="mono">' + esc(ruc) + "</span>" +
        (P.clase ? " · " + esc(P.clase) : "") + "</span></div>" +
        /* Migas en lugar de «Volver al directorio»: dicen dónde está la ficha
           dentro del sitio y cada tramo lleva a su nivel. Misma línea, mismo
           alto que el enlace que reemplazan. */
        '<div class="b"><nav class="migas sub" aria-label="Ruta"><ol>' +
          '<li>Empresas</li>' +
          '<li><a class="vermapa" href="#empresas">Directorio</a></li>' +
          '<li aria-current="page">' + esc(P.n || ruc) + "</li>" +
        "</ol></nav></div>" +
      "</div>" +
      '<div class="kpis" style="margin-top:14px">' +
        kpis.map(function (k) {
          return "<div><span class='v'>" + k[0] + "</span><span class='l'>" +
            k[1] + "</span><span class='s'>" + k[2] + "</span></div>";
        }).join("") +
      "</div>" +

      '<div class="grid2" style="margin-top:16px">' +
        '<div class="card"><div class="h"><h3>Dónde está</h3>' +
          '<span class="eyebrow">Domicilio fiscal</span></div>' +
          '<div class="b"><canvas id="empMapa" class="locmap"></canvas>' +
          '<dl class="pares">' + pares.map(function (x) {
            return "<dt>" + x[0] + "</dt><dd>" + x[1] + "</dd>"; }).join("") +
          "</dl>" +
          '<p class="sub">El domicilio fiscal no es el lugar de cultivo: un ' +
          'agroexportador con fundo en La Libertad suele estar inscrito en ' +
          'Lima. Sirve para saber a quién visitar cuando se está en la zona.</p>' +
          "</div></div>" +
        '<div class="card"><div class="h"><h3>Qué importa</h3>' +
          '<span class="eyebrow">FOB ' + pSuf(SEM) + "</span></div>" +
          '<div class="b">' + (I
            ? '<div class="barras compact" id="empCats"></div>' +
              '<div class="eyebrow" style="margin-top:12px" id="empSerieTit">' +
              "Continuidad</div>" +
              '<div class="serie" id="empSerie"></div>' +
              '<p class="sub" id="empSerieNota"></p>'
            : "<p>Sin importación registrada en la ventana de aduanas.</p>") +
          "</div></div>" +
      "</div>" +

      (I ? '<div class="grid2" style="margin-top:16px">' +
        '<div class="card"><div class="h"><h3>De dónde viene</h3>' +
          '<span class="eyebrow">País de origen</span></div>' +
          '<div class="b"><div class="barras compact" id="empPaises"></div></div></div>' +
        '<div class="card"><div class="h"><h3>Qué producto</h3>' +
          '<span class="eyebrow">Glosa de la partida</span></div>' +
          '<div class="b"><div class="barras compact" id="empGlosas"></div></div></div>' +
      "</div>" +
      '<div class="card" style="margin-top:16px"><div class="h">' +
        "<h3>Los mayores despachos, uno por uno</h3>" +
        '<span class="eyebrow">Descripción comercial del declarante</span></div>' +
        '<div class="tw"><table id="tEmpDesc"></table></div>' +
        '<div class="b"><p class="sub">La descripción la escribe el propio ' +
        'declarante en el manifiesto: es el detalle más fino que existe de qué ' +
        'compró esta empresa, marca y modelo incluidos cuando los declara.</p>' +
        "</div></div>" : "") +

      (E && E.partidas_top && E.partidas_top.length
        ? '<div class="grid2" style="margin-top:16px">' +
          '<div class="card"><div class="h"><h3>Qué exporta</h3>' +
            '<span class="eyebrow">Partida arancelaria</span></div>' +
            '<div class="b"><div class="barras compact" id="empExpP"></div></div></div>' +
          '<div class="card"><div class="h"><h3>Hacia dónde</h3>' +
            '<span class="eyebrow">País de destino</span></div>' +
            '<div class="b"><div class="barras compact" id="empExpD"></div></div></div>' +
          "</div>" : "") +

      '<div id="empImportHist"></div>' +
      '<p class="sub" style="margin-top:14px">Microdatos de manifiestos de ' +
      'SUNAT bajo la Ley 27806, ' + IDX.semanas + ' semanas de junio a agosto ' +
      'de 2026. El mensual y el anual extrapolan esa ventana sin corregir ' +
      'estacionalidad; «medido» es la única cifra dura. Identidad y ' +
      'domicilio, del padrón reducido del RUC.</p>';

    function barrasDe(id, filas) {
      var el = document.getElementById(id);
      if (el) barras(el, filas.map(function (x) {
        return { n: x.n, v: x.fob, t: pFob(x.fob, SEM) }; }));
    }
    if (I) {
      barrasDe("empCats", I.cats);
      barrasDe("empPaises", I.paises);
      barrasDe("empGlosas", I.glosas);
      pintarSerie(document.getElementById("empSerie"), I.serie, IDX.sems,
                  document.getElementById("empSerieTit"),
                  document.getElementById("empSerieNota"));
      tabla(document.getElementById("tEmpDesc"), [
        { k: "d", t: "Descripción declarada", l: 1, f: function (r) {
            return esc(r.d); } },
        { k: "p", t: "Partida", l: 1, f: function (r) {
            return '<span class="mono">' + esc(r.p) + "</span>"; } },
        { k: "o", t: "Origen", l: 1, f: function (r) { return esc(r.o); } },
        { k: "kg", t: "Kilos", f: function (r) { return nf(Math.round(r.kg)); } },
        { k: "fob", t: "FOB del despacho", f: function (r) {
            return usd(r.fob); } }
      ], I.desc, { sort: "fob" });
    }
    if (E && E.partidas_top && E.partidas_top.length) {
      barrasDe("empExpP", E.partidas_top);
      barrasDe("empExpD", E.paises);
    }
    /* El perfil ya tiene su localizador chico; el mapa completo va debajo,
       centrado en la empresa cuando se sabe donde esta. */
    mapaEn("mapPerfil", P.lat !== undefined
      ? "#pt=" + P.lat + "," + P.lon + ",0.6"
      : (P.rank > 0 ? "#ter=" + P.rank : "#peru"));

    pintarPerfilExport(ruc);

    /* La capa historica de importaciones. Se pide solo aqui: son 568 KB que
       quien mira una ficha de productor no tiene por que descargar. */
    impDatos().then(function (r) {
      var M = r[0], IMP = r[1];
      var slot = document.getElementById("empImportHist");
      if (!slot) return;
      slot.innerHTML = bloqueImportaciones(ruc, M, IMP);
      pintarImportaciones(ruc, M, IMP);
    }).catch(function () {});

    var cv = document.getElementById("empMapa");
    if (cv) {
      cv.setAttribute("role", "img");
      cv.setAttribute("aria-label", "Ubicación de " + (P.n || "la empresa") +
        (P.dep ? " en el mapa del Perú, departamento de " + P.dep : " en el mapa del Perú") + ".");
      dibujarLocalizador(cv, P, GEO);
      if (!window.__locObs) {
        window.__locObs = true;
        window.addEventListener("resize", repintarLocalizador);
      }
    }
  }).catch(fallo);
}


/* ------------------------------- la ficha, del lado exportador ----------
   La ficha traía la exportación de la ventana de diez semanas, que es lo
   único que había cuando se escribió. Hoy existen cinco años medidos y el
   recorte pesa 1.25 MB: se pide aquí y no en la portada, igual que la capa
   histórica de importación.

   Y trae algo que la ventana de diez semanas no podía dar: el origen
   declarado en el manifiesto, que apunta al fundo y no al domicilio fiscal.
   Por eso una empresa con oficina en Lima aparece aquí en La Libertad. */
function pintarPerfilExport(ruc) {
  var caja = document.getElementById("empExpHist");
  if (!caja) return;
  cargar("exportaciones/exportadores_min").then(function (D) {
    var e = (D.emp || []).filter(function (x) { return x.r === ruc; })[0];
    if (!e) {
      caja.innerHTML = "";
      return;
    }
    var m = D.meta, anios = m.anios;
    var serie = anios.map(function (a) {
      return {a: a, v: e.a[a] || 0, hay: e.a[a] !== undefined};
    });
    var mx = Math.max.apply(null, serie.map(function (s) { return s.v; })) || 1;

    caja.innerHTML =
      '<div class="card" style="margin-top:16px">' +
      '<div class="h"><h3>Cinco años de embarques</h3>' +
      '<span class="eyebrow">' + esc(anios[0]) + "–" +
      esc(anios[anios.length - 1]) + " · manifiesto de SUNAT</span></div>" +
      '<div class="b">' +
      '<div class="kpis">' +
      kpi(usd(e.t), "FOB exportado", "medido, no anualizado") +
      kpi(nf(e.np), e.np === 1 ? "destino" : "destinos",
          e.f.length ? e.f[0].n : "") +
      kpi(e.d ? esc(depNom(e.d)) : "—", "origen declarado",
          e.d ? "ubigeo del manifiesto, no domicilio fiscal"
              : "sin ubigeo en el manifiesto") +
      kpi(esc(e.de) + " → " + esc(e.ha), "primer y último embarque",
          nf(e.o) + " operaciones") +
      "</div>" +
      '<div class="serie" style="margin-top:14px">' +
      serie.map(function (s) {
        var h = Math.max(2, Math.round(100 * s.v / mx));
        if (!s.hay) {
          return '<div class="sb vacio" title="' + esc(s.a +
            "\n\nsin embarque en este año") + '"><i></i><b>' + s.a +
            "</b></div>";
        }
        return '<div class="sb" title="' + esc(s.a + "\n\nFOB: " + usd(s.v)) +
          '"><i style="height:' + h + '%"></i><b>' + s.a + "</b></div>";
      }).join("") + "</div>" +
      '<div class="grid2" style="margin-top:22px">' +
      '<div class="sub-card"><div class="eyebrow">Qué embarca</div>' +
      '<div class="barras compact" id="empExpFam"></div></div>' +
      '<div class="sub-card"><div class="eyebrow">A dónde</div>' +
      '<div class="barras compact" id="empExpPais"></div></div>' +
      "</div>" +
      '<p class="sub">FOB de exportación registrado en aduanas: no es ' +
      "facturación ni ventas. El último mes de la serie está incompleto por " +
      "el rezago de regularización, así que " + esc(anios[anios.length - 1]) +
      " no se compara con un año cerrado.</p>" +
      "</div></div>";

    barras(document.getElementById("empExpFam"), e.f.map(function (x) {
      return {n: x.n, v: x.v, t: usd(x.v)}; }));
    barras(document.getElementById("empExpPais"), e.p.map(function (x) {
      return {n: pais(x.n), v: x.v, t: usd(x.v)}; }));
  }).catch(function () { caja.innerHTML = ""; });
}
