/* Dashboard AgroJuntos.
   Cada vista carga su propio JSON la primera vez que se abre: el directorio de
   empresas pesa más que todo el resto junto y no debe frenar la portada. */
(function () {
"use strict";

var cache = {};
function cargar(nombre) {
  if (cache[nombre]) return cache[nombre];
  cache[nombre] = fetch("/data/" + nombre + ".json").then(function (r) {
    if (!r.ok) throw new Error(nombre + ": HTTP " + r.status);
    return r.json();
  });
  return cache[nombre];
}

/* nf(), usd(), pct(), hayDato() y SIN_DATO viven en formato.js. */
function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}
function css(n) {
  return getComputedStyle(document.documentElement).getPropertyValue(n).trim();
}

/* --------------------------------------------------------------- tabla -- */
/* El scroll lateral, solo cuando la tabla no cabe.

   Esto cierra un problema que quedó declarado en el CSS y sin resolver: un
   contenedor con `overflow-x:auto` es un contenedor de scroll, y entonces la
   cabecera `sticky` se pega a él —que no se desplaza en vertical— en vez de al
   borde de la ventana, y se pierde de vista al bajar. No había forma de tener
   las dos cosas a la vez... mientras el contenedor tuviera scroll siempre.

   Así que no lo tiene siempre. Se mide después de pintar: si la tabla cabe, el
   contenedor se queda sin overflow y la cabecera se pega a la ventana, que es
   lo que hace falta en una tabla larga. Si no cabe —pantalla angosta, o una
   tabla de quince columnas— aparece el scroll lateral y con él la primera
   columna fija, que es lo que hace falta ahí. Cada tabla elige, y lo vuelve a
   elegir cuando cambia el ancho. */
/* Columnas por prioridad. Una columna puede declararse con `p:2` o `p:3`, donde
   3 es la primera que sobra. No se ocultan por ancho de pantalla sino por lo
   que de verdad pasa: se muestran todas, se mide, y si no caben se va quitando
   de menos importante a más hasta que quepan. Una pantalla de 1920 ve la tabla
   entera; una de 1280 ve las que importan; ninguna decide por adelantado.

   Lo que queda oculto no se pierde: se exporta igual en el CSV, porque lo que
   sobra en una pantalla no sobra en una hoja de cálculo. */
function medirDesborde(tablaEl) {
  var caja = tablaEl.closest ? tablaEl.closest(".tw") : null;
  if (!caja) return;
  var maxP = +(tablaEl.dataset.maxp || 1);

  /* Primero todo visible y sin overflow: medir con el scroll puesto haría que
     una tabla que ya cabe siguiera pareciendo que no cabe, por el ancho de su
     propia barra. */
  caja.classList.remove("desborda");
  for (var p = 2; p <= maxP; p++) tablaEl.classList.remove("sin-p" + p);

  var quitada = maxP + 1;
  while (tablaEl.scrollWidth > caja.clientWidth + 1 && quitada > 2) {
    quitada--;
    tablaEl.classList.add("sin-p" + quitada);
  }
  if (tablaEl.scrollWidth > caja.clientWidth + 1) caja.classList.add("desborda");

  /* Una region que se desplaza con el raton tiene que poder desplazarse con el
     teclado. Solo cuando de verdad desborda: un `tabindex` en una caja que no
     se mueve agrega una parada inutil al recorrido del tabulador. */
  if (caja.classList.contains("desborda")) {
    caja.setAttribute("tabindex", "0");
    caja.setAttribute("role", "region");
    if (!caja.getAttribute("aria-label")) {
      caja.setAttribute("aria-label",
        "Tabla: " + nombreTabla(caja) + ", desplazable en horizontal");
    }
  } else {
    caja.removeAttribute("tabindex");
    caja.removeAttribute("role");
    caja.removeAttribute("aria-label");
  }

  /* Y se dice cuántas se soltaron. Una columna que desaparece sin aviso es una
     columna que el lector cree que no existe; sabiendo que está, sabe que
     puede ensanchar la ventana o bajarse el CSV, donde van todas. */
  var ocultas = tablaEl.querySelectorAll("thead th.p2, thead th.p3").length
    ? [].filter.call(tablaEl.querySelectorAll("thead th"), function (th) {
        return th.offsetParent === null;
      }).length
    : 0;
  var nota = caja.querySelector(".ocultas");
  if (!ocultas) { if (nota) nota.remove(); return; }
  if (!nota) {
    nota = document.createElement("p");
    nota.className = "ocultas sub";
    caja.appendChild(nota);
  }
  nota.textContent = ocultas === 1
    ? "1 columna oculta porque no entra; está en el CSV."
    : ocultas + " columnas ocultas porque no entran; están en el CSV.";
}

(function revisarDesbordes() {
  var t = null;
  window.addEventListener("resize", function () {
    clearTimeout(t);
    t = setTimeout(function () {
      document.querySelectorAll(".tw table").forEach(medirDesborde);
    }, 120);
  });
})();

/* Ordena por la columna que se pulse y recuerda el sentido. Las columnas se
   declaran con su extractor, de modo que ordenar usa el valor crudo y no el
   texto ya formateado —ordenar "US$ 1.2 MM" como cadena da resultados
   absurdos—. */
/* El CSV de lo que se está viendo.

   «Lo que se está viendo» quiere decir las filas que quedaron después de los
   filtros y en el orden elegido, pero con TODAS las columnas: las que la
   pantalla soltó por ancho y las que el tope de filas dejó fuera. Una hoja de
   cálculo no tiene el problema de ancho que tiene una pantalla, y recortar ahí
   lo mismo que aquí sería trasladar una limitación que allá no existe.

   El valor va crudo, no formateado. `c.v` es el extractor que la tabla ya usa
   para ordenar —el número, no «US$ 1.2 MM»—, y cuando no lo hay se limpia el
   HTML del formateador. Un CSV con «US$ 1.2 MM» no se puede sumar. */
function aTextoPlano(html) {
  var d = document.createElement("div");
  d.innerHTML = html;
  return (d.textContent || "").replace(/\s+/g, " ").trim();
}

function celdaCsv(v) {
  var t = v === null || v === undefined ? "" : String(v);
  return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

function descargarCsv(nombre, cols, filas) {
  var lineas = [cols.map(function (c) { return celdaCsv(aTextoPlano(c.t)); }).join(";")];
  filas.forEach(function (r) {
    lineas.push(cols.map(function (c) {
      var crudo = c.v ? c.v(r) : (r[c.k] !== undefined ? r[c.k] : null);
      var texto = aTextoPlano(c.f(r));
      /* El valor crudo solo gana cuando la celda muestra de verdad un número:
         así el FOB va sumable en vez de «US$ 1.2 MM». Cuando el extractor
         devuelve un código porque con él ordena —la clase de empresa ordena
         por su índice pero se lee «Productor»— manda lo que el lector ve, que
         es lo que significa algo en una hoja de cálculo. */
      if (typeof crudo === "number" && /\d/.test(texto)) return celdaCsv(crudo);
      return celdaCsv(texto !== "" ? texto : crudo);
    }).join(";"));
  });
  /* Punto y coma y BOM: es lo que Excel en español espera. Con coma y sin BOM,
     el archivo se abre en una sola columna y con los acentos rotos, y entonces
     el botón no sirvió de nada. */
  var blob = new Blob(["﻿" + lineas.join("\r\n")],
                      { type: "text/csv;charset=utf-8;" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
}

/* El botón vive en la cabecera de la tarjeta, junto al título, y no dentro de
   la tabla: es una acción sobre la tabla entera y no sobre una fila. Se crea
   una sola vez por tabla y después solo se le cambia a qué filas apunta, para
   que repintar por un filtro no deje botones sueltos. */
function ponerBotonCsv(el, cols, filas, opts) {
  if (opts.sinCsv) return;
  var tarjeta = el.closest ? el.closest(".card") : null;
  var cabecera = tarjeta ? tarjeta.querySelector(".h") : null;
  if (!cabecera) return;

  var b = cabecera.querySelector(".csv");
  if (!b) {
    b = document.createElement("button");
    b.type = "button";
    b.className = "csv";
    cabecera.appendChild(b);
  }
  var titulo = (tarjeta.querySelector("h3") || {}).textContent || "tabla";
  b.textContent = "CSV";
  b.title = "Descargar " + nf(filas.length) +
            (filas.length === 1 ? " fila" : " filas") +
            " con todas las columnas";
  b.setAttribute("aria-label", b.title);
  b.onclick = function () {
    descargarCsv(slugU(titulo) + ".csv", cols, filas);
  };
}

/* El paginador. Dice dónde está uno y cuánto hay, que es lo que el tope fijo
   no decía: «se muestran 400» dejaba al lector sin saber si faltaban diez
   filas o veinticinco mil, ni cómo llegar a ellas.

   Va después de la tabla y fuera de su contenedor de scroll, para que no se
   escape de vista cuando la tabla se desplaza en lateral. */
function ponerPaginador(el, opts, pag, total, irA) {
  var caja = el.closest ? el.closest(".tw") : null;
  if (!caja) return;
  var previo = caja.parentNode.querySelector(":scope > .pager");
  if (!opts.pagina || total <= opts.pagina) {
    if (previo) previo.remove();
    return;
  }
  var paginas = Math.ceil(total / opts.pagina);
  var desde = pag * opts.pagina + 1;
  var hasta = Math.min(total, (pag + 1) * opts.pagina);

  var nav = previo;
  if (!nav) {
    nav = document.createElement("nav");
    nav.className = "pager";
    nav.setAttribute("aria-label", "Paginación: " + nombreTabla(caja));
    caja.parentNode.insertBefore(nav, caja.nextSibling);
  }
  nav.innerHTML =
    '<button type="button" class="pbtn" data-ir="' + (pag - 1) + '"' +
      (pag === 0 ? " disabled" : "") + ">← Anteriores</button>" +
    '<span class="pinfo" role="status" aria-live="polite">' +
      nf(desde) + "–" + nf(hasta) + " de " + nf(total) +
      '<span class="ppag"> · página ' + nf(pag + 1) + " de " + nf(paginas) +
      "</span></span>" +
    '<button type="button" class="pbtn" data-ir="' + (pag + 1) + '"' +
      (pag + 1 >= paginas ? " disabled" : "") + ">Siguientes →</button>";

  nav.querySelectorAll(".pbtn").forEach(function (b) {
    b.onclick = function () {
      if (b.disabled) return;
      irA(+b.dataset.ir);
      /* Al cambiar de página se vuelve al principio de la tabla: quedarse a
         mitad de la página nueva, donde estaba el dedo, desorienta. */
      caja.scrollIntoView({ block: "start", behavior: "auto" });
    };
  });
}

/* El nombre de una tabla para un lector de pantalla: el título de su
   tarjeta, y si la tarjeta tiene más de una tabla, el rótulo que va encima
   de esta o su número. Antes dos tablas de la misma tarjeta —y sus dos
   paginadores— se llamaban igual, y quien navega por regiones no podía
   distinguirlas (axe: landmark-unique). */
function nombreTabla(caja) {
  var card = caja.closest(".card");
  var t = card && card.querySelector("h3");
  var nombre = t ? t.textContent.trim() : "tabla";
  var todas = card ? card.querySelectorAll(".tw") : [];
  if (todas.length > 1) {
    var rot = null, n = caja.previousElementSibling;
    for (var k = 0; n && k < 4 && !rot; k++, n = n.previousElementSibling) {
      if (n.classList.contains("tw")) break;
      rot = n.matches(".eyebrow,h4") ? n : n.querySelector(".eyebrow,h4");
    }
    nombre += rot && rot.textContent.trim()
      ? " · " + rot.textContent.trim()
      : " · " + ([].indexOf.call(todas, caja) + 1) + " de " + todas.length;
  }
  return nombre;
}

function tabla(el, cols, filas, opts) {
  opts = opts || {};
  var estado = { k: opts.sort || cols[0].k, asc: !!opts.asc };

  el.dataset.maxp = Math.max.apply(null, cols.map(function (c) { return c.p || 1; }));
  /* La página en curso vive en el cierre de esta tabla: cada vez que la vista
     vuelve a llamar a `tabla` —porque cambió un filtro— se empieza de nuevo en
     la primera, que es lo que el lector espera después de filtrar. */
  var pag = 0;

  function pintar() {
    var d = filas.slice().sort(function (a, b) {
      var col = cols.filter(function (c) { return c.k === estado.k; })[0];
      var va = col.v ? col.v(a) : a[col.k], vb = col.v ? col.v(b) : b[col.k];
      var r = typeof va === "string" ? va.localeCompare(vb, "es") : (va - vb);
      return estado.asc ? r : -r;
    });
    /* `todas` es lo filtrado y ordenado sin recortar: es lo que se lleva el
       CSV. `d` es lo que cabe en pantalla. */
    var todas = d;
    /* Primero el recorte (las cien mayores) y después la página: una tabla
       puede tener las dos cosas. Antes `pagina` anulaba a `limite`. */
    var visibles = opts.limite ? d.slice(0, opts.limite) : d;
    d = visibles;
    if (opts.pagina) {
      var desde = pag * opts.pagina;
      d = visibles.slice(desde, desde + opts.pagina);
    }

    /* La tabla se presenta a sí misma. Un lector de pantalla que cae en una
       tabla suelta anuncia «tabla, 9 columnas» y nada más; con el título de su
       tarjeta dentro, anuncia de qué tabla se trata. Va oculta a la vista
       porque en pantalla ese título ya está escrito arriba. */
    var titulo = "";
    var tarj = el.closest ? el.closest(".card") : null;
    var h3 = tarj ? tarj.querySelector("h3") : null;
    if (h3) titulo = '<caption class="vh">' + esc(h3.textContent.trim()) + "</caption>";

    el.innerHTML = titulo +
      "<thead><tr>" + cols.map(function (c) {
        /* Los valores validos de `aria-sort` son «ascending» y «descending».
           Con «asc» el atributo existe pero no significa nada, y el lector de
           pantalla no anuncia el orden: peor que no ponerlo, porque parece
           puesto. */
        var a = c.k === estado.k
          ? ' aria-sort="' + (estado.asc ? "ascending" : "descending") + '"' : "";
        var cls = (c.l ? "l" : "") + (c.p > 1 ? " p" + c.p : "");
        /* El orden se cambia con un botón dentro de la cabecera y no con un
           clic en la celda: una celda no recibe el foco, así que con teclado
           no había forma de ordenar ninguna tabla. */
        return "<th scope=\"col\"" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") +
               a + ' data-k="' + c.k + '"><button type="button" class="ord">' +
               c.t + "</button></th>";
      }).join("") + "</tr></thead><tbody>" +
      /* Sin filas, la tabla lo dice: un cuerpo vacío no se distinguía de una
         tabla que todavía no cargó. */
      (d.length ? "" : '<tr class="vacia"><td colspan="' + cols.length +
        '">Ningún resultado con estos filtros.</td></tr>') +
      d.map(function (row) {
        return "<tr>" + cols.map(function (c) {
          var cls = (c.l ? "l" : "n") + (c.cls ? " " + c.cls : "") +
                    (c.p > 1 ? " p" + c.p : "");
          return '<td class="' + cls + '">' + c.f(row) + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody>";

    medirDesborde(el);
    ponerBotonCsv(el, cols, todas, opts);
    ponerPaginador(el, opts, pag, visibles.length, function (n) { pag = n; pintar(); });

    el.querySelectorAll("th").forEach(function (th) {
      th.querySelector(".ord").onclick = function () {
        var k = th.dataset.k;
        pag = 0;
        if (k === estado.k) estado.asc = !estado.asc;
        else { estado.k = k; estado.asc = !!cols.filter(function (c) {
          return c.k === k; })[0].l; }
        pintar();
        /* Repintar reemplaza la cabecera: el foco vuelve al mismo botón. */
        var nuevo = el.querySelector('th[data-k="' + k + '"] .ord');
        if (nuevo) nuevo.focus();
      };
    });
  }
  pintar();
}

/* -------------------------------------------------------------- resumen -- */
function vistaResumen() {
  cargar("resumen").then(function (D) {
    var k = D.kpi;
    document.getElementById("upd").textContent =
      nf(k.clientes) + " clientes · " + nf(k.territorios) + " territorios";

    document.getElementById("kpis").innerHTML = [
      { v: usd(k.tam), l: "TAM", s: "mercado nacional de insumos" },
      { v: usd(k.sam), l: "SAM", s: Math.round(100 * k.sam / k.tam) + "% del TAM" },
      { v: nf(k.clientes), l: "Clientes", s: "ya compran insumos" },
      { v: "US$ " + nf(k.ticket), l: "Gasto anual", s: "por cliente" },
      { v: nf(k.ha_cosechada / 1e6, 2) + " M", l: "Hectáreas", s: "cosechadas en 2023" },
      { v: nf(k.territorios), l: "Territorios", s: k.territorios_dia + " de un día" }
    ].map(function (x) {
      return '<div><span class="v">' + x.v + '</span><span class="l">' + x.l +
             '</span><span class="s">' + x.s + "</span></div>";
    }).join("");

    /* embudo */
    var base = D.embudo[0].v;
    document.getElementById("funnel").innerHTML = D.embudo.map(function (s) {
      var w = 100 * s.v / base;
      return '<div class="fstep"><span class="n">' + s.n + '</span>' +
        '<span class="v">' + nf(s.v) + '</span>' +
        '<span class="ftrack"><i style="width:' + w.toFixed(2) + '%"></i></span>' +
        '<span class="fpct">' + pct(w) + " del total</span></div>";
    }).join("");

    dibujarCurva(D.curva);
    var pico = D.curva.reduce(function (a, b) { return b.pct > a.pct ? b : a; });
    var top4 = D.curva.slice().sort(function (a, b) { return b.pct - a.pct; })
                 .slice(0, 4);
    document.getElementById("curvaNota").textContent =
      "El pico es " + pico.m + " con " + pct(pico.pct) + " de la demanda anual. " +
      "Cuatro meses concentran " +
      pct(top4.reduce(function (s, x) { return s + x.pct; }, 0), 0) + ".";

    tabla(document.getElementById("tRegiones"), [
      { k: "rank", t: "#", f: function (r) { return r.rank; } },
      { k: "n", t: "Región", l: true, f: function (r) { return esc(r.n); } },
      { k: "sam", t: "SAM anual", f: function (r) { return usd(r.sam); } },
      { k: "cli", t: "Clientes", f: function (r) { return nf(r.cli); } },
      { k: "gasto", t: "US$/ha", f: function (r) { return nf(r.gasto); } },
      { k: "ticket", t: "US$/cliente", f: function (r) { return nf(r.ticket); } },
      { k: "acc", t: "% a <2 h", f: function (r) { return pct(r.acc, 0); } },
      { k: "credito", t: "% crédito", f: function (r) { return pct(r.credito, 0); } },
      { k: "pico", t: "Mes pico", f: function (r) { return r.pico; } },
      { k: "top4", t: "% en 4 meses", f: function (r) { return pct(r.top4, 0); } },
      { k: "arq", t: "Arquetipo", l: true, f: function (r) { return esc(r.arq); } },
      { k: "score", t: "Score", f: function (r) {
          return nf(r.score, 0) + '<span class="mini"><i style="width:' +
                 r.score.toFixed(0) + '%"></i></span>'; } }
    ], D.regiones, { sort: "rank", asc: true });

  }).catch(fallo);
}

/* Un canvas no se entera de nada. Si se dibuja mientras su sección está oculta,
   el contenedor mide cero y las barras salen aplastadas para siempre: el canvas
   guarda píxeles, no una descripción de lo que había que pintar, así que
   mostrar la sección después no lo arregla.

   De ahí las dos defensas. Aquí se sale sin pintar cuando no hay ancho —pintar
   en cero solo serviría para dejar basura—, y más abajo `alMostrar` vuelve a
   llamar a esta función cuando la vista aparece o cambia de tamaño. */
function dibujarCurva(curva) {
  var cv = document.getElementById("curva");
  if (!cv) return;
  /* La caja manda en los dos sentidos: el ancho de la tarjeta y el alto que
     le sobra en su fila, nunca menos de 150px. */
  var caja = cv.parentNode;
  var w = caja.clientWidth, h = Math.max(150, caja.clientHeight);
  if (w <= 0) return;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = w * dpr; cv.height = h * dpr;
  cv.style.width = w + "px"; cv.style.height = h + "px";
  var c = cv.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);

  /* Un lienzo es una imagen para un lector de pantalla: se describe con los
     mismos datos que dibuja, mes por mes, y el pico. */
  var picoC = curva.reduce(function (a, b) { return b.pct > a.pct ? b : a; });
  cv.setAttribute("role", "img");
  cv.setAttribute("aria-label", "Demanda de insumos mes a mes, en porcentaje de la " +
    "demanda anual del país: " + curva.map(function (x) {
      return x.m + " " + pct(x.pct); }).join(", ") +
    ". El pico es " + picoC.m + ", con " + pct(picoC.pct) + ".");

  var mx = Math.max.apply(null, curva.map(function (x) { return x.v; }));
  var pad = 22, bw = (w - pad) / curva.length;
  var orden = curva.slice().sort(function (a, b) { return b.v - a.v; })
                .slice(0, 4).map(function (x) { return x.m; });

  curva.forEach(function (x, i) {
    var bh = (h - pad - 6) * x.v / mx;
    c.fillStyle = orden.indexOf(x.m) >= 0 ? css("--forest") : css("--line");
    c.fillRect(pad / 2 + i * bw + 2, h - pad - bh, bw - 4, bh);
    c.fillStyle = css("--muted");
    c.font = "9px 'IBM Plex Sans','Plex Sans Respaldo',sans-serif";
    c.textAlign = "center";
    c.fillText(x.m, pad / 2 + i * bw + bw / 2, h - 7);
  });
}

/* El buscador es el mismo archivo que usa el atlas. Aquí se le dice cómo cargar
   —con el mismo caché que el resto del sitio, para que `empresas.json` no se
   pida dos veces— y qué hacer con lo elegido. */
if (window.montarBuscador) {
  window.montarBuscador({
    cargar: cargar,
    irA: function (destino) {
      if (destino.indexOf("/mapa") === 0) window.location.href = destino;
      else location.hash = destino;
    }
  });
}

/* ------------------------------------------------------- filtros en URL -- */
/* Una pantalla filtrada tiene que poder mandarse por correo. Hasta ahora la
   dirección solo decía la vista: quien filtraba el directorio por Ica y
   territorio 9 y pasaba el enlace, mandaba el directorio entero.

   Los filtros viajan después de «?» dentro del propio hash —
   «#empresas?reg=Ica&ter=9»— y no en la query de la página, que se la lleva el
   servidor y obligaría a recargar.

   Esta capa no toca las vistas. Cada filtro se describe una vez con su control
   y su forma de accionarse; leer y escribir la URL es todo lo que hace. Si
   mañana una vista cambia por dentro, mientras el control siga ahí esto sigue
   funcionando. */
var FILTROS = {
  empresas: [
    { id: "q", p: "q", tipo: "campo" },
    { id: "fReg", p: "reg", tipo: "select" },
    { id: "fTer", p: "ter", tipo: "select" },
    { id: "fClase", p: "clase", tipo: "chips", attr: "c" }
  ],
  canasta: [{ id: "fCanDep", p: "dep", tipo: "select" }],
  precios: [{ id: "fPreProd", p: "producto", tipo: "select" }],
  productos: [{ id: "fProDep", p: "dep", tipo: "select" }],
  expansion: [{ id: "fUmbral", p: "h", tipo: "chips", attr: "u" }],
  exportacion: [{ id: "expAnio", p: "anio", tipo: "select" }],
  departamentos: [{ id: "fDeptoOrden", p: "orden", tipo: "chips", attr: "o" }],
  registro: [
    { id: "regQ", p: "q", tipo: "campo" },
    { id: "regEsQ", p: "es", tipo: "campo" }
  ]
};

/* El periodo vale para todo el sitio, no para una vista: un enlace que muestre
   cifras anualizadas tiene que abrirse anualizado, se mande la vista que se
   mande. */
var FILTRO_GLOBAL = { id: "fPeriodo", p: "cifras", tipo: "chips", attr: "p" };

function leerHash(hash) {
  var h = (hash || "").replace(/^#/, "");
  var i = h.indexOf("?");
  var params = {};
  if (i >= 0) {
    h.slice(i + 1).split("&").forEach(function (par) {
      if (!par) return;
      var t = par.split("=");
      params[decodeURIComponent(t[0])] = decodeURIComponent((t[1] || "").replace(/\+/g, " "));
    });
    h = h.slice(0, i);
  }
  return { ruta: h, tramos: h.split("/"), params: params };
}

/* Espera a que exista lo que se va a accionar. Los desplegables y los chips se
   llenan cuando llegan sus datos, así que aplicar un filtro al abrir la vista
   es pedirle algo a un control todavía vacío. Se observa en vez de sondear, y
   se abandona a los ocho segundos para no dejar un observador vivo si el dato
   nunca llega. */
function cuandoExista(cont, selector, fn) {
  if (!cont) return;
  if (cont.querySelector(selector)) { fn(); return; }
  if (!window.MutationObserver) return;
  var obs = new MutationObserver(function () {
    if (!cont.querySelector(selector)) return;
    obs.disconnect();
    fn();
  });
  obs.observe(cont, { childList: true, subtree: true });
  setTimeout(function () { obs.disconnect(); }, 8000);
}

function aplicarFiltro(f, valor) {
  var el = document.getElementById(f.id);
  if (!el) return;
  if (f.tipo === "campo") {
    if (el.value === valor) return;
    el.value = valor;
    el.dispatchEvent(new Event("input"));
    return;
  }
  if (f.tipo === "select") {
    cuandoExista(el, 'option[value="' + valor.replace(/"/g, '\\"') + '"]', function () {
      if (el.value === valor) return;
      el.value = valor;
      el.dispatchEvent(new Event("change"));
    });
    return;
  }
  var sel = "[data-" + f.attr + '="' + valor.replace(/"/g, '\\"') + '"]';
  cuandoExista(el, sel, function () {
    var b = el.querySelector(sel);
    if (b && b.getAttribute("aria-pressed") !== "true") b.click();
  });
}

function leerFiltro(f) {
  var el = document.getElementById(f.id);
  if (!el) return "";
  if (f.tipo === "campo" || f.tipo === "select") return el.value || "";
  var b = el.querySelector('[aria-pressed="true"]');
  return b ? b.dataset[f.attr] || "" : "";
}

/* Los valores que el sitio muestra por defecto no se escriben en la dirección:
   «#empresas» y «#empresas?clase=-1» son la misma pantalla, y cargar la barra
   de direcciones con lo que ya se ve solo hace el enlace más difícil de leer. */
var POR_DEFECTO = { clase: "-1", orden: "rank", cifras: "anual", h: "2" };

function escribirURL() {
  var act = leerHash(location.hash);
  var lista = (FILTROS[act.tramos[0]] || []).concat([FILTRO_GLOBAL]);
  var partes = [];
  lista.forEach(function (f) {
    var v = leerFiltro(f);
    if (!v || v === POR_DEFECTO[f.p]) return;
    /* Un desplegable en la opción que el sitio eligió al llenarlo —la marcada
       con `selected`— está en su valor por defecto y tampoco se escribe: el
       año de Exportación cambia cada temporada y no hay que fijarlo aquí. */
    var el = document.getElementById(f.id);
    if (f.tipo === "select" && el && el.selectedOptions && el.selectedOptions[0] &&
        el.selectedOptions[0].defaultSelected) return;
    partes.push(encodeURIComponent(f.p) + "=" + encodeURIComponent(v));
  });
  var nuevo = "#" + act.ruta + (partes.length ? "?" + partes.join("&") : "");
  if (nuevo === location.hash) return;
  /* `replaceState` y no asignar el hash: asignarlo dispararía `hashchange`,
     que repintaría la vista entera cada vez que se teclea una letra en el
     buscador del directorio. Y `replace` y no `push` para que el botón
     «atrás» no tenga que deshacer letra por letra. */
  history.replaceState(history.state, "", nuevo);
  HASH_ACTUAL = nuevo;
}

/* Cuándo una vista está lista para que le pongan un filtro.

   No basta con que el control exista. Los campos de texto están en el HTML
   desde el principio, pero su manejador se engancha cuando llegan los datos:
   escribir en el campo antes de eso deja el texto puesto y la tabla sin
   enterarse, que fue exactamente lo que pasó la primera vez. El selector
   apunta a algo que solo existe cuando la vista ya pintó de verdad —una celda
   con nombre, no una fila de esqueleto—. */
var LISTA_LA_VISTA = {
  empresas: "#tEmpresas tbody td.name",
  registro: "#tReg tbody td",
  productos: "#tProductos tbody tr td",
  expansion: "#fUmbral .chip",
  departamentos: "#fDeptoOrden .chip",
  canasta: "#fCanDep option",
  precios: "#fPreProd option",
  exportacion: "#expAnio option"
};

function aplicarDesdeURL(vista, params) {
  var lista = (FILTROS[vista] || []).concat([FILTRO_GLOBAL]);
  var hay = lista.some(function (f) { return params[f.p] !== undefined; });
  if (!hay) return;

  function poner() {
    lista.forEach(function (f) {
      if (params[f.p] === undefined) return;
      aplicarFiltro(f, params[f.p]);
    });
  }

  var señal = LISTA_LA_VISTA[vista];
  if (señal) cuandoExista(document.body, señal, poner);
  else poner();
}

/* Vuelve los filtros de una vista a su estado inicial, con la misma lista que
   usa la dirección: el campo vacío, el desplegable en su opción por defecto
   y las fichas en la de por defecto. Cada control avisa con su evento, de modo
   que la vista se repinta como si el lector lo hubiera hecho a mano. */
function limpiarFiltros(vista) {
  (FILTROS[vista] || []).forEach(function (f) {
    var el = document.getElementById(f.id);
    if (!el) return;
    if (f.tipo === "campo") {
      if (!el.value) return;
      el.value = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (f.tipo === "select") {
      var def = [].filter.call(el.options, function (o) { return o.defaultSelected; })[0] ||
                el.options[0];
      if (!def || el.value === def.value) return;
      el.value = def.value;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      var valor = POR_DEFECTO[f.p];
      var b = valor !== undefined
        ? el.querySelector("[data-" + f.attr + '="' + valor + '"]')
        : el.querySelector("button");
      if (b && b.getAttribute("aria-pressed") !== "true") b.click();
    }
  });
  setTimeout(escribirURL, 0);
}
document.addEventListener("click", function (e) {
  var b = e.target && e.target.closest && e.target.closest("[data-limpiar]");
  if (b) limpiarFiltros(b.dataset.limpiar);
});

/* Un solo oyente en la raíz en vez de uno por control: los chips y las opciones
   de los desplegables se crean después, y un oyente puesto al arrancar no los
   habría visto nacer. */
(function escucharFiltros() {
  var t = null;
  function pronto() { clearTimeout(t); t = setTimeout(escribirURL, 60); }
  document.addEventListener("input", pronto, true);
  document.addEventListener("change", pronto, true);
  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest(".chip, .periodo button")) {
      setTimeout(escribirURL, 0);
    }
  }, true);
})();

/* Cada vista se encabeza con su nombre.

   La página iba de H1 —el nombre del sitio— a los H3 de cada tarjeta, sin
   escalón intermedio. Quien recorre una página por sus encabezados, que es
   como se navega con lector de pantalla, no tenía forma de saber dónde empieza
   una vista y dónde termina. El nombre sale del propio menú, para que no haya
   dos sitios donde mantenerlo. */
(function titularVistas() {
  document.querySelectorAll("#nav a[href^='#']").forEach(function (a) {
    var id = a.getAttribute("href").slice(1);
    var sec = document.getElementById("v-" + id);
    if (!sec || sec.querySelector("h2")) return;
    var h = document.createElement("h2");
    h.className = "vh";
    h.textContent = a.textContent.trim();
    sec.insertBefore(h, sec.firstChild);
  });
})();

/* ------------------------------------------------------------ grupos -- */
/* La barra de grupos de pantalla angosta se construye leyendo el menú, no
   repitiéndolo: si mañana se mueve un módulo de grupo en el HTML, la barra se
   entera sola. Duplicar la lista aquí sería garantizar que un día discrepen. */
var GRUPO_DE = {};
(function armarGrupos() {
  var nav = document.getElementById("nav");
  if (!nav) return;
  var grupos = [].slice.call(nav.querySelectorAll(".grupo"));
  if (!grupos.length) return;

  var barra = document.createElement("div");
  barra.className = "gbar";
  barra.setAttribute("role", "tablist");
  barra.setAttribute("aria-label", "Grupos de módulos");

  grupos.forEach(function (g) {
    var clave = g.dataset.g;
    g.querySelectorAll("a").forEach(function (a) {
      var href = a.getAttribute("href");
      GRUPO_DE[href.indexOf("#") === 0 ? href.slice(1) : href] = clave;
    });
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = g.querySelector(".gt").textContent;
    b.dataset.g = clave;
    b.setAttribute("role", "tab");
    b.onclick = function () { abrirGrupo(clave); };
    barra.appendChild(b);
  });

  /* Barra de grupos y submenú viajan juntos: en pantalla angosta se van los
     dos al pie, y para eso tienen que ser un solo bloque. En escritorio el
     contenedor es `display:contents`, de modo que la columna del menú sigue
     siendo un hijo directo de la grilla y el layout no se entera. */
  var envoltura = document.createElement("div");
  envoltura.className = "navmov";
  /* En el teléfono la barra de grupos queda fuera del <nav> de módulos: sin
     esto, para un lector de pantalla no pertenecía a ninguna región. */
  envoltura.setAttribute("role", "navigation");
  envoltura.setAttribute("aria-label", "Menú");
  nav.parentNode.insertBefore(envoltura, nav);
  envoltura.appendChild(barra);
  envoltura.appendChild(nav);

  /* Los desvanecidos de los bordes se encienden según lo que quede fuera, a un
     píxel de tolerancia porque el navegador redondea el desplazamiento. */
  function bordes() {
    var x = barra.scrollLeft;
    var resto = barra.scrollWidth - barra.clientWidth - x;
    barra.classList.toggle("masini", x > 1);
    barra.classList.toggle("masfin", resto > 1);
  }
  barra.addEventListener("scroll", bordes);
  window.addEventListener("resize", bordes);
  /* En el cuadro siguiente y solo donde la barra existe (teléfono): leer el
     desplazamiento al cargar forzaba un layout completo de la página en
     medio de la carga, también en escritorio, donde la barra ni se muestra. */
  if (window.matchMedia("(max-width: 900px)").matches) requestAnimationFrame(bordes);
})();

function abrirGrupo(clave) {
  document.querySelectorAll("#nav .grupo").forEach(function (g) {
    g.classList.toggle("abierto", g.dataset.g === clave);
  });
  document.querySelectorAll(".gbar button").forEach(function (b) {
    b.setAttribute("aria-selected", String(b.dataset.g === clave));
  });
}

/* --------------------------------------------------------- esqueletos -- */
/* `esqueleto(el)` vive en index.html, en línea, para poder correr antes
   del primer pintado. Aquí se usa la misma. */

/* Cuántos KPI hay en cada parrilla, escrito donde el CSS pueda leerlo. Se
   observa en vez de llamarse desde cada vista: las parrillas las pinta cada
   módulo por su cuenta y con su propio ritmo, y un contador que dependa de que
   todos se acuerden de avisar es un contador que un día miente. */
(function contarKpis() {
  if (!window.MutationObserver) return;
  document.querySelectorAll(".kpis").forEach(function (el) {
    var poner = function () {
      /* El esqueleto también tiene hijos; se cuentan igual, que para repartir
         columnas es exactamente lo que hace falta. */
      el.dataset.n = el.children.length;
    };
    new MutationObserver(poner).observe(el, { childList: true });
    poner();
  });
})();

function esqueletosDe(vista) {
  var sec = document.getElementById("v-" + vista);
  if (!sec) return;
  sec.querySelectorAll("[data-sk]").forEach(esqueleto);
}

/* Lo que hay que volver a pintar cuando una vista se muestra.

   Se registra por vista y no se dispara a ciegas en cada cambio de hash: las
   vistas pesadas no tienen por qué repintarse porque el usuario pasó por otra.
   `ir` llama a `repintarVista` justo después de mostrar la sección, cuando el
   contenedor ya tiene ancho. */
var REPINTAR_VISTA = {};
function alMostrar(vista, fn) {
  (REPINTAR_VISTA[vista] = REPINTAR_VISTA[vista] || []).push(fn);
}
function repintarVista(id) {
  (REPINTAR_VISTA[id] || []).forEach(function (f) { f(); });
}

/* La curva del resumen: se repinta al mostrar la vista y cuando su contenedor
   cambia de ancho. El ResizeObserver cubre los dos casos que `resize` no ve
   —la vista que pasa de oculta a visible, y la barra lateral o el zoom que
   mueven el ancho sin mover la ventana—, y recuerda el último ancho pintado
   para no entrar en bucle consigo mismo. */
var ANCHO_CURVA = 0;
function repintarCurva(forzar) {
  var cv = document.getElementById("curva");
  if (!cv || !cache.resumen) return;
  /* Ancho y alto: la caja de la curva crece con su fila, y un cambio solo de
     alto también pide repintar. */
  var w = cv.parentNode.clientWidth, medida = w + "x" + cv.parentNode.clientHeight;
  if (!w) return;
  if (!forzar && medida === ANCHO_CURVA) return;
  ANCHO_CURVA = medida;
  cache.resumen.then(function (D) { dibujarCurva(D.curva); });
}
alMostrar("resumen", function () { repintarCurva(false); });

(function observarCurva() {
  var cv = document.getElementById("curva");
  if (!cv || !window.ResizeObserver) return;
  new ResizeObserver(function () { repintarCurva(false); }).observe(cv.parentNode);
})();

/* Cada unidad del mapa tiene su propia direccion: el mapa de un departamento,
   de un territorio o de una provincia se comparte como cualquier pagina. El
   slug se calcula igual que en el mapa, que es quien lo lee. */
function slugU(s) {
  return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "");
}
function enlaceMapa(txt, hash) {
  return '<a class="vermapa" href="/mapa#' + hash + '">' + txt + "</a>";
}

/* --------------------------------------------------------------- periodo -- */
/* Los manifiestos de aduanas son una ventana móvil de diez semanas. Todo el
   comercio exterior del sitio viaja MEDIDO sobre esa ventana y aquí se lleva
   al periodo que el lector elija, en un solo lugar: si cada vista anualizara
   por su cuenta, la misma empresa mostraría dos cifras distintas según por
   dónde se llegara a ella.

   «Medido» es el único dato duro. Mensual y anual son extrapolaciones de diez
   semanas sin corregir estacionalidad, y por eso el rótulo lo dice en cada
   columna en vez de esconderlo en una nota al pie. */
var PERIODO = "anual";
try { PERIODO = localStorage.getItem("periodo") || "anual"; } catch (e) {}

function pFactor(sem) {
  sem = sem || 10;
  if (PERIODO === "medido") return 1;
  if (PERIODO === "mensual") return (52 / sem) / 12;
  return 52 / sem;
}
function pSuf(sem) {
  if (PERIODO === "medido") return (sem || 10) + " sem";
  return PERIODO === "mensual" ? "al mes" : "anual";
}
function pFob(v, sem) { return usd((v || 0) * pFactor(sem)); }
function pNum(v, sem, d) { return nf((v || 0) * pFactor(sem), d); }

/* Cambiar de periodo repinta la vista abierta. No se recargan los datos: son
   los mismos, medidos, y lo único que cambia es por cuánto se multiplican. */
var REPINTAR = {};
function aplicarPeriodo(p) {
  PERIODO = p;
  try { localStorage.setItem("periodo", p); } catch (e) {}
  document.querySelectorAll("#fPeriodo button").forEach(function (b) {
    b.setAttribute("aria-pressed", String(b.dataset.p === p)); });
  var id = leerHash(location.hash || "#resumen").ruta || "resumen";
  var mE = /^empresa=(\d+)$/.exec(id);
  if (mE) { vistaEmpresa(mE[1]); return; }
  if (REPINTAR[id]) REPINTAR[id]();
}

(function initPeriodo() {
  document.querySelectorAll("#fPeriodo button").forEach(function (b) {
    b.setAttribute("aria-pressed", String(b.dataset.p === PERIODO));
    b.onclick = function () { aplicarPeriodo(b.dataset.p); };
  });
})();

/* --------------------------------------------------------- mapa incrustado */
/* El atlas completo dentro de cada modulo. Es la misma pagina de /mapa en un
   iframe, no una version recortada: asi hay un solo motor de mapa y lo que se
   arregla ahi vale en los once lugares donde aparece.

   Se monta al pulsar y no al abrir la vista. Entre pagina, capas de sectores y
   relieve son unos 4 MB, y quien entra a leer una tabla no tiene por que
   pagarlos; despues quedan en cache y los demas modulos los reusan.

   Una vez montado se reenfoca cambiando su hash, que es una navegacion dentro
   del mismo documento: el mapa la atiende con su propio hashchange y no se
   recarga. Por eso «#peru» existe como enlace explicito — vaciar el hash no
   dispara el evento. */
var MAPAS = {};
function mapaEn(cid, hash) {
  var cont = document.getElementById(cid);
  if (!cont) return;
  hash = hash || "#peru";
  cont.dataset.hash = hash;
  var f = MAPAS[cid];
  if (!f) {
    var btn = cont.querySelector(".mapabtn");
    if (btn && !btn.dataset.listo) {
      btn.dataset.listo = "1";
      btn.onclick = function () { montarMapa(cid); };
    }
    /* Se redibuja cada vez que el hueco cambia de destino —la ficha de un
       departamento mueve el suyo al cambiar de región—, para que la vista
       previa no se quede mostrando el departamento anterior. */
    previaMapa(cont);
    return;
  }
  try {
    var w = f.contentWindow;
    if (w && w.location.hash !== hash) w.location.hash = hash;
  } catch (e) {
    f.src = "/mapa?e=1" + hash;
  }
}

/* La vista previa del mapa.

   El hueco donde vive el atlas medía 520px de alto y estaba vacío, con un
   botón en el medio. Quinientos veinte píxeles de nada es mucho pedirle al
   lector para que adivine qué va a salir si pulsa, y en once vistas.

   La vista previa no es una imagen nueva: se dibuja con `geo_min.json`, los
   contornos de los 25 departamentos que el proyecto ya usa para el localizador
   de las fichas de empresa. Treinta y cuatro kilobytes que además ya están en
   caché en varias vistas. Una captura por unidad habría sido otro build, otro
   formato y doce archivos que se desactualizan solos.

   Cuando el hueco apunta a un departamento, ese departamento va resaltado: la
   vista previa dice de qué mapa se trata y no solo que hay un mapa. Para un
   territorio o una provincia se dibuja el país, porque `geo_min` no tiene esas
   geometrías y dibujar una aproximación sería mentir sobre un mapa. */
function previaMapa(cont) {
  if (!cont || MAPAS[cont.id]) return;
  cargar("geo_min").then(function (GEO) {
    if (MAPAS[cont.id]) return;
    var cv = cont.querySelector("canvas.previa");
    if (!cv) {
      cv = document.createElement("canvas");
      cv.className = "previa";
      cv.setAttribute("aria-hidden", "true");
      cont.insertBefore(cv, cont.firstChild);
    }
    var W = cont.clientWidth, H = cont.clientHeight;
    if (!W || !H) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    var g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    var mDep = /#dep=([a-z0-9]+)/.exec(cont.dataset.hash || "");
    var destacado = mDep ? mDep[1] : null;

    var bb = [1e9, 1e9, -1e9, -1e9];
    GEO.forEach(function (d) {
      d.r.forEach(function (a) {
        a.forEach(function (q) {
          if (q[0] < bb[0]) bb[0] = q[0]; if (q[1] < bb[1]) bb[1] = q[1];
          if (q[0] > bb[2]) bb[2] = q[0]; if (q[1] > bb[3]) bb[3] = q[1];
        });
      });
    });
    var pad = 18;
    var k = Math.min((W - pad * 2) / (bb[2] - bb[0]), (H - pad * 2) / (bb[3] - bb[1]));
    var ox = (W - (bb[2] - bb[0]) * k) / 2, oy = (H - (bb[3] - bb[1]) * k) / 2;
    var px = function (x) { return ox + (x - bb[0]) * k; };
    var py = function (y) { return H - oy - (y - bb[1]) * k; };

    GEO.forEach(function (d) {
      var esto = destacado && slugU(d.k) === destacado;
      g.beginPath();
      d.r.forEach(function (a) {
        a.forEach(function (q, i) {
          if (i) g.lineTo(px(q[0]), py(q[1])); else g.moveTo(px(q[0]), py(q[1]));
        });
        g.closePath();
      });
      g.fillStyle = esto ? css("--forest") : css("--line2");
      g.globalAlpha = esto ? 0.55 : 1;
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = esto ? css("--forest") : css("--line");
      g.lineWidth = esto ? 1.4 : 0.7;
      g.stroke();
    });
  }).catch(function () { /* sin contornos no hay previa; el botón sigue ahí */ });
}

function montarMapa(cid) {
  var cont = document.getElementById(cid);
  if (!cont || MAPAS[cid]) return;
  var f = document.createElement("iframe");
  f.title = "Atlas geoespacial";
  f.src = "/mapa?e=1" + (cont.dataset.hash || "#peru");
  cont.innerHTML = "";
  cont.appendChild(f);
  MAPAS[cid] = f;
}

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

/* ------------------------------------------------------------- empresas -- */
var EMP = null;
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

function pintarEmpresas() {
  var CL = ["P", "A", "C", "V", "O", "E", "I"];
  var f = EMP.filas.filter(function (r) {
    if (EMP.clase >= 0 && r.c !== EMP.clase) return false;
    if (EMP.reg && r.dep !== EMP.reg) return false;
    if (EMP.ter && r.z !== EMP.ter) return false;
    if (EMP.q && r.s.indexOf(EMP.q) < 0) return false;
    return true;
  });
  document.getElementById("cCount").textContent =
    nf(f.length) + " de " + nf(EMP.filas.length);

  tabla(document.getElementById("tEmpresas"), [
    { k: "n", t: "Razón social", l: true, cls: "name",
      f: function (r) {
        return '<a class="vermapa" href="#empresa=' + r.ruc + '">' +
               esc(r.n) + "</a>"; } },
    { k: "ruc", t: "RUC", l: true, f: function (r) {
        return '<span class="mono">' + r.ruc + "</span>"; } },
    { k: "c", t: "Clase", l: true, f: function (r) {
        return '<span class="tag ' + CL[r.c] + '">' +
               esc(EMP.d.clases[r.c]) + "</span>"; } },
    { k: "dep", t: "Región", l: true, f: function (r) { return esc(r.dep); } },
    { k: "prov", p: 3, t: "Provincia", l: true, f: function (r) { return esc(r.prov); } },
    { k: "z", p: 2, t: "Territorio de venta", l: true, f: function (r) {
        return r.z && r.z !== "Fuera de territorio" ? esc(r.z) : "—"; } },
    { k: "h", p: 3, t: "Centro", l: true, f: function (r) {
        return r.h ? esc(r.h) : "—"; } },
    { k: "x", t: "Exporta · " + pSuf(EMP.sem), f: function (r) {
        return r.x ? pFob(r.x, EMP.sem) : "—"; } },
    { k: "i", t: "Importa · " + pSuf(EMP.sem), f: function (r) {
        return r.i ? pFob(r.i, EMP.sem) : "—"; } }
  ], f, { sort: "x", pagina: 25 });
}
REPINTAR.empresas = function () { if (EMP) pintarEmpresas(); };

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

/* -------------------------------------------------------------- registro */
/* El padron tecnico y su respaldo documental. Es la vista que contesta «y esto
   como lo saben»: cada producto con lo que declara el registro, la
   concentracion leida de su etiqueta, y el recuento de como se leyo cada
   documento del corpus —incluido lo que no se pudo leer—. */
function vistaRegistro() {
  cargar("registro").then(function (D) {
    REPINTAR.registro = function () { pintarRegistro(D); };
    pintarRegistro(D);
  }).catch(fallo);
}

function regConc(p) {
  /* La molecula y, pegado, cuanto lleva. El padron manda sobre que lleva; la
     etiqueta, sobre cuanto. Cuando la etiqueta trajo un activo de los dos que
     el registro declara, se muestran los dos y el numero solo donde lo hay. */
  var conc = {};
  (p.k || []).forEach(function (c) {
    if (c[1] != null) {
      conc[c[0]] = (+c[1]).toLocaleString("es-PE", { maximumFractionDigits: 2 }) +
                   " " + (c[2] || "");
    }
  });
  var lista = (p.a || []).slice();
  (p.k || []).forEach(function (c) {
    if (lista.indexOf(c[0]) === -1) lista.push(c[0]);
  });
  if (!lista.length) return "<span class='sub'>sin dato</span>";
  return lista.map(function (a) {
    return esc(a) + (conc[a] ? ' <b class="conc">' + esc(conc[a]) + "</b>" : "");
  }).join(" · ");
}

function pintarRegistro(D) {
  var c = D.cuenta;

  document.getElementById("regKpis").innerHTML = [
    kpi(nf(c.registrados), "productos en el padrón de SENASA",
        nf(c.activos) + " ingredientes activos distintos"),
    kpi(nf(c.con_concentracion), "con la concentración leída de su etiqueta",
        pct(100 * c.con_concentracion / c.registrados, 0) + " del padrón"),
    kpi(nf(c.documentos), "documentos en el corpus",
        "cada uno con su SHA-256 y su fecha"),
    kpi(pct(100 * c.con_texto / c.documentos, 1), "del corpus está leído",
        nf(c.documentos - c.con_texto) + " sin texto, contados aparte"),
  ].join("");

  document.getElementById("regMeta").textContent =
    nf(c.registrados) + " productos";
  document.getElementById("regEsMeta").textContent =
    nf(c.espana) + " productos";

  /* ── padron peruano ── */
  var cols = [
    { k: "n", t: "Producto", l: 1, f: function (r) { return esc(r.n); } },
    { k: "a", t: "Ingrediente activo · concentración", l: 1,
      v: function (r) { return (r.a || [])[0] || "zzz"; }, f: regConc },
    { k: "c", t: "Clase", l: 1,
      f: function (r) { return esc(r.c || "—"); } },
    { k: "f", p: 2, t: "Formulación", l: 1,
      f: function (r) { return esc(r.f || "—"); } },
    { k: "x", p: 2, t: "Toxicidad", l: 1,
      f: function (r) { return esc(r.x || "—"); } },
    { k: "g", p: 3, t: "Registro", l: 1,
      f: function (r) { return "<code>" + esc(r.g || "—") + "</code>"; } },
    { k: "t", p: 3, t: "Titular", l: 1,
      f: function (r) { return esc(r.t || "—"); } },
  ];
  var TOPE = 150;

  function pintarPadron() {
    var q = (document.getElementById("regQ").value || "").trim().toLowerCase();
    var filas = !q ? D.productos : D.productos.filter(function (p) {
      return (p.n || "").toLowerCase().indexOf(q) >= 0 ||
             (p.t || "").toLowerCase().indexOf(q) >= 0 ||
             (p.a || []).join(" ").toLowerCase().indexOf(q) >= 0;
    });
    tabla(document.getElementById("tReg"), cols, filas,
          { sort: "n", asc: true, pagina: 25 });
    /* Ya no hace falta pedir que se acote la búsqueda: el paginador dice
       cuántos hay y deja llegar a todos. El pie se queda con el recuento, que
       sigue valiendo. */
    document.getElementById("regPie").textContent =
      nf(filas.length) + (filas.length === 1 ? " producto" : " productos") +
      (q ? " para «" + q + "»" : "");
  }
  document.getElementById("regQ").oninput = pintarPadron;
  pintarPadron();

  /* ── como se leyo el corpus ── */
  var ETIQUETA = {
    capa_fitz: "Capa de texto del PDF",
    ocr_windows: "OCR sobre el escaneo",
    ole2_ocr: "Word 97 con la etiqueta escaneada",
    ole2_word_texto: "Word 97 con el texto escrito",
    ole2_excel: "Planilla de Office 97",
    ooxml_ocr_pobre: "Word moderno, escaneo de baja resolución",
    ooxml_excel: "Planilla moderna",
    ooxml_texto: "Word moderno con texto",
    xlsx: "Planilla",
    docx: "Word moderno",
    dato_estructurado: "Respuesta de API, ya estructurada",
    ocr_sin_texto: "Imagen leída, sin letras adentro",
    formato_no_soportado: "Ilegible: roto, vacío o en otro formato",
    necesita_ocr: "Pendiente de OCR",
    sin_lector: "Sin lector para ese formato",
  };
  var lect = Object.keys(D.lectura).map(function (k) {
    return { k: k, n: ETIQUETA[k] || k, v: D.lectura[k] };
  });
  var totalLect = lect.reduce(function (a, b) { return a + b.v; }, 0);
  tabla(document.getElementById("tRegLectura"), [
    { k: "n", t: "Cómo se leyó", l: 1, f: function (r) { return esc(r.n); } },
    { k: "v", t: "Documentos", f: function (r) { return nf(r.v); } },
    { k: "p", t: "Parte del corpus", v: function (r) { return r.v; },
      f: function (r) { return pct(100 * r.v / totalLect, 1); } },
    { k: "k", t: "Método", l: 1,
      f: function (r) { return "<code>" + esc(r.k) + "</code>"; } },
  ], lect, { sort: "v" });

  /* ── veredictos de composicion ── */
  var VER = {
    coincide_producto: ["El padrón confirma ese activo para ese producto",
                        "es el respaldo más fuerte"],
    coincide_registro: ["Es un activo registrado, pero el padrón no lo ata a este producto",
                        "probable, no verificado"],
    sin_respaldo: ["Tiene forma de composición y no lo respalda nadie",
                   "se publica como tal y no se promueve"],
    aditivo: ["Relleno hasta completar el envase (c.s.p.)",
              "no es ingrediente activo"],
  };
  var ver = Object.keys(D.veredictos).map(function (k) {
    return { k: k, v: D.veredictos[k],
             d: (VER[k] || [k, ""])[0], s: (VER[k] || ["", ""])[1] };
  });
  var totalVer = ver.reduce(function (a, b) { return a + b.v; }, 0);
  document.getElementById("regVer").innerHTML =
    "Cada línea leída de una etiqueta se contrasta contra el vocabulario de " +
    "ingredientes activos registrados y sale con un veredicto. <b>" +
    nf(totalVer) + " filas</b> en total: publicar las que no tienen respaldo " +
    "es lo que hace que las otras signifiquen algo.";
  tabla(document.getElementById("tRegVer"), [
    { k: "k", t: "Veredicto", l: 1,
      f: function (r) { return "<code>" + esc(r.k) + "</code>"; } },
    { k: "d", t: "Qué significa", l: 1,
      f: function (r) {
        return esc(r.d) + (r.s ? " <span class='sub'>· " + esc(r.s) + "</span>" : "");
      } },
    { k: "v", t: "Filas", f: function (r) { return nf(r.v); } },
    { k: "p", t: "Parte", v: function (r) { return r.v; },
      f: function (r) { return pct(100 * r.v / totalVer, 1); } },
  ], ver, { sort: "v" });

  /* ── registro de Espana ── */
  var colsEs = [
    { k: "n", t: "Producto", l: 1, f: function (r) { return esc(r.n); } },
    { k: "F", p: 2, t: "Formulado", l: 1,
      f: function (r) { return esc(r.F || "—"); } },
    { k: "e", t: "Estado", l: 1,
      f: function (r) { return esc(r.e || "—"); } },
    { k: "g", p: 3, t: "Registro", l: 1,
      f: function (r) { return "<code>" + esc(r.g || "—") + "</code>"; } },
    { k: "t", p: 3, t: "Titular", l: 1, f: function (r) { return esc(r.t || "—"); } },
  ];
  function pintarEs() {
    var q = (document.getElementById("regEsQ").value || "").trim().toLowerCase();
    var filas = !q ? D.espana : D.espana.filter(function (p) {
      return (p.n + " " + p.t + " " + p.F).toLowerCase().indexOf(q) >= 0;
    });
    tabla(document.getElementById("tRegEs"), colsEs, filas,
          { sort: "n", asc: true, pagina: 25 });
  }
  document.getElementById("regEsQ").oninput = pintarEs;
  pintarEs();

  document.getElementById("regNota").textContent =
    D.motivo + ". Fuente: " + D.fuente + ". Generado el " +
    D.generado.slice(8, 10) + "/" + D.generado.slice(5, 7) + "/" +
    D.generado.slice(0, 4) + ".";
}

/* ------------------------------------------------------------ importacion */
function vistaImportacion() {
  cargar("importacion").then(function (D) {
    REPINTAR.importacion = function () { pintarImportacion(D); };
    pintarImportacion(D);
  }).catch(fallo);
}

function pintarImportacion(D) {
    var m = D.meta, SEM = m.semanas;
    var conM = D.cats.filter(function (c) { return c.lineas > 0; });
    var mayor = conM.slice().sort(function (a, b) { return b.fob - a.fob; })[0];

    document.getElementById("impKpis").innerHTML = [
      [pFob(m.fob, SEM), "importación agrícola " + pSuf(SEM),
       conM.length + " categorías con mercancía"],
      [nf(m.empresas), "empresas importadoras",
       "con RUC, en " + m.semanas + " semanas"],
      [mayor.n.split(" y ")[0], "la categoría mayor",
       pct(100 * mayor.fob / m.fob, 0) + " del total"],
      [pFob(m.fob_insumos, SEM), "fertilizante y fitosanitario",
       "lo que la plataforma ya medía"],
    ].map(function (k) {
      return "<div><span class='v'>" + esc(k[0]) + "</span><span class='l'>" +
        k[1] + "</span><span class='s'>" + esc(k[2]) + "</span></div>";
    }).join("");

    /* La fila en cero no se oculta: que servicios y tierra no aparezcan en un
       registro aduanero es parte de la respuesta, y borrarlas de la tabla
       dejaria al lector creyendo que nadie las miro. */
    tabla(document.getElementById("tImpCat"), [
      { k: "n", t: "Categoría", l: 1, f: function (r) {
          return r.lineas
            ? "<b>" + esc(r.n) + "</b><span class='sub2'>" + r.part +
              " partidas · pulsa para ver el detalle</span>"
            : "<b>" + esc(r.n) + "</b><span class='sub2'>no es mercancía: " +
              "no cruza una aduana</span>"; } },
      { k: "fob", t: "FOB " + pSuf(SEM), f: function (r) {
          return r.lineas ? pFob(r.fob, SEM) : "—"; } },
      { k: "fob10", t: "FOB medido · " + SEM + " sem", f: function (r) {
          return r.lineas ? usd(r.fob) : "—"; } },
      { k: "tn", t: "Toneladas " + pSuf(SEM), f: function (r) {
          return r.lineas ? pNum(r.tn, SEM) : "—"; } },
      { k: "emp", t: "Empresas", f: function (r) {
          return r.lineas ? nf(r.emp) : "—"; } },
      { k: "peso", t: "% del total", f: function (r) {
          return r.lineas ? pct(100 * r.fob / m.fob, 1) : "—"; } },
    ], D.cats, { sort: "fob" });

    function detalle(c) {
      if (!c || !c.lineas) {
        document.getElementById("impDet").innerHTML =
          "<p class='sub'>" + esc(c ? c.n : "") + " no deja rastro en aduanas: " +
          "para dimensionarla hay que ir al padrón de SUNAT por CIIU, en el " +
          "caso de los servicios, o a registros públicos en el de la tierra.</p>";
        return;
      }
      document.getElementById("impDet").innerHTML =
        "<div class='grid2'>" +
        "<div class='sub-card'><div class='eyebrow'>Composición · " +
          esc(c.n) + "</div><div class='barras compact' id='impGlosa'></div></div>" +
        "<div class='sub-card'><div class='eyebrow'>Mayores importadores</div>" +
          "<div class='barras compact' id='impTop'></div></div></div>";
      barras(document.getElementById("impGlosa"), c.glosas.map(function (g) {
        return { n: g.g, v: g.fob, t: pFob(g.fob, SEM) }; }));
      barras(document.getElementById("impTop"), c.top.map(function (t) {
        return { n: t.n, v: t.fob, t: pFob(t.fob, SEM) }; }));
    }

    var tC = document.getElementById("tImpCat");
    tC.onclick = function (ev) {
      var tr = ev.target.closest("tbody tr");
      if (!tr) return;
      var nombre = (tr.querySelector("td.l b") || {}).textContent;
      detalle(D.cats.filter(function (x) { return x.n === nombre; })[0]);
    };
    detalle(mayor);

    barras(document.getElementById("impRef"), D.ref.map(function (r) {
      return { n: r.g, v: r.fob, t: pFob(r.fob, SEM) }; }));

    tabla(document.getElementById("tImpFuera"), [
      { k: "p", t: "Partida", l: 1, f: function (r) {
          return "<span class='mono'>" + esc(r.p) + "</span>"; } },
      { k: "n", t: "Qué es", l: 1, f: function (r) { return esc(r.n); } },
      { k: "fob", t: "FOB " + pSuf(SEM), f: function (r) {
          return pFob(r.fob, SEM); } },
      { k: "m", t: "Por qué no entra", l: 1, f: function (r) {
          return "<span class='sub2'>" + esc(r.m) + "</span>"; } },
    ], D.fuera, { sort: "fob" });

    document.getElementById("impNota").innerHTML =
      "Microdatos de manifiestos de importación de SUNAT bajo la Ley 27806, " +
      m.semanas + " semanas" +
      (m.desde ? " entre " + m.desde + " y " + m.hasta : "") + ": " +
      nf(m.lineas_pais) +
      " líneas por " + usd(m.fob_pais) + ", que es toda la importación del " +
      "país en esas semanas. La clasificación se escribe a la longitud de " +
      "partida que cada " +
      "caso necesita, porque a cuatro dígitos varias mezclan usos " +
      "incompatibles: <span class='mono'>8701</span> junta el tractor agrícola " +
      "con el tractocamión de carretera, y <span class='mono'>3002</span> la " +
      "vacuna humana con la veterinaria. El anualizado extrapola las " +
      m.semanas + " semanas sin corregir estacionalidad. Las " + usd(m.fob_fuera) +
      " de la tabla de exclusiones no son gasto agrícola no contado: son el " +
      "tamaño de la zona ambigua, donde el arancel no permite saber si el uso " +
      "es agrícola o industrial.";
}

/* ------------------------------------------------ importadores de insumos --
   La capa histórica de la subcategoría. Se apoya en dos archivos que arma el
   pipeline desde los manifiestos de aduanas: `mercado` con los totales y
   `importadores` con una entrada por RUC.

   La regla que gobierna todo lo que sigue: **un mes sin operaciones no es un
   cero**. Puede ser que la empresa no importó o que esa semana todavía no se
   bajó, y son cosas opuestas. Por eso cada año trae las semanas de origen que
   lo respaldan y, sin semanas, la respuesta es «sin datos» y no US$ 0.

   Y lo que se muestra es valor importado, nunca facturación: el FOB de una
   importación no dice nada sobre las ventas de la empresa. */
var MESES_IMP = ["Ene", "Feb", "Mar", "Abr", "May", "Jun",
                 "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
/* Los importadores del directorio. El chip de clase muestra solo los que no
   estan en el padron agro; el universo real incluye a los que si estan y
   ademas importan, y ese es el numero que corresponde declarar. */
var EMP_IMPORTADORES = 0;

function impDatos() {
  return Promise.all([cargar("importaciones/mercado"),
                      cargar("importaciones/importadores")]);
}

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

function kpi(v, l, s, extra) {
  return "<div><span class='v'>" + v + "</span><span class='l'>" + l +
    "</span><span class='s'>" + esc(s || "") + "</span>" + (extra || "") +
    "</div>";
}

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

/* --------------------------------------------------------------- perfil -- */
/* Una empresa por página. El directorio dice quién existe; el perfil dice qué
   compra afuera, a quién, cuándo y desde dónde, que es lo que hace falta para
   preparar una visita. Los perfiles viajan en cien archivos partidos por los
   dos últimos dígitos del RUC: uno por empresa serían 23 mil archivos, y uno
   solo obligaría a bajar 9.8 MB para ver una. */
var PERFIL = null;

function dibujarLocalizador(cv, p, GEO) {
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  var g = cv.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  var css = getComputedStyle(document.documentElement);
  var tk = function (n) { return css.getPropertyValue(n).trim(); };

  /* El país entero de fondo y el departamento resaltado: sin el país, un
     contorno suelto no dice dónde queda; sin el departamento, el punto flota. */
  var bb = [1e9, 1e9, -1e9, -1e9];
  GEO.forEach(function (d) {
    d.r.forEach(function (a) {
      a.forEach(function (q) {
        if (q[0] < bb[0]) bb[0] = q[0]; if (q[1] < bb[1]) bb[1] = q[1];
        if (q[0] > bb[2]) bb[2] = q[0]; if (q[1] > bb[3]) bb[3] = q[1];
      });
    });
  });
  var pad = 8;
  var kx = Math.cos((bb[1] + bb[3]) / 2 * Math.PI / 180) || 1;
  var k = Math.min((W - 2 * pad) / ((bb[2] - bb[0]) * kx),
                   (H - 2 * pad) / (bb[3] - bb[1]));
  var ox = (W - (bb[2] - bb[0]) * kx * k) / 2;
  var oy = (H - (bb[3] - bb[1]) * k) / 2;
  var X = function (lo) { return ox + (lo - bb[0]) * kx * k; };
  var Y = function (la) { return H - oy - (la - bb[1]) * k; };

  var mio = (p.dep || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
              .toUpperCase();
  GEO.forEach(function (d) {
    var suyo = d.k === mio;
    g.beginPath();
    d.r.forEach(function (a) {
      a.forEach(function (q, i) {
        var x = X(q[0]), y = Y(q[1]);
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      });
      g.closePath();
    });
    g.fillStyle = suyo ? tk("--forest2") || "#2C6B54" : tk("--surf2") || "#EEF1EA";
    g.globalAlpha = suyo ? .30 : 1;
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = tk("--line") || "#D5DBD2";
    g.lineWidth = suyo ? 1.1 : .5;
    g.stroke();
  });

  if (p.lat === undefined) return;
  var x = X(p.lon), y = Y(p.lat);
  g.beginPath(); g.arc(x, y, 9, 0, 6.284);
  g.fillStyle = tk("--forest") || "#0F4C3F"; g.globalAlpha = .18; g.fill();
  g.globalAlpha = 1;
  g.beginPath(); g.arc(x, y, 3.4, 0, 6.284);
  g.fillStyle = tk("--forest") || "#0F4C3F"; g.fill();
  g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.stroke();
}

/* Un despacho de 263 kg no es «0 t». Por debajo de la tonelada la unidad
   sigue siendo el kilo, y redondear a cero borra el dato. */
function peso(kg) {
  if (kg >= 1e6) return nf(Math.round(kg / 1000)) + " t";
  if (kg >= 1000) return nf(kg / 1000, 1) + " t";
  return nf(Math.round(kg)) + " kg";
}

/* ------------------------------------------------------- eje temporal ----
   Una sola función decide cómo se reparte el tiempo en TODOS los gráficos de
   serie del sitio, para que el eje no pueda contradecir al filtro de periodo.
   Antes cada gráfico reusaba el mismo arreglo de semanas, de modo que elegir
   «Mensual» cambiaba los montos pero seguía rotulando 15/06, 22/06, 06/07: el
   eje decía una granularidad y el número otra.

   La agregación es real —se suman los despachos de cada mes o de cada año— y
   no una extrapolación. El KPI de arriba sí extrapola, porque responde otra
   pregunta: «cuánto sería en un mes tipo». Aquí la barra de junio es lo que
   entró en junio.

   Lo que SUNAT publica es una ventana móvil de diez semanas; lo que aquí se
   dibuja es lo que `acumular_aduanas.py` alcanzó a guardar antes de que cada
   semana se retirara, y son varios años. Cuántas semanas y entre qué fechas
   lo declara el propio archivo —`meta.semanas`, `meta.desde`, `meta.hasta`—:
   ningún rótulo lo escribe a mano, porque la ventana crece cada semana y una
   fecha fija envejece sola. Los meses y los años sin semanas archivadas
   existen en el eje pero se dibujan como hueco declarado, nunca como cero. Un
   cero diría que no hubo importación; el hueco dice que no hay registro, que
   es lo cierto. */
var MES_COR = ["Ene", "Feb", "Mar", "Abr", "May", "Jun",
               "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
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

/* El localizador de la ficha, repintado.

   Es un canvas y lee sus colores del CSS, así que un cambio de tema lo deja
   con la paleta anterior hasta que algo más lo obligue a redibujarse. Tenía
   ya el caso del redimensionado cubierto, y por eso pasó desapercibido: la
   ventana se mueve y parece que funciona. El tema no mueve nada.

   Es el mismo defecto que la curva del resumen y las vistas previas del mapa
   —píxeles que no se enteran de que cambió el entorno—, y se arregla igual:
   avisándole. */
function repintarLocalizador() {
  var c = document.getElementById("empMapa");
  if (!c || !PERFIL) return;
  cargar("geo_min").then(function (G) { dibujarLocalizador(c, PERFIL, G); });
}

/* -------------------------------------------------------- estacionalidad -*/
/* El calendario de todas las regiones a la vez, que era su propia vista.
   Canasta lo contenía entero y con dos dimensiones más —el insumo y el
   cultivo—, así que tener las dos era pedirle al usuario que eligiera entre
   dos respuestas a la misma pregunta, y la peor de las dos. Vive aquí como un
   bloque: lo que aporta es ver las veinticinco regiones juntas, que el
   selector de una en una no da. */
function pintarCalendario() {
  cargar("estacionalidad").then(function (D) {
    var mx = 0;
    D.regiones.forEach(function (r) {
      r.m.forEach(function (v) { if (v > mx) mx = v; }); });
    var RAMPA = ["#F1F4EE", "#CBD9C4", "#8FB585", "#4C8A6B", "#125A57", "#0B3B4A"];
    function col(v) {
      var t = Math.min(v / mx, 1);
      return RAMPA[Math.min(RAMPA.length - 1, Math.floor(t * RAMPA.length))];
    }
    var html = '<table class="cal"><thead><tr><th class="reg">Región</th>' +
      D.meses.map(function (m) { return "<th>" + m + "</th>"; }).join("") +
      '<th>Pico</th><th>4 meses</th></tr></thead><tbody>' +
      D.regiones.map(function (r) {
        return '<tr><td class="reg">' + esc(r.n) + "</td>" +
          r.m.map(function (v, i) {
            var p = D.meses[i] === r.pico;
            return '<td><span class="cel' + (p ? " pico" : "") +
              '" style="background:' + col(v) + '" title="' +
              D.meses[i] + ": " + v.toFixed(1) + '%"></span></td>';
          }).join("") +
          '<td class="mono">' + r.pico + "</td>" +
          '<td class="mono">' + nf(r.top4, 0) + "%</td></tr>";
      }).join("") + "</tbody></table>";

    document.getElementById("calWrap").innerHTML = html +
      '<p class="sub">Cada fila suma 100%: el color indica qué porción del año ' +
      'de esa región cae en cada mes, y el recuadro marca su pico. La última ' +
      'columna mide concentración —33% sería un año perfectamente parejo—.</p>' +
      '<div class="note"><span class="h">Cómo se usa</span>Una región por ' +
      'encima del 65% en cuatro meses no sostiene una oficina permanente: se ' +
      'atiende con brigada de campaña. Por debajo del 45%, la demanda alcanza ' +
      'para operar todo el año.</div>';
  }).catch(fallo);
}


/* --------------------------------------------------------- la red elegida -- */
/* Los seis que elige el algoritmo con vara de dos horas, más Huamachuco, con
   promesa de cuatro. El séptimo no salió de la optimización sino de mirar el
   caso de Sánchez Carrión y Pataz: el mayor territorio del país no lo sirve
   nadie a dos horas —el mejor centro posible alcanza el 22% de su mercado—,
   y con vara de cuatro Huamachuco pasa de ser el candidato catorce a ser el
   primero del país. */
function pintarRed() {
  var caja = document.getElementById("redElegida");
  if (!caja) return;
  cargar("red").then(function (R) {
    var dec = R.centros.filter(function (c) { return c.por === "decision"; });
    /* La promesa dejó de ser un número: son cuatro horas en costa y seis en
       sierra y selva. Mostrar solo una haría que media red pareciera
       incumplir, que es justamente lo que la diferenciación evita. */
    var pr = R.promesa_h;
    var horas = Object.keys(pr).map(function (k) { return pr[k]; })
      .filter(function (v, i, a) { return a.indexOf(v) === i; })
      .sort(function (a, b) { return a - b; });
    var etiqueta = horas.map(function (h) {
      var reg = Object.keys(pr).filter(function (k) { return pr[k] === h; })
        .map(function (k) { return k.toLowerCase(); });
      /* «sierra y selva alta y selva baja» se lee mal; la coma hasta el
         penúltimo es lo que hace legible una enumeración de tres. */
      var lista = reg.length < 2 ? reg[0]
        : reg.slice(0, -1).join(", ") + " y " + reg[reg.length - 1];
      return nf(h) + " h en " + lista;
    }).join(" · ");

    caja.innerHTML =
      '<div class="h"><h3>La red elegida</h3><span class="eyebrow">' +
      R.centros.length + " centros · promesa de " + esc(etiqueta) +
      "</span></div><div class='b'>" +
      '<div class="kpis">' +
      kpi(nf(R.centros.length), "centros", dec.length +
          (dec.length === 1 ? " por decisión" : " por decisión")) +
      kpi(pct(R.sam_cubierto_promesa_pct, 1), "del mercado en promesa",
          esc(etiqueta)) +
      kpi(pct(R.sam_cubierto_2h_pct, 1), "a menos de dos horas",
          "la vara anterior") +
      "</div>" +
      '<div class="tw" style="margin-top:14px"><table id="tRed"></table></div>' +
      '<p class="sub">' + esc(R.motivo) + " La cobertura no la decide el " +
      "número de centros sino la vara: los mismos " + R.centros.length +
      " cubren " + pct(R.sam_cubierto_promesa_pct, 1) +
      " con la promesa vigente y " + pct(R.sam_cubierto_2h_pct, 1) +
      " si se exigieran dos horas en todas partes." +
      (R.por_region || []).map(function (x) {
        return " " + esc(x.region.toLowerCase()) + ": " + pct(x.pct, 0) +
          " de sus " + usd(x.sam_mm * 1e6) + " dentro de " + nf(x.promesa_h) +
          " h.";
      }).join("") + "</p></div>";

    tabla(document.getElementById("tRed"), [
      { k: "hub", t: "Centro", l: 1, f: function (r) {
          return "<b>" + esc(r.hub) + "</b><span class='sub2'>" +
            esc(r.provincia) + " · " + esc(r.region) + "</span>"; } },
      { k: "por", t: "Cómo entró", l: 1, f: function (r) {
          return "<span class='tag'>" + (r.por === "decision"
            ? "por decisión" : "por cobertura") + "</span>"; } },
    ], R.centros, { sort: "hub", asc: true });
  }).catch(function () { caja.innerHTML = ""; });
}


/* ------------------------------------------------------------- el canal -- */
/* La red de centros dice dónde poner inventario. No dice quién le vende al
   agricultor: en el mayor territorio del país hay 9,114 clientes y 133
   empresas formales, así que el almacén —aunque esté en Huamachuco— atiende
   al 1.5% de ese mercado.

   Esta capa no inventa la red: el canal ya existe. Lo que hace falta es saber
   a cuántos alcanza, cuáles quedan fuera y dónde no hay a quién captar. Las
   tres cifras son distintas y confundirlas cambia la conclusión, así que se
   muestran las tres. */
function pintarCanal() {
  var caja = document.getElementById("redCanal");
  if (!caja) return;
  cargar("canal").then(function (C) {
    var cand = C.candidatos;
    var V = C.viabilidad;
    var mal = C.territorios.slice().sort(function (a, b) {
      return a.pct - b.pct; }).filter(function (t) { return t.clientes > 500; });

    caja.innerHTML =
      '<div class="h"><h3>La red de canal</h3><span class="eyebrow">' +
      "quién le vende al que no es empresa · radio de " + C.radio_base_min +
      " minutos</span></div><div class='b'>" +
      '<div class="kpis">' +
      /* Tener tienda cerca y tener dónde ponerla no son lo mismo, y hasta
         que el padrón del INEI entró como candidato no se podían separar:
         con solo los comercios de OSM, «sin punto cerca» era el 54.8% y eso
         medía lo que OSM no mapea, no lo que falta. */
      kpi(pct(C.con_canal.pct, 1), "clientes con un comercio cerca",
          nf(C.con_canal.clientes) + " de " + nf(C.clientes)) +
      kpi(pct(C.con_sitio.pct, 1), "con algún sitio donde abrir",
          "sumando los pueblos del padrón sin comercio") +
      kpi(pct(C.sin_candidato.pct, 1), "sin nada a " + C.radio_base_min +
          " min", nf(C.sin_candidato.clientes) + " clientes: ni tienda ni " +
          "pueblo, ahí no hay qué abrir") +
      kpi(nf(cand.canal + cand.comercio), "puntos que ya existen",
          nf(cand.canal) + " del padrón · " + nf(cand.comercio) + " de OSM") +
      /* La cadena vale lo que valga su tramo más débil. Una tienda con
         clientes al lado pero a nueve horas de su almacén no está servida, y
         contarla entera es el error que este número evita. */
      kpi(pct(C.cadena_completa.pct, 1), "con la cadena completa",
          "tienda cerca Y su centro dentro de la promesa") +
      "</div>" +
      '<div class="grid2" style="margin-top:16px">' +
      '<div class="sub-card"><div class="eyebrow">Orden de captación: los ' +
      'doce que más clientes suman</div>' +
      '<div class="tw"><table id="tCanal"></table></div></div>' +
      '<div class="sub-card"><div class="eyebrow">Territorios sin canal</div>' +
      '<div class="tw"><table id="tCanalTer"></table></div></div></div>' +
      '<div class="sub-card" style="margin-top:16px">' +
      '<div class="eyebrow">Quién resurte a quién · del centro a la tienda' +
      "</div><div class='tw'><table id='tCanalHub'></table></div></div>" +
      /* El canal medido en clientes no alcanza para proponer nada: nadie toma
         una línea porque tenga gente cerca. Esto lo pone en plata, con la
         economía unitaria que la propia empresa midió sobre su libro de
         ventas, y con el reparto hecho —el mercado de cada punto es el que
         nadie más tiene más cerca, o se contaría a la misma gente dos veces—. */
      '<div class="sub-card" style="margin-top:16px">' +
      '<div class="eyebrow">Si el punto es negocio · mercado exclusivo y ' +
      "margen en el escenario base</div>" +
      '<div class="kpis" style="margin-top:10px">' +
      kpi(nf(V.puntos_con_mercado), "puntos con mercado propio",
          "de " + nf(V.puntos_que_venden) + "; el resto cae dentro del radio " +
          "de otro más cercano") +
      kpi(usd(V.sam_exclusivo_mm * 1e6), "mercado repartido entre ellos",
          "sin contar a nadie dos veces") +
      kpi(usd(V.escenarios[1].margen_mayor), "margen del mayor punto",
          "al año, escenario base") +
      "</div>" +
      '<div class="tw" style="margin-top:12px"><table id="tCanalViab"></table>' +
      "</div>" +
      '<p class="sub">' + esc(V.salvedad) + ". Por eso el piso de viabilidad " +
      "no lo fija esta pantalla: la tabla muestra cuántos puntos quedan sobre " +
      "cada vara para que la elija quien decide. Con la penetración base, " +
      "ningún punto del país pasa de " +
      usd(V.escenarios[1].margen_mayor) + " al año.</p></div>" +
      '<p class="sub">' +
      "Dos límites del dato, antes de leer ninguna cifra. <b>La ubicación del " +
      "padrón es el distrito, no la esquina</b>: SUNAT publica el domicilio " +
      "fiscal y aquí se lleva al centroide agrícola del distrito, lo que " +
      "alcanza para un radio de 45 minutos y no para decidir un local. Y " +
      "<b>que OpenStreetMap no mapee una tienda no significa que no exista</b>: " +
      "su cobertura en la sierra rural es pobre, así que el " +
      pct(100 - C.con_canal.pct, 1) + " sin comercio conocido es un techo " +
      "—cuánto no se puede demostrar que esté cubierto— y no una medición de " +
      "abandono. Los pueblos, en cambio, salen del padrón del INEI: " +
      nf(C.candidatos.pueblo) + " centros poblados censados con más de 200 " +
      "habitantes y con coordenada, de los 94,922 que el censo lista. Los " +
      "que el padrón tiene y nadie mapeó no se inventan: quedan contados " +
      "aparte, sin coordenada.</p></div>";

    tabla(document.getElementById("tCanal"), [
      { k: "k", t: "#", f: function (r) { return r.k; } },
      { k: "nombre", t: "Punto", l: 1, f: function (r) {
          return "<b>" + esc(r.nombre) + "</b><span class='sub2'>" +
            esc(r.dep) + "</span>"; } },
      { k: "clase", t: "Qué es", l: 1, f: function (r) {
          return "<span class='tag'>" +
            (r.clase === "canal" ? "padrón" :
             r.clase === "comercio" ? "comercio" : "poblado") + "</span>"; } },
      { k: "clientes_nuevos", t: "Clientes nuevos", f: function (r) {
          return nf(r.clientes_nuevos); } },
    ], C.apertura.slice(0, 12), { sort: "k", asc: true });

    tabla(document.getElementById("tCanalTer"), [
      { k: "provincias", t: "Territorio", l: 1, f: function (r) {
          return "<b>" + esc(r.provincias) + "</b><span class='sub2'>" +
            esc(r.dep) + "</span>"; } },
      { k: "clientes", t: "Clientes", f: function (r) {
          return nf(r.clientes); } },
      { k: "pct", t: "Con canal", f: function (r) {
          return "<span class='delta " + (r.pct < 25 ? "peor" : "") + "'>" +
            pct(r.pct, 0) + "</span>"; } },
    ], mal.slice(0, 8), { sort: "pct", asc: true });

    tabla(document.getElementById("tCanalHub"), [
      { k: "hub", t: "Centro", l: 1, f: function (r) {
          return "<b>" + esc(r.hub) + "</b>"; } },
      { k: "puntos", t: "Puntos que resurte", f: function (r) {
          return nf(r.puntos) + "<span class='sub2'>" + nf(r.del_padron) +
            " del padrón</span>"; } },
      { k: "pct_en_promesa", t: "Dentro de la promesa", f: function (r) {
          return "<span class='delta " + (r.pct_en_promesa < 50 ? "peor" : "") +
            "'>" + pct(r.pct_en_promesa, 0) + "</span>"; } },
      { k: "horas_mediana", t: "Horas, mediana", f: function (r) {
          return nf(r.horas_mediana, 1) + " h"; } },
      { k: "clientes", t: "Clientes detrás", f: function (r) {
          return nf(r.clientes); } },
    ], C.reparto, { sort: "puntos" });

    tabla(document.getElementById("tCanalViab"), [
      /* Sin abreviar: `usd` redondea y un umbral de 2,500 salía como «US$ 3
         mil», que en una tabla de varas es decir otra vara. */
      { k: "margen_min", t: "Margen al año, mínimo", l: 1, f: function (r) {
          return "<b>US$ " + nf(r.margen_min) + "</b>"; } },
      { k: "puntos", t: "Puntos que lo superan", f: function (r) {
          return nf(r.puntos); } },
      { k: "clientes", t: "Clientes detrás", f: function (r) {
          return nf(r.clientes); } },
    ], V.curva, { sort: "margen_min", asc: true });
  }).catch(function () { caja.innerHTML = ""; });
}

/* ------------------------------------------------------------ expansión -- */
function vistaExpansion(D) {
  var umbral = 2;
  var chips = document.getElementById("fUmbral");
  chips.innerHTML = [2, 4, 6].map(function (u) {
    return '<button class="chip" data-u="' + u + '" aria-pressed="' +
      (u === 2) + '">Radio de ' + u + " horas</button>";
  }).join("");

  function pintar() {
    var L = D.hubs.filter(function (h) { return h.u === umbral; });
    var seis = L.filter(function (h) { return h.k <= 6; });
    var p6 = seis.length ? seis[seis.length - 1].pct : 0;
    document.getElementById("hubMeta").textContent =
      "6 centros cubren " + pct(p6, 0) + " del mercado";

    tabla(document.getElementById("tHubs"), [
      { k: "k", t: "Orden", f: function (r) { return r.k; } },
      { k: "hub", t: "Ciudad", l: true, f: function (r) { return esc(r.hub); } },
      { k: "region", t: "Región", l: true, f: function (r) { return esc(r.region); } },
      { k: "pct", t: "% mercado cubierto", f: function (r) {
          return pct(r.pct) + '<span class="mini"><i style="width:' +
                 r.pct.toFixed(0) + '%"></i></span>'; } },
      { k: "marg", t: "Aporte marginal", f: function (r) {
          return "+" + pct(r.marg); } }
    ], L, { sort: "k", asc: true });

    var l2 = D.hubs.filter(function (h) { return h.u === 2 && h.k === 6; })[0];
    var l6 = D.hubs.filter(function (h) { return h.u === 6 && h.k === 6; })[0];
    document.getElementById("radioNota").innerHTML =
      "<p>Con <b>seis centros</b>, la cobertura del mercado cambia por completo " +
      "según el radio que se acepte:</p>" +
      '<div class="funnel">' + [[2, l2], [6, l6]].map(function (x) {
        return '<div class="fstep"><span class="n">Radio de ' + x[0] +
          ' horas</span><span class="v">' + pct(x[1].pct, 0) + "</span>" +
          '<span class="ftrack"><i style="width:' + x[1].pct.toFixed(0) +
          '%"></i></span></div>';
      }).join("") + "</div>" +
      '<div class="note brass"><span class="h">La conclusión</span>' +
      "Un radio de reparto de dos horas no es viable a escala nacional: la " +
      "agricultura peruana está demasiado dispersa y harían falta decenas de " +
      "almacenes para cubrir poco. Lo que decide la cobertura es el <b>radio de " +
      "operación</b>, no el número de centros. O red de canal con " +
      "distribuidores locales, o pocos centros con rutas largas y entrega " +
      "programada.</div>";

    /* La curva de arriba es lo que el algoritmo encuentra; esto es lo que se
       decidió. Separarlas importa: la promesa de servicio es una decisión
       comercial y con otra vara el ranking de ciudades cambia entero. */
    pintarRed();
    pintarCanal();

    tabla(document.getElementById("tSom"), [
      { k: "e", t: "Escenario", l: true, f: function (r) { return esc(r.e); } },
      { k: "pen", p: 3, t: "Penetración", f: function (r) {
          return pct(100 * r.pen); } },
      { k: "cli", t: "Clientes activos", f: function (r) { return nf(r.cli); } },
      { k: "ventas", t: "Ventas anuales", f: function (r) { return usd(r.ventas); } },
      { k: "margen", t: "Margen bruto", f: function (r) { return usd(r.margen); } }
    ], D.som, { sort: "pen", asc: true });
  }

  chips.querySelectorAll(".chip").forEach(function (b) {
    b.onclick = function () {
      umbral = +b.dataset.u;
      chips.querySelectorAll(".chip").forEach(function (o) {
        o.setAttribute("aria-pressed", String(o === b)); });
      pintar();
    };
  });
  pintar();
}

/* ----------------------------------------------------------------- tema -- */
/* Tres estados. "auto" borra el atributo y deja que mande el sistema; los
   otros dos lo fijan. El gráfico de la curva se dibuja en canvas leyendo
   variables CSS, así que hay que repintarlo cuando el tema cambia: el CSS solo
   se ocupa del DOM. */
function aplicarTema(t) {
  if (t === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  try { localStorage.setItem("tema", t); } catch (e) {}
  document.querySelectorAll(".tema button").forEach(function (b) {
    b.setAttribute("aria-pressed", String(b.dataset.tema === t));
  });
  /* El tema cambia los colores pero no el ancho, así que aquí se fuerza: el
     repintado normal se salta los anchos repetidos. Lo mismo vale para las
     vistas previas del mapa, que también leen los colores del CSS. */
  repintarCurva(true);
  repintarPrevias();
  repintarLocalizador();
}

/* Las vistas previas son píxeles: no se enteran de un cambio de tema ni de un
   cambio de ancho. Se vuelven a dibujar las que están montadas y visibles; las
   que ya tienen el atlas dentro se saltan solas. */
function repintarPrevias() {
  document.querySelectorAll(".mapaslot").forEach(function (c) {
    if (c.clientWidth) previaMapa(c);
  });
}

(function previasAlRedimensionar() {
  var t = null;
  window.addEventListener("resize", function () {
    clearTimeout(t);
    t = setTimeout(repintarPrevias, 160);
  });
})();

(function initTema() {
  var guardado = "auto";
  try { guardado = localStorage.getItem("tema") || "auto"; } catch (e) {}
  document.querySelectorAll(".tema button").forEach(function (b) {
    b.onclick = function () { aplicarTema(b.dataset.tema); };
    /* Al arrancar solo se marca el botón: el <head> ya aplicó el tema antes
       de pintar, y la curva y las vistas previas se dibujan con su vista.
       Llamar aquí a aplicarTema las repintaba en vano: 263 ms con CPU 4x al
       abrir cualquier vista con mapa. */
    b.setAttribute("aria-pressed", String(b.dataset.tema === guardado));
  });
  // Si el usuario dejó "auto", seguir los cambios del sistema en vivo.
  var mq = window.matchMedia("(prefers-color-scheme: dark)");
  var cb = function () {
    if (!document.documentElement.dataset.theme) repintarCurva(true);
  };
  if (mq.addEventListener) mq.addEventListener("change", cb);
  else if (mq.addListener) mq.addListener(cb);
})();


/* ------------------------------------------------------------- comunes -- */
/* Lista de barras horizontales. Se usa para composiciones —familias de
   insumo, países— donde lo que importa es la proporción entre filas y no el
   valor exacto, que igual va al lado. */
function barras(el, filas, opts) {
  opts = opts || {};
  var mx = Math.max.apply(null, filas.map(function (r) { return r.v; })) || 1;
  var tot = filas.reduce(function (a, r) { return a + r.v; }, 0) || 1;
  el.innerHTML = filas.map(function (r) {
    // Si la fila trae su propio porcentaje se respeta: cuando la lista es un
    // recorte —los 12 cultivos mayores de un departamento, por ejemplo—, el
    // reparto sobre lo mostrado no es el reparto real y contradice la tabla.
    var p = r.p === undefined ? 100 * r.v / tot : r.p;
    return '<div class="bar">' +
      '<span class="bn">' + esc(r.n) + "</span>" +
      '<span class="bv mono">' + r.t + "</span>" +
      '<span class="bt"><i style="width:' + (100 * r.v / mx).toFixed(1) +
      '%"></i></span>' +
      '<span class="bp mono">' + pct(p, 1) + "</span>" +
      "</div>";
  }).join("");
}

/* Códigos ISO del manifiesto de aduanas. Solo los que aparecen arriba: el
   resto se muestra con su código, que es preferible a inventar un nombre. */
var PAIS = {
  "AE": "Emiratos Árabes",
  "AG": "Antigua y Barbuda",
  "AO": "Angola",
  "AR": "Argentina",
  "AT": "Austria",
  "AU": "Australia",
  "AW": "Aruba",
  "BB": "Barbados",
  "BD": "Bangladés",
  "BE": "Bélgica",
  "BG": "Bulgaria",
  "BH": "Baréin",
  "BJ": "Benín",
  "BM": "Bermudas",
  "BO": "Bolivia",
  "BQ": "Caribe Neerlandés",
  "BR": "Brasil",
  "BS": "Bahamas",
  "BZ": "Belice",
  "CA": "Canadá",
  "CG": "Congo",
  "CH": "Suiza",
  "CI": "Costa de Marfil",
  "CL": "Chile",
  "CN": "China",
  "CO": "Colombia",
  "CR": "Costa Rica",
  "CU": "Cuba",
  "CV": "Cabo Verde",
  "CW": "Curazao",
  "CY": "Chipre",
  "CZ": "Chequia",
  "DE": "Alemania",
  "DK": "Dinamarca",
  "DM": "Dominica",
  "DO": "Rep. Dominicana",
  "DZ": "Argelia",
  "EC": "Ecuador",
  "EE": "Estonia",
  "EG": "Egipto",
  "ES": "España",
  "FI": "Finlandia",
  "FO": "Islas Feroe",
  "FR": "Francia",
  "GB": "Reino Unido",
  "GD": "Granada",
  "GE": "Georgia",
  "GF": "Guayana Francesa",
  "GH": "Ghana",
  "GM": "Gambia",
  "GN": "Guinea",
  "GP": "Guadalupe",
  "GR": "Grecia",
  "GT": "Guatemala",
  "GY": "Guyana",
  "HK": "Hong Kong",
  "HN": "Honduras",
  "HR": "Croacia",
  "HT": "Haití",
  "HU": "Hungría",
  "ID": "Indonesia",
  "IE": "Irlanda",
  "IL": "Israel",
  "IN": "India",
  "IR": "Irán",
  "IS": "Islandia",
  "IT": "Italia",
  "JM": "Jamaica",
  "JO": "Jordania",
  "JP": "Japón",
  "KE": "Kenia",
  "KG": "Kirguistán",
  "KH": "Camboya",
  "KN": "San Cristóbal y Nieves",
  "KP": "Corea del Norte",
  "KR": "Corea del Sur",
  "KW": "Kuwait",
  "KY": "Islas Caimán",
  "KZ": "Kazajistán",
  "LB": "Líbano",
  "LC": "Santa Lucía",
  "LK": "Sri Lanka",
  "LR": "Liberia",
  "LT": "Lituania",
  "LU": "Luxemburgo",
  "LV": "Letonia",
  "MA": "Marruecos",
  "MG": "Madagascar",
  "ML": "Malí",
  "MN": "Mongolia",
  "MQ": "Martinica",
  "MR": "Mauritania",
  "MU": "Mauricio",
  "MV": "Maldivas",
  "MX": "México",
  "MY": "Malasia",
  "MZ": "Mozambique",
  "NC": "Nueva Caledonia",
  "NG": "Nigeria",
  "NI": "Nicaragua",
  "NL": "Países Bajos",
  "NO": "Noruega",
  "NP": "Nepal",
  "NZ": "Nueva Zelanda",
  "OM": "Omán",
  "PA": "Panamá",
  "PE": "Perú",
  "PG": "Papúa Nueva Guinea",
  "PH": "Filipinas",
  "PK": "Pakistán",
  "PL": "Polonia",
  "PR": "Puerto Rico",
  "PT": "Portugal",
  "PY": "Paraguay",
  "QA": "Catar",
  "RO": "Rumanía",
  "RS": "Serbia",
  "RU": "Rusia",
  "SA": "Arabia Saudita",
  "SE": "Suecia",
  "SG": "Singapur",
  "SI": "Eslovenia",
  "SK": "Eslovaquia",
  "SL": "Sierra Leona",
  "SN": "Senegal",
  "SR": "Surinam",
  "SV": "El Salvador",
  "SX": "Sint Maarten",
  "SY": "Siria",
  "TG": "Togo",
  "TH": "Tailandia",
  "TN": "Túnez",
  "TR": "Turquía",
  "TT": "Trinidad y Tobago",
  "TW": "Taiwán",
  "TZ": "Tanzania",
  "UA": "Ucrania",
  "UG": "Uganda",
  "US": "Estados Unidos",
  "UY": "Uruguay",
  "UZ": "Uzbekistán",
  "VC": "San Vicente",
  "VE": "Venezuela",
  "VG": "Islas Vírgenes Br.",
  "VI": "Islas Vírgenes EE.UU.",
  "VN": "Vietnam",
  "ZA": "Sudáfrica",
  "ZM": "Zambia",
  "ZW": "Zimbabue"
};
function pais(c) { return PAIS[c] || c; }

/* -------------------------------------------------------- departamentos -- */
function vistaDepartamentos() {
  cargar("departamentos").then(function (D) {
    var SEM_DEP = D.semanas || 10;
    var sel = document.getElementById("fDepto");
    var orden = "rank";
    var actual = D.deps[0].k;

    document.getElementById("depMeta").textContent =
      D.deps.length + " departamentos";

    document.getElementById("fDeptoOrden").innerHTML =
      [["rank", "Por atractivo"], ["sam", "Por mercado"],
       ["n", "Alfabético"]].map(function (o) {
        return '<button class="chip" data-o="' + o[0] + '"' +
          (o[0] === orden ? ' aria-pressed="true"' : "") + ">" + o[1] +
          "</button>";
      }).join("");

    function llenar() {
      var d = D.deps.slice().sort(function (a, b) {
        if (orden === "n") return a.n.localeCompare(b.n, "es");
        if (orden === "sam") return b.sam - a.sam;
        return a.rank - b.rank;
      });
      sel.innerHTML = d.map(function (r) {
        return '<option value="' + r.k + '"' +
          (r.k === actual ? " selected" : "") + ">" +
          (orden === "rank" ? String(r.rank).padStart(2, "0") + " · " : "") +
          esc(r.n) + "</option>";
      }).join("");
    }

    function bloque(v, l, s) {
      return '<div><span class="v">' + v + '</span><span class="l">' + l +
        "</span>" + (s ? '<span class="s">' + s + "</span>" : "") + "</div>";
    }

    function pintar() {
      var r = D.deps.filter(function (x) { return x.k === actual; })[0];
      document.getElementById("depPos").innerHTML =
        "puesto " + r.rank + " de " + D.deps.length + " · " + esc(r.arq) +
        " · " + enlaceMapa("ver su mapa", "dep=" + (r.k || slugU(r.n)));

      var est = r.estratos || [0, 0, 0, 0];
      var estTot = est.reduce(function (a, b) { return a + b; }, 0) || 1;
      var ESTN = ["menos de 5 ha", "5 a 20 ha", "20 a 100 ha", "más de 100 ha"];

      var mx = 0;
      (r.meses || []).forEach(function (v) { if (v > mx) mx = v; });

      document.getElementById("depFicha").innerHTML =
        '<div class="kpis ficha">' +
          bloque(usd(r.sam), "mercado anual", "SAM · " + pct(r.pct_sam, 1) +
                 " del país") +
          bloque(nf(r.cli), "clientes", "de " + nf(r.prod) + " productores") +
          bloque("US$ " + nf(r.ticket), "ticket anual", "por cliente") +
          bloque(nf(r.ha), "hectáreas", "cosechadas en " + nf(r.cultivos) +
                 " cultivos") +
          bloque("US$ " + nf(r.gasto), "gasto por ha", "insumos comprados") +
          bloque(r.horas === null ? "—" : nf(r.horas, 1) + " h",
                 "al centro de provincia",
                 r.bajo2 === null ? "" : pct(r.bajo2, 0) + " bajo 2 h") +
        "</div>" +

        '<div class="grid2" style="margin-top:14px">' +

          '<div class="sub-card"><div class="eyebrow">Estructura de la tierra' +
          "</div>" +
          '<div class="barras compact">' + est.map(function (v, i) {
            return '<div class="bar"><span class="bn">' + ESTN[i] + "</span>" +
              '<span class="bv mono">' + nf(v) + "</span>" +
              '<span class="bt"><i style="width:' +
              (100 * v / estTot).toFixed(1) + '%"></i></span>' +
              '<span class="bp mono">' + pct(100 * v / estTot, 1) + "</span>" +
              "</div>";
          }).join("") + "</div>" +
          '<p class="sub">De ' + nf(r.prod) + " productores, " + nf(r.sobre5) +
          " superan las 5 ha. " + nf(r.compran) + " ya compran insumos y " +
          nf(r.credito) + " lo hacen a crédito (" + pct(r.t_cred, 1) +
          "). Aplican fertilizante " + pct(r.t_fert, 1) + ".</p></div>" +

          '<div class="sub-card"><div class="eyebrow">Cuándo compra</div>' +
          '<div class="minical">' + (r.meses || []).map(function (v, i) {
            var alto = D.meses[i] === r.mes;
            return '<span class="mc' + (alto ? " pico" : "") +
              '" title="' + D.meses[i] + ": " + nf(v, 1) + '%">' +
              '<i style="height:' + Math.max(4, 100 * v / (mx || 1)).toFixed(0) +
              '%"></i><b>' + D.meses[i].charAt(0) + "</b></span>";
          }).join("") + "</div>" +
          '<p class="sub">Pico en <b>' + esc(r.mes) + "</b>; cuatro meses " +
          "concentran " + pct(r.top4, 0) + " del año. " +
          (r.top4 >= 65
            ? "Por encima del 65% no sostiene oficina permanente: se atiende " +
              "con brigada de campaña."
            : r.top4 <= 45
              ? "Por debajo del 45%, la demanda alcanza para operar todo el año."
              : "Demanda de estacionalidad intermedia.") + "</p></div>" +

        "</div>" +

        '<div class="grid2" style="margin-top:14px">' +
          '<div class="sub-card"><div class="eyebrow">Llegar y sacar</div>' +
          '<dl class="pares">' +
            par("Al centro de provincia", r.horas === null ? "—" :
                nf(r.horas, 1) + " h") +
            par("Antes, en línea recta", r.horas_proxy === null ? "—" :
                nf(r.horas_proxy, 1) + " h") +
            par("Sectores bajo 2 h", r.bajo2 === null ? "—" : pct(r.bajo2, 1)) +
            par("Sectores sobre 4 h", r.sobre4 === null ? "—" : pct(r.sobre4, 1)) +
            par("Puerto más cercano", r.puerto ? esc(r.puerto) +
                (r.h_puerto === null ? "" : " · " + nf(r.h_puerto, 1) + " h") : "—") +
            par("Sin conexión vial a puerto",
                r.sin_puerto === null ? "—" : pct(r.sin_puerto, 1)) +
            par("Costo de viaje", r.costo === null ? "—" :
                "US$ " + nf(r.costo, 1)) +
          "</dl></div>" +

          '<div class="sub-card"><div class="eyebrow">Tejido empresarial</div>' +
          '<dl class="pares">' +
            par("Territorios de venta", nf(r.terr) +
                (r.terr ? " · " + nf(r.terr_dia) + " en un día" : "")) +
            par("Sectores estadísticos", r.sectores === null ? "—" :
                nf(r.sectores)) +
            par("Superficie agrícola", r.ha_agri === null ? "—" :
                nf(r.ha_agri) + " ha") +
            par("Empresas prospecto", r.emp === null ? "—" : nf(r.emp)) +
            par("Agroexportadores", nf(r.exp_n) +
                (r.exp_fob ? " · " + pFob(r.exp_fob, SEM_DEP) : "")) +
            par("Importadores de insumos", nf(r.imp_n) +
                (r.imp_fob ? " · " + pFob(r.imp_fob, SEM_DEP) : "")) +
            par("Mercado total (TAM)", usd(r.tam)) +
          "</dl></div>" +
        "</div>";
    }

    function par(k, v) {
      return "<dt>" + k + "</dt><dd class='mono'>" + v + "</dd>";
    }

    sel.onchange = function () { actual = sel.value; pintar(); };
    document.getElementById("fDeptoOrden").onclick = function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      orden = b.dataset.o;
      this.querySelectorAll("button").forEach(function (x) {
        if (x === b) x.setAttribute("aria-pressed", "true");
        else x.removeAttribute("aria-pressed");
      });
      llenar();
    };

    llenar();
    pintar();
    REPINTAR.departamentos = pintar;
    /* El mapa del modulo sigue a la region elegida: abrir la ficha de Junin y
       ver el mapa del Peru entero obliga a un salto que la ficha ya resolvio. */
    var _pintarDep = pintar;
    pintar = function () {
      _pintarDep();
      mapaEn("mapDep", "#dep=" + actual);
    };
    mapaEn("mapDep", "#dep=" + actual);
  }).catch(fallo);
}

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

/* ------------------------------------------------------------- logistica -- */
function vistaLogistica() {
  pintarPisos();
  cargar("logistica").then(function (D) {
    tabla(document.getElementById("tLogistica"), [
      { k: "n", t: "Departamento", l: 1, f: function (r) {
          return "<b>" + esc(r.n) + "</b>"; } },
      { k: "sam", t: "Mercado", f: function (r) { return usd(r.sam); } },
      { k: "alt", t: "Cota", f: function (r) {
          return r.alt === null || r.alt === undefined
            ? "—" : nf(r.alt) + " m"; } },
      { k: "real", t: "Horas reales", f: function (r) {
          return r.real === null ? "—" : nf(r.real, 1) + " h"; } },
      /* Lo que agrega el desnivel. Va con signo y en color porque el número
         que importa no es la hora sino cuánto de ella estaba sin contar: la
         sierra pagaba una cuarta parte de su viaje y la costa casi nada. */
      { k: "terr", t: "Del terreno", f: function (r) {
          if (r.terr === null || r.terr === undefined) return "—";
          return "<span class='delta " + (r.terr > 0.15 ? "peor" : "") +
            "' title='" + esc(nf(r.pct_terr, 1) + "% mas que en llano") +
            "'>+" + nf(r.terr, 2) + " h</span>"; } },
      { k: "proxy", t: "Línea recta", cls: "faint", f: function (r) {
          return r.proxy === null ? "—" : nf(r.proxy, 1) + " h"; } },
      { k: "dif", t: "Diferencia", f: function (r) {
          if (r.dif === null) return "—";
          var c = r.dif > 0 ? "peor" : "mejor";
          return "<span class='delta " + c + "'>" +
            (r.dif > 0 ? "+" : "") + nf(r.dif, 1) + " h</span>"; } },
      { k: "bajo2", t: "Bajo 2 h", f: function (r) {
          return r.bajo2 === null ? "—" : pct(r.bajo2, 1); } },
      { k: "sobre4", t: "Sobre 4 h", f: function (r) {
          return r.sobre4 === null ? "—" : pct(r.sobre4, 1); } },
      { k: "puerto", t: "Al puerto", f: function (r) {
          return r.puerto === null ? "—" : nf(r.puerto, 1) + " h"; } },
      { k: "sin_puerto", t: "Sin salida", f: function (r) {
          if (!r.sin_puerto) return "—";
          return "<span class='delta peor'>" + pct(r.sin_puerto, 1) + "</span>"; } },
      { k: "costo", t: "Costo viaje", f: function (r) {
          return r.costo === null ? "—" : "US$ " + nf(r.costo, 1); } },
    ], D.deps, { sort: "sam" });

    tabla(document.getElementById("tPuertos"), [
      { k: "n", t: "Puerto", l: 1, f: function (r) {
          return "<b>" + esc(r.n) + "</b>"; } },
      { k: "reg", t: "Región", l: 1, f: function (r) { return esc(r.reg); } },
      { k: "tipo", t: "Tipo", l: 1, f: function (r) {
          return "<span class='tag'>" + esc(r.tipo) + "</span>"; } },
      { k: "rel", t: "Relevancia agro", l: 1, f: function (r) {
          return esc(r.rel); } },
    ], D.puertos, { sort: "n", asc: true });

    /* Se nombran los casos concretos porque son los que cambian una decisión:
       el promedio nacional no dice a qué departamento se puede entrar. */
    var rescata = D.deps.filter(function (r) { return r.dif !== null && r.dif < -0.3; })
      .sort(function (a, b) { return a.dif - b.dif; }).slice(0, 4);
    var sin = D.deps.filter(function (r) { return r.sin_puerto > 20; })
      .sort(function (a, b) { return b.sin_puerto - a.sin_puerto; });

    /* El desnivel, dicho con nombres. Sin esto la columna «del terreno» es
       una cifra más; con esto es el aviso de que las comparaciones entre una
       región andina y una costeña que se hicieron antes están sesgadas. */
    /* El porcentaje viene calculado del origen. Sacarlo aquí dividiendo dos
       cifras ya redondeadas a un decimal convertía un +26% en un +33%. */
    var sube = D.deps.filter(function (r) {
      return r.pct_terr !== null && r.pct_terr !== undefined;
    }).map(function (r) {
      return {n: r.n, alt: r.alt, pct: r.pct_terr};
    }).sort(function (a, b) { return b.pct - a.pct; });

    document.getElementById("logNota").innerHTML =
      (sube.length
        ? "<div class='note'><span class='h'>La pendiente entra en la " +
          "cuenta</span>Hasta hace poco la hora de viaje salía de la clase " +
          "de vía y su superficie: un camión cargado subiendo tres mil " +
          "metros contaba igual que uno en llano. Ahora cada tramo lleva su " +
          "desnivel, medido sobre el relieve. El promedio nacional sube 13% " +
          "y el reparto es lo que importa: <b>" +
          sube.slice(0, 3).map(function (r) {
            return esc(r.n) + " +" + nf(r.pct, 0) + "%";
          }).join(", ") + "</b> contra <b>" +
          sube.slice(-2).map(function (r) {
            return esc(r.n) + " +" + nf(r.pct, 0) + "%";
          }).join(" y ") + "</b>. La sierra pagaba una cuarta parte de su " +
          "tiempo de viaje sin que ninguna cifra lo dijera, así que toda " +
          "comparación anterior entre una región andina y una costeña " +
          "—costo de servir, sectores bajo dos horas, orden de apertura— " +
          "favorecía a la sierra sin motivo.</div>"
        : "") +
      "<p>Medir la distancia en línea recta parecía inofensivo y no lo era. " +
      "Al rutear sobre la carretera real, " +
      (rescata.length
        ? "<b>" + rescata.map(function (r) { return esc(r.n); }).join(", ") +
          "</b> resultaron más accesibles de lo que el cálculo anterior " +
          "suponía —hasta " + nf(Math.abs(rescata[0].dif), 1) +
          " horas menos—, y dejaron de estar descartados."
        : "las diferencias resultaron menores.") + "</p>" +
      (sin.length
        ? "<div class='note brass'><span class='h'>El caso que no tiene " +
          "arreglo logístico</span>" +
          sin.map(function (r) {
            return "<b>" + esc(r.n) + "</b>: " + pct(r.sin_puerto, 1) +
              " de sus sectores no tiene ninguna ruta por carretera hasta un " +
              "puerto marítimo.";
          }).join("<br>") +
          " No es un problema de tiempo sino de red: no existe el camino. " +
          "Cualquier operación allí depende de vía fluvial o aérea.</div>"
        : "");
  }).catch(fallo);
}


/* ------------------------------------------------- el mercado por piso -- */
/* Los dos negocios de esta plataforma no viven a la misma altura, y sin la
   cota no había manera de verlo: el FOB exportador sale de valle costero
   irrigado y el padrón de compradores de insumos está en la sierra. Un
   inventario colocado siguiendo el dinero de exportación queda lejos de la
   mitad de los clientes, que es una decisión de capital tomada al revés.

   La banda de cada producto se mide sobre el embarque —el FOB de cada línea
   del manifiesto contra la cota del distrito que declara— y no se cita de un
   manual de agronomía. Que el café salga en su banda conocida es, de paso, la
   comprobación de que el ubigeo apunta al fundo y no a la oficina. */
function pintarPisos() {
  var caja = document.getElementById("altSam");
  if (!caja) return;
  cargar("altitud").then(function (A) {
    var sam = A.sectores.por_piso.slice().sort(function (a, b) {
      return b.sam_mm - a.sam_mm; });
    var fob = A.distritos.por_piso.slice().sort(function (a, b) {
      return b.fob_mm - a.fob_mm; });

    barras(caja, sam.map(function (r) {
      return {n: r.piso, v: r.sam_mm,
              t: usd(r.sam_mm * 1e6) + " · " + nf(r.clientes) + " clientes"};
    }));
    barras(document.getElementById("altFob"), fob.map(function (r) {
      return {n: r.piso, v: r.fob_mm, t: usd(r.fob_mm * 1e6)};
    }));

    tabla(document.getElementById("tAltBanda"), [
      { k: "familia", t: "Producto", l: 1, f: function (r) {
          return "<b>" + esc(r.familia) + "</b><span class='sub2'>" +
            nf(r.distritos) + " distritos</span>"; } },
      { k: "fob_mm", t: "FOB embarcado", f: function (r) {
          return usd(r.fob_mm * 1e6); } },
      { k: "p10", t: "p10", f: function (r) { return nf(r.p10) + " m"; } },
      { k: "p50", t: "Mediana", f: function (r) {
          return "<b>" + nf(r.p50) + " m</b>"; } },
      { k: "p90", t: "p90", f: function (r) { return nf(r.p90) + " m"; } },
    ], A.bandas, { sort: "fob_mm", pagina: 25 });

    var sierra = sam.filter(function (r) {
      return ["quechua", "suni", "puna"].indexOf(r.piso) >= 0; });
    var mmS = sierra.reduce(function (a, r) { return a + r.sam_mm; }, 0);
    var cliS = sierra.reduce(function (a, r) { return a + r.clientes; }, 0);
    var cliT = sam.reduce(function (a, r) { return a + r.clientes; }, 0);
    var chala = sam.filter(function (r) { return r.piso === "chala"; })[0];
    var fobChala = fob.filter(function (r) { return r.piso === "chala"; })[0];

    document.getElementById("altNota").innerHTML =
      "El FOB de exportación sale <b>" + pct(fobChala ? fobChala.pct : 0, 1) +
      " de chala</b>, bajo los 500 m: agroexportación de valle costero " +
      "irrigado. El mercado de insumos vive en otra parte —quechua, suni y " +
      "puna suman <b>" + usd(mmS * 1e6) + " y " + nf(cliS) + " clientes, el " +
      pct(100 * cliS / cliT, 0) + " del padrón</b>, contra " +
      nf(chala ? chala.clientes : 0) + " en chala—. Son dos negocios " +
      "distintos: el exportador es concentrado, costero y de ticket grande; " +
      "el de sierra es disperso, de ticket chico y de muchos. " +
      "La cota sale del relieve a " + esc(A.fuente.split("zoom")[1] || "") +
      ", con error mediano de " + A.validacion.error_mediano_m + " m contra " +
      "veinte altitudes publicadas: sirve para separar pisos y no para " +
      "afirmar la cota de una parcela. La banda de cada producto se mide " +
      "sobre el embarque de " + A.anios_embarque.join(", ") + ", que son los " +
      "años en que el manifiesto trae el ubigeo lleno.";
  }).catch(function () { caja.innerHTML = ""; });
}

/* ---------------------------------------------------------------- metodo -- */
/* El método vive en el sitio y no solo en el PDF a propósito: quien discuta
   una cifra tiene que poder llegar al supuesto que la produce sin pedir un
   archivo adjunto. */
function vistaMetodo() {
  cargar("resumen").then(function (D) {
    var k = D.kpi;

    document.getElementById("metModelo").innerHTML =
      "<p>El mercado no se estima por encuesta de intención sino por lo que " +
      "la tierra obliga a gastar. El punto de partida es la <b>superficie " +
      "efectivamente cosechada</b> —no la sembrada ni la disponible— cruzada " +
      "con el <b>costo real de insumos por hectárea de cada cultivo</b>, que " +
      "difiere en un orden de magnitud entre una papa y un pasto.</p>" +
      "<dl class='pares'>" +
      "<dt>1 · Superficie</dt><dd class='mono'>" + nf(k.ha_cosechada) +
      " ha cosechadas</dd>" +
      "<dt>2 · Gasto por hectárea</dt><dd class='mono'>US$ " + nf(k.gasto_ha) +
      " promedio ponderado</dd>" +
      "<dt>3 · Mercado total (TAM)</dt><dd class='mono'>" + usd(k.tam) + "</dd>" +
      "<dt>4 · Mercado alcanzable (SAM)</dt><dd class='mono'>" + usd(k.sam) +
      "</dd>" +
      "<dt>5 · Clientes</dt><dd class='mono'>" + nf(k.clientes) + "</dd>" +
      "<dt>6 · Ticket anual</dt><dd class='mono'>US$ " + nf(k.ticket) +
      "</dd></dl>" +
      "<p>El paso del TAM al SAM es el que más recorta y el que más se " +
      "discute: de " + nf(k.productores) + " productores agropecuarios, solo " +
      nf(k.sobre5ha) + " superan las cinco hectáreas —debajo de ese umbral la " +
      "agricultura es de autoconsumo— y " + nf(k.credito) + " compran a " +
      "crédito, que es la forma en que AgroJuntos vende.</p>" +
      "<p>El ordenamiento de las regiones (v3) suma al tamaño dos factores " +
      "que el tamaño solo no captura: <b>logística</b>, con peso de 15%, " +
      "porque un mercado al que no se llega no es mercado; y " +
      "<b>estacionalidad</b>, con 10%, porque una demanda concentrada en " +
      "cuatro meses no sostiene una operación permanente.</p>";

    document.getElementById("metValida").innerHTML =
      "<p>Un modelo que solo se explica a sí mismo no vale nada. Estos son " +
      "los dos contrastes contra datos que el modelo no usó:</p>" +
      "<div class='note'><span class='h'>Contra ventas reales</span>" +
      "El modelo estima un gasto de <b>US$ " + nf(k.ticket) + " por cliente " +
      "al año</b>. El libro de ventas de AgroJuntos da <b>US$ 3,264</b>. La " +
      "coincidencia es mejor de lo que cabía esperar y no se forzó: el " +
      "modelo se construyó sin mirar esa cifra.</div>" +
      "<div class='note'><span class='h'>Contra la aduana</span>" +
      "El modelo estima <b>US$ 1,038 MM</b> de fertilizante a precio de " +
      "chacra. La importación registrada suma <b>US$ 693 MM</b> CIF, y el " +
      "producto importado cubre el <b>89.5%</b> de la oferta nacional. La " +
      "diferencia es la cadena de distribución, que es exactamente el margen " +
      "donde opera el negocio.</div>" +
      "<p class='sub'>Ninguna de las dos es una demostración. Son " +
      "comprobaciones de que las cifras están en el orden de magnitud " +
      "correcto, que es lo máximo que un dimensionamiento puede ofrecer.</p>";

    tabla(document.getElementById("tFuentes"), [
      { k: "f", t: "Fuente", l: 1, f: function (r) {
          return "<b>" + esc(r.f) + "</b><span class='sub2'>" + esc(r.d) +
            "</span>"; } },
      { k: "a", t: "Qué aporta", l: 1, f: function (r) { return esc(r.a); } },
      { k: "y", t: "Año", f: function (r) { return r.y; } },
    ], [
      { f: "MIDAGRI", d: "Padrón Nacional de Sectores Estadísticos · RM N.º 0026-2025",
        a: "7,043 sectores con UBIGEO, hectáreas y centroide", y: 2024 },
      { f: "MIDAGRI", d: "Anuario de Producción Agrícola",
        a: "Superficie cosechada y rendimiento por cultivo y mes", y: 2023 },
      { f: "INEI", d: "Censo Nacional Agropecuario (CENAGRO)",
        a: "Productores por estrato de tamaño y uso de insumos", y: 2012 },
      { f: "INEI", d: "Encuesta Nacional Agropecuaria · costos de producción",
        a: "Costo de insumos por hectárea y por cultivo", y: 2018 },
      { f: "SUNAT", d: "Padrón Reducido de Contribuyentes",
        a: "22,437 empresas con RUC, actividad y domicilio fiscal", y: 2025 },
      { f: "SUNAT", d: "Microdatos de aduanas · Ley 27806",
        a: "Importación de insumos y agroexportación por empresa", y: 2025 },
      { f: "OpenStreetMap", d: "Extracto de Perú · licencia ODbL",
        a: "88,962 vías para el ruteo y 194 capitales de provincia", y: 2025 },
      { f: "APN", d: "Autoridad Portuaria Nacional",
        a: "Ubicación y tipo de los 17 puertos", y: 2025 },
    ], { sort: "f", asc: true });

    document.getElementById("metLimites").innerHTML =
      "<div class='note brass'><span class='h'>El CENAGRO tiene doce años" +
      "</span>Es el último censo agropecuario disponible. Las tasas de uso " +
      "de insumos y la estructura de tamaño de las unidades se toman de él, " +
      "de modo que cualquier cambio estructural posterior a 2012 no está " +
      "recogido. La superficie y la producción sí son de 2023–2024.</div>" +
      "<div class='note brass'><span class='h'>Las cifras de aduanas " +
      "anualizan las semanas archivadas</span>Los microdatos cubren las " +
      "semanas que se alcanzó a guardar, no el año redondo. Anualizar supone " +
      "que el resto del año se comporta igual, lo que en un sector estacional " +
      "es una simplificación fuerte. Sirven para ordenar empresas por tamaño, " +
      "no para declarar el FOB anual de ninguna.</div>" +
      "<div class='note brass'><span class='h'>El domicilio fiscal no es el " +
      "fundo</span>La ubicación de cada empresa es la que declara ante " +
      "SUNAT. Las agroindustriales grandes suelen declarar en Lima y cultivar " +
      "en otra región, así que la distribución territorial del directorio " +
      "subestima las regiones productoras.</div>" +
      "<div class='note brass'><span class='h'>Discrepancia pendiente en " +
      "ventas propias</span>El dossier de AgroJuntos declara más de " +
      "US$ 200,000 en ventas; el libro de ventas analizado suma US$ 24,787. " +
      "La validación del ticket usa el libro, que es lo que se pudo " +
      "verificar. La diferencia sigue sin explicarse y debe resolverse antes " +
      "de usar la cifra mayor ante un tercero.</div>" +
      "<div class='note'><span class='h'>Corrección de una afirmación " +
      "anterior</span>En una versión previa se afirmó que el detalle " +
      "aduanero por empresa no era descargable públicamente en el Perú. Es " +
      "falso: SUNAT lo publica en " +
      "<span class='mono'>aduanet.gob.pe/aduanas/informae/</span> bajo la " +
      "Ley 27806. Todo el análisis de comercio exterior de este sitio se " +
      "construye sobre esa fuente.</div>";
  }).catch(fallo);
}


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

/* Los nombres de departamento viajan sin tilde, como en todo el proyecto; se
   acentúan al mostrarlos y en ningún otro lado. */
var DEP_TILDE = { "ANCASH": "Áncash", "APURIMAC": "Apurímac",
                  "HUANUCO": "Huánuco", "JUNIN": "Junín",
                  "SAN MARTIN": "San Martín" };
function depNom(n) {
  var u = String(n).toUpperCase();
  if (DEP_TILDE[u]) return DEP_TILDE[u];
  return u.toLowerCase().replace(/(^|\s)([a-záéíóúñ])/g, function (m, a, c) {
    return a + c.toUpperCase();
  });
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
  var _ofi = 15013, _a = "2025";
  var _nuestro = EXPM.por_anio[_a] ? EXPM.por_anio[_a].fob / 1e6 : 0;
  document.getElementById("expAviso").innerHTML = _nuestro ?
    "<span class='h'>Este total no coincide con el oficial, y por cuánto</span>" +
    "MIDAGRI publica <b>US$ 15,013 MM</b> de agroexportación para " + _a +
    " y aquí sale <b>" + usd(_nuestro * 1e6) + "</b>, un <b>" +
    nf(Math.abs(100 * (_nuestro - _ofi) / _ofi), 0) + "% menos</b>. " +
    "Contrastarlo contra esa cifra destapó que <b>SUNAT republica cada " +
    "declaración con el valor rectificado</b>: en " + _a + " el 51% del " +
    "valor estaba repetido entre semanas, y sumarlo contaba varias veces el " +
    "mismo embarque. Lo que resta está medido y es el universo: faltan " +
    "capítulos que esta plataforma no cuenta como agro —aceites US$ 802 MM, " +
    "preparaciones de cereales 308, quinua 181, pisco 167, esencias 141—, y " +
    "con ellos sumaría <b>US$ 15,206 MM</b>, un 1.3% de la cifra oficial. " +
    "Los dos mayores que quedan fuera —alimento para animales y " +
    "preparaciones de carne— son harina de pescado y conservas." : "";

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
    EXPM.familias.slice(0, 12).map(function (r) {
      return { n: r.n, v: r.fob, t: usd(r.fob), p: r.pct };
    }));
  document.getElementById("expFamEt").textContent = "Acumulado " + rango;

  barras(document.getElementById("expDestinos"),
    EXPM.destinos.slice(0, 12).map(function (r) {
      return { n: pais(r.n), v: r.fob, t: usd(r.fob), p: r.pct };
    }));
  document.getElementById("expDestEt").textContent = "Acumulado " + rango;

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

/* ------------------------------------------------------------ navegación -*/
/* Cuando un dato no llega. Antes escribía el aviso en los «Cargando…», que
   los esqueletos reemplazaron: la vista quedaba con los bloques grises
   girando para siempre y sin decir nada. Ahora cada vista que todavía espera
   su dato muestra arriba qué pasó y cómo seguir, y sus esqueletos dejan de
   animarse para no prometer una carga que no va a llegar. «Reintentar»
   recarga la página: la vista y sus filtros viven en la dirección, así que
   se vuelve al mismo lugar. */
function fallo(e) {
  console.error(e);
  document.querySelectorAll(".view").forEach(function (v) {
    if (!v.querySelector(".skel") || v.querySelector(".fallo")) return;
    v.classList.add("fallida");
    var d = document.createElement("div");
    d.className = "fallo";
    d.setAttribute("role", "alert");
    d.innerHTML = "<p><b>No se pudieron cargar los datos de esta vista.</b> " +
      "Puede ser la conexión o un archivo que no llegó; el resto del sitio " +
      "sigue disponible.</p>" +
      '<button type="button" class="pbtn">Reintentar</button>';
    d.querySelector("button").onclick = function () { location.reload(); };
    v.insertBefore(d, v.firstChild);
  });
}

var CARGADO = {};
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

/* --------------------------------------------------------------- canasta --
   Qué insumo se compra, para qué cultivo, en qué región y en qué mes.

   La pregunta que hace un comercial no es «cuánto vale el mercado» sino «en
   Piura, en marzo, qué llevo». Las tres piezas existían separadas —el
   calendario de siembra, la hoja de costos por cultivo, el modelo de mercado—
   y esta vista es el cruce.

   Dos cosas que la pantalla tiene que decir y no puede callar:

   El mes es el de la SIEMBRA. El fertilizante entra con el cultivo, no cuando
   sale el camión, y anclarlo en la cosecha correría el calendario medio año.

   No es una medición de compras. Es un coeficiente técnico —lo que cuesta
   producir bien una hectárea— aplicado a superficie real. Dice a qué se
   destina el gasto y cuándo, no que alguien lo haya comprado. La salvedad
   viaja en el propio archivo y se pinta, no se resume. */
function vistaCanasta() {
  cargar("canasta").then(function (D) {
    var sel = document.getElementById("fCanDep");
    var deps = D.por_region.map(function (r) { return r.n; });
    sel.innerHTML = '<option value="">Todo el país</option>' +
      deps.map(function (d) {
        return '<option value="' + esc(d) + '">' + esc(d) + "</option>"; }).join("");

    var pico = D.meses.reduce(function (a, m) {
      return (D.por_mes[m] && (!a || D.por_mes[m].usd > D.por_mes[a].usd)) ? m : a;
    }, null);
    var valle = D.meses.reduce(function (a, m) {
      return (D.por_mes[m] && (!a || D.por_mes[m].usd < D.por_mes[a].usd)) ? m : a;
    }, null);
    document.getElementById("canKpis").innerHTML = [
      [usd(D.usd_total), "canasta de insumos", "al año, " + D.cultivos + " cultivos"],
      [D.por_insumo[0].pct.toFixed(0) + "%", D.por_insumo[0].n.toLowerCase(),
       "la línea mayor"],
      [pico, "el mes que más pesa",
       pct(D.por_mes[pico].pct, 1) + " del año"],
      [(D.por_mes[pico].usd / D.por_mes[valle].usd).toFixed(1) + "×",
       "la temporada sobre el valle", pico + " contra " + valle],
    ].map(function (k) {
      return "<div><span class='v'>" + k[0] + "</span><span class='l'>" +
        esc(k[1]) + "<br>" + esc(k[2]) + "</span></div>";
    }).join("");
    document.getElementById("canMeta").textContent =
      D.con_estructura_propia_pct + "% con hoja de costos propia";

    var mesSel = null;

    function pintar() {
      var dep = sel.value;
      var serie = dep ? D.serie_por_region[dep]
                      : D.meses.map(function (m) {
                          return D.por_mes[m] ? D.por_mes[m].usd : 0; });
      var tot = serie.reduce(function (a, b) { return a + b; }, 0) || 1;
      var mx = Math.max.apply(null, serie) || 1;

      document.getElementById("canDepMeta").textContent =
        (dep || "Todo el país") + " · " + usd(tot) + " al año";
      document.getElementById("canIntro").innerHTML =
        "El mes es el de la <b>siembra</b>, no el de la cosecha: el " +
        "fertilizante entra con el cultivo, no cuando sale el camión. " +
        "Pulsa un mes para ver qué se siembra entonces" +
        (dep ? " en " + esc(dep) : "") + ".";

      document.getElementById("canCal").innerHTML =
        '<div class="chips" style="flex-wrap:wrap">' +
        D.meses.map(function (m, i) {
          var p = 100 * serie[i] / tot;
          return '<button class="chip" data-m="' + m + '" aria-pressed="' +
            (m === mesSel) + '" title="' + usd(serie[i]) + '">' + m +
            ' <span class="mono">' + p.toFixed(1) + "%</span>" +
            '<span class="bt" style="display:block;height:4px;margin-top:3px">' +
            '<i style="width:' + (100 * serie[i] / mx).toFixed(0) +
            '%"></i></span></button>';
        }).join("") + "</div>";
      document.getElementById("canCal").querySelectorAll("button").forEach(
        function (b) {
          b.onclick = function () {
            mesSel = (mesSel === b.dataset.m) ? null : b.dataset.m;
            pintar();
          };
        });

      /* Con un mes elegido, las dos tablas de abajo hablan de ese mes: es la
         respuesta a «Piura, marzo» y no un total anual con un mes resaltado. */
      var ins, cul, sufijo = mesSel ? " · " + mesSel : "";
      if (mesSel && dep) {
        ins = (D.insumo_por_region_mes[dep] || {})[mesSel] || [];
        cul = (D.cultivo_por_region_mes[dep] || {})[mesSel] || [];
      } else if (mesSel) {
        ins = (D.por_mes[mesSel] || {}).insumos || [];
        cul = null;
      } else if (dep) {
        ins = D.insumo_por_region[dep] || [];
        cul = D.cultivo_por_region[dep] || [];
      } else {
        ins = D.por_insumo;
        cul = D.por_cultivo.slice(0, 8);
      }

      function fila(l) {
        var t = l.reduce(function (a, r) { return a + r.usd; }, 0) || 1;
        return l.map(function (r) {
          return { n: r.n, v: r.usd, t: usd(r.usd), p: 100 * r.usd / t }; });
      }
      document.getElementById("canInsEyebrow").textContent =
        (dep || "Todo el país") + sufijo;
      barras(document.getElementById("canInsumos"), fila(ins));
      document.getElementById("canCulEyebrow").textContent =
        cul ? (dep || "Todo el país") + sufijo
            : "elige una región para ver el cultivo";
      document.getElementById("canCultivos").innerHTML = "";
      if (cul && cul.length) {
        barras(document.getElementById("canCultivos"), fila(cul));
      } else {
        document.getElementById("canCultivos").innerHTML =
          "<p class='sub'>El corte por cultivo dentro de un mes necesita " +
          "una región: el mismo mes siembra cosas distintas en Piura y en " +
          "Puno, y sumarlas no dice nada.</p>";
      }
      document.getElementById("canCalNota").textContent = mesSel
        ? "Mostrando " + mesSel + ". Pulsa otra vez para volver al año."
        : "";
    }

    sel.onchange = function () { mesSel = null; pintar(); };
    pintar();
    pintarCalendario();
    document.getElementById("canNota").textContent = D.salvedad + " " +
      D.el_mes_es + ". " + D.con_estructura_propia_pct + "% del gasto usa la " +
      "estructura de su propio cultivo; el resto, el promedio de su familia.";
  });
}

/* --------------------------------------------------------------- precios --
   La otra mitad de la cuenta del cliente. La canasta dice qué compra y cuándo;
   esto dice cuánto vale lo que vende, y si este año vale más o menos que de
   costumbre, que es lo que un comercial quiere saber antes de ofrecer crédito.

   «Contra lo normal» viene calculado variedad contra variedad en
   `build_precios.py`, y la serie anual es de una sola variedad: el promedio del
   producto cambia de mezcla cada año, y con él el tomate salía +16% cuando el
   tomate, comparado consigo mismo, estaba −4%. */
var UMBRAL_NORMAL = 5;     // ±5% contra lo normal ya es «caro» o «barato»

function preMes(s) {
  if (!s) return SIN_DATO;
  var t = String(s).split("-");
  return MES_COR[+t[1] - 1].toLowerCase() + " " + t[0];
}
function preDif(v) {
  if (!hayDato(v)) return SIN_DATO;
  return (v > 0 ? "+" : v < 0 ? "−" : "") + nf(Math.abs(v), 1) + "%";
}
function soles(v) {
  return hayDato(v) ? "S/ " + nf(v, 2) : SIN_DATO;
}

function vistaPrecios() {
  cargar("precios").then(function (D) {
    var conDif = D.cultivos.filter(function (c) { return hayDato(c.dif); });
    function suma(f) {
      var l = conDif.filter(f);
      return { n: l.length,
               usd: l.reduce(function (a, c) { return a + c.usd; }, 0) };
    }
    var caros = suma(function (c) { return c.dif >= UMBRAL_NORMAL; });
    var baratos = suma(function (c) { return c.dif <= -UMBRAL_NORMAL; });

    document.getElementById("preKpis").innerHTML = [
      kpi(nf(D.n_productos), "productos con precio",
          "mayorista en Lima, " + preMes(D.desde) + " a " + preMes(D.hasta)),
      kpi(pct(D.cobertura_pct, 0), "del gasto en insumos tiene precio",
          D.cultivos_cruzados + " cultivos de la canasta"),
      kpi(usd(caros.usd), "en cultivos que hoy venden caro",
          caros.n + " cultivos, " + UMBRAL_NORMAL + "% o más sobre lo normal"),
      kpi(usd(baratos.usd), "en cultivos que hoy venden barato",
          baratos.n + " cultivos, " + UMBRAL_NORMAL + "% o más bajo lo normal")
    ].join("");
    document.getElementById("preMeta").textContent =
      D.fuente + " · " + D.unidad;

    var sel = document.getElementById("fPreProd");
    /* Primero lo que la canasta compra, por gasto; después el resto, por
       nombre. Quien abre la vista quiere la papa, no la acelga. */
    sel.innerHTML = D.productos.map(function (p) {
      return '<option value="' + esc(p.k) + '">' + esc(p.n) +
        (p.usd_insumos ? " · " + usd(p.usd_insumos) + " en insumos" : "") +
        "</option>";
    }).join("");

    function pintar() {
      var p = D.productos.filter(function (x) { return x.k === sel.value; })[0] ||
              D.productos[0];
      document.getElementById("preProdMeta").textContent =
        p.var + (p.var === 1 ? " variedad" : " variedades") +
        (p.cultivos.length ? " · precio de " + p.cultivos.join(", ") : "");

      var n = p.normal;
      var sinComp = p.anual.length &&
        p.anual[p.anual.length - 1].a < +D.hasta.slice(0, 4) - 1
          ? "no se cotiza desde " + p.anual[p.anual.length - 1].a
          : "menos de nueve meses o tres años comparables";
      document.getElementById("preFicha").innerHTML = [
        kpi(n ? preDif(n.dif) : SIN_DATO, "contra lo normal",
            n ? preMes(D.ventana[0]) + " a " + preMes(D.ventana[1]) +
                " contra los mismos meses de los " + D.anios_ref +
                " años previos" : sinComp),
        kpi(soles(p.ultimo.nom), "por kg en " + preMes(p.ultimo.per),
            (D.en_curso && p.ultimo.per === D.hasta
              ? "mes en curso; " : "") +
            "promedio de sus variedades, sin deflactar"),
        kpi(p.caro, "el mes más caro",
            "índice " + nf(Math.max.apply(null, p.idx.filter(hayDato))) +
            " (100 = promedio del año)"),
        kpi(p.barato, "el mes más barato",
            "índice " + nf(Math.min.apply(null, p.idx.filter(hayDato))))
      ].join("");

      /* La serie: barras y no línea, el año incompleto rayado —la misma regla
         que la serie de importación—. */
      var mx = Math.max.apply(null, p.anual.map(function (a) { return a.v || 0; })) || 1;
      var serie = document.getElementById("preSerie");
      serie.innerHTML = p.anual.map(function (a) {
        var h = Math.max(2, Math.round(100 * (a.v || 0) / mx));
        return '<div class="sb' + (a.parcial ? " parcial" : "") + '" title="' +
          esc(a.a + " · " + soles(a.v) + " por kg, soles de " + D.base_real +
              (a.parcial ? "\n" + a.meses + " meses con precio: no se compara " +
                           "con un año entero" : "")) +
          '"><i style="height:' + h + '%"></i><b>' + String(a.a).slice(2) +
          (a.parcial ? "*" : "") + "</b></div>";
      }).join("");
      serie.setAttribute("aria-label", "Precio por año de " + p.n + ": " +
        p.anual.map(function (a) { return a.a + " " + soles(a.v); }).join(", "));
      document.getElementById("preSerieT").textContent =
        "Precio por año, en soles de " + D.base_real;
      document.getElementById("preSerieNota").textContent =
        "Una sola variedad, " + (p.ref_var || "").toLowerCase() + ", la que " +
        "más se cotizó en los últimos cinco años: el promedio del producto " +
        "cambia de mezcla de un año a otro y se mueve sin que el precio se " +
        "mueva. Con asterisco, años incompletos.";

      pintarPreCal(p, D);
    }

    sel.onchange = pintar;
    pintar();

    document.getElementById("preTabMeta").textContent =
      D.cultivos_cruzados + " cultivos · " + usd(D.usd_cruzado) + " en insumos";
    document.getElementById("preTabIntro").textContent =
      "El índice es el precio del mes sobre el promedio del año: 110 quiere " +
      "decir 10% más caro que de costumbre en ese mes. «Contra lo normal» es " +
      "el último año contra los cinco anteriores, en soles constantes.";
    tabla(document.getElementById("tPrecios"), [
      { k: "c", t: "Cultivo", l: 1, f: function (r) { return esc(r.c); } },
      { k: "p", t: "Precio de", l: 1, p: 3, f: function (r) { return esc(r.p); } },
      { k: "usd", t: "Insumos", f: function (r) { return usd(r.usd); } },
      { k: "compra", t: "Compra", l: 1, p: 2,
        f: function (r) { return r.compra || "todo el año"; } },
      { k: "idx_compra", t: "Índice ese mes", p: 2,
        v: function (r) { return hayDato(r.idx_compra) ? r.idx_compra : -1; },
        f: function (r) { return hayDato(r.idx_compra) ? nf(r.idx_compra) : SIN_DATO; } },
      { k: "caro", t: "Caro", l: 1, p: 3, f: function (r) { return esc(r.caro); } },
      { k: "barato", t: "Barato", l: 1, p: 3, f: function (r) { return esc(r.barato); } },
      { k: "amp", t: "Amplitud", p: 4, f: function (r) { return nf(r.amp); } },
      { k: "dif", t: "Contra lo normal",
        v: function (r) { return hayDato(r.dif) ? r.dif : -999; },
        f: function (r) { return preDif(r.dif); } }
    ], D.cultivos, { sort: "usd", pagina: 15 });

    document.getElementById("preNota").innerHTML = esc(D.salvedad) + " " +
      esc(D.no_dice) + (D.fuera.length ? " Fuera del cruce: " +
        D.fuera.map(function (f) {
          return "<b>" + esc(f.c) + "</b> (" + usd(f.usd) + " en insumos). " +
            esc(f.motivo); }).join(" ") : "");
  }).catch(fallo);
}

/* El calendario: arriba el precio de cada mes contra su promedio —barra hacia
   arriba si es más caro, hacia abajo si es más barato—; abajo, qué parte del
   gasto en insumos de ese cultivo cae en cada mes. Juntos dicen si el cliente
   compra cuando lo que vende está caro o barato. No dicen cuándo cobra: eso
   necesita el mes de cosecha, y la nota lo explica. */
function pintarPreCal(p, D) {
  var dev = p.idx.map(function (v) { return hayDato(v) ? v - 100 : null; });
  var mxD = Math.max.apply(null, dev.map(function (d) { return Math.abs(d || 0); })) || 1;
  var cmp = p.compra;
  var mxC = cmp ? Math.max.apply(null, cmp) || 1 : 1;
  var plano = cmp && Math.max.apply(null, cmp) - Math.min.apply(null, cmp) < 0.5;

  var html = '<div class="pidx" role="img" aria-label="' + esc("Índice de " +
    "precio por mes de " + p.n + ": " + D.meses.map(function (m, i) {
      return m + " " + (hayDato(p.idx[i]) ? nf(p.idx[i]) : "sin dato"); })
      .join(", ")) + '">' +
    D.meses.map(function (m, i) {
      var d = dev[i];
      if (d === null) return '<span title="' + m + ' · sin dato"></span>';
      var h = (50 * Math.abs(d) / mxD).toFixed(1);
      return '<span title="' + esc(m + " · índice " + nf(p.idx[i])) + '"><i class="' +
        (d >= 0 ? "arr" : "aba") + '" style="height:' + h + '%"></i></span>';
    }).join("") + "</div>";

  if (cmp && !plano) {
    html += '<div class="serie compra" role="img" aria-label="' + esc(
      "Gasto en insumos por mes: " + D.meses.map(function (m, i) {
        return m + " " + nf(cmp[i], 1) + "%"; }).join(", ")) + '">' +
      D.meses.map(function (m, i) {
        var h = Math.max(cmp[i] > 0 ? 2 : 0, Math.round(100 * cmp[i] / mxC));
        return '<div class="sb" title="' + esc(m + " · " + nf(cmp[i], 1) +
          "% del gasto en insumos") + '"><i style="height:' + h + '%"></i><b>' +
          m + "</b></div>";
      }).join("") + "</div>";
  } else {
    html += '<div class="serie compra">' + D.meses.map(function (m) {
      return '<div class="sb vacio"><i></i><b>' + m + "</b></div>"; }).join("") +
      "</div>";
  }
  document.getElementById("preCal").innerHTML = html;

  var i0 = p.idx.indexOf(Math.max.apply(null, p.idx.filter(hayDato)));
  var nota = "Arriba, el precio de cada mes contra el promedio del año: hacia " +
    "arriba más caro, hacia abajo más barato. " + p.n + " va de " +
    nf(Math.min.apply(null, p.idx.filter(hayDato))) + " a " +
    nf(p.idx[i0]) + ", " + nf(p.amp) + " puntos de amplitud. ";
  if (!cmp) {
    nota += "Abajo no hay nada: ningún cultivo de la canasta toma este precio.";
  } else if (plano) {
    nota += "Abajo no hay barras porque los cultivos que lo usan son " +
      "permanentes: reparten el gasto parejo en los doce meses y no tienen " +
      "mes de compra.";
  } else {
    var mC = cmp.indexOf(Math.max.apply(null, cmp));
    nota += "Abajo, cuánto del gasto en insumos cae en cada mes; el mayor es " +
      D.meses[mC] + ", con el precio en " + nf(p.idx[mC]) + ". El mes es " +
      "el de siembra, no el de cosecha.";
  }
  document.getElementById("preCalNota").textContent = nota;
}

/* ------------------------------------------- la cobertura, mes a mes ------
   El sitio publicaba «64.4% del mercado dentro de la promesa» y esa cifra pesa
   cada celda por su SAM anual, como si el país comprara parejo los doce meses.
   No compra: cada región tiene su pico, y el promedio esconde una banda de
   diez puntos.

   La corazonada era que la red se vería peor en los meses grandes —las
   regiones mal cubiertas son las que más concentran—. Salió al revés: enero,
   diciembre y octubre son de los mejores, y los flojos de mayo a agosto son
   los peores. Se publica igual, porque lo que importa no es la dirección sino
   que ocho de los doce meses quedan por debajo del promedio con que se juzga
   la red. */
function pintarCoberturaMes() {
  var caja = document.getElementById("cmCal");
  if (!caja) return;
  cargar("cobertura_mes").then(function (C) {
    document.getElementById("cmEyebrow").textContent =
      "plano " + pct(C.plano_pct, 1) + " · banda de " +
      C.brecha_puntos.toFixed(1) + " puntos";
    document.getElementById("cmIntro").innerHTML =
      "La cifra que el sitio publica —<b>" + pct(C.plano_pct, 1) + "</b>— pesa " +
      "el año entero. Pesada por la demanda de cada mes va de <b>" +
      pct(C.peor.cubierto_pct, 1) + " en " + esc(C.peor.mes) + "</b> a <b>" +
      pct(C.mejor.cubierto_pct, 1) + " en " + esc(C.mejor.mes) + "</b>, y <b>" +
      C.meses_bajo_el_plano + " de los doce</b> quedan por debajo del promedio. " +
      "El mes que más pesa es " + esc(C.mes_pico.mes) + ", con el " +
      pct(C.mes_pico.peso_pct, 1) + " del año.";

    var mx = Math.max.apply(null, C.meses.map(function (m) {
      return m.cubierto_pct; }));
    caja.innerHTML = '<div class="chips" style="flex-wrap:wrap">' +
      C.meses.map(function (m) {
        var bajo = m.cubierto_pct < C.plano_pct;
        return '<button class="chip" type="button" disabled title="' +
          esc(m.mes) + ": " + pct(m.peso_pct, 1) + ' de la demanda del año">' +
          esc(m.mes) + ' <span class="mono">' + pct(m.cubierto_pct, 1) +
          "</span>" +
          '<span class="bt" style="display:block;height:4px;margin-top:3px">' +
          '<i style="width:' + (100 * m.cubierto_pct / mx).toFixed(0) +
          '%"></i></span>' +
          '<span class="sub2" style="display:block">' +
          (bajo ? "bajo el promedio" : "sobre el promedio") + "</span></button>";
      }).join("") + "</div>";

    document.getElementById("cmNota").textContent = C.metodo +
      ". " + C.motivo + ".";
  }).catch(fallo);
}

/* --------------------------------------------------- a quién reclutar -----
   Los puntos de venta que ya tienen mercado propio, ordenados por el margen
   que dejarían, y **acortados por el resurtido**.

   Ese segundo filtro es el que importa y es el mismo examen que se le hace a
   un centro nuevo: si el centro que lo abastece no lo alcanza dentro de su
   promesa, reclutarlo es prometer una entrega que no se sostiene, y eso no da
   cero sino negativo —el comerciante queda mal con su cliente y con
   AgroJuntos—. Los 184 que no pasan el examen no se esconden: se cuentan
   aparte, porque son la carta que justifica mover la promesa. */
function pintarReclutar() {
  var caja = document.getElementById("tReclutar");
  if (!caja) return;
  cargar("reclutar").then(function (R) {
    var si = R.resurtibles, no = R.fuera_de_promesa;
    document.getElementById("recEyebrow").textContent =
      si.puntos + " reclutables de " + R.con_mercado + " con mercado propio";
    document.getElementById("recIntro").innerHTML =
      "De <b>" + nf(R.puntos_que_venden) + "</b> puntos que ya venden, <b>" +
      R.con_mercado + "</b> tienen mercado que no le queda más cerca a otro. " +
      "De esos, <b>" + si.puntos + " se pueden resurtir dentro de la " +
      "promesa</b>: " + usd(si.margen_anual) + " al año de margen y " +
      nf(si.clientes, 0) + " clientes detrás. Los otros <b>" + no.puntos +
      "</b> tienen mercado pero su centro no los alcanza a tiempo — " +
      usd(no.margen_anual) + " al año que hoy no se puede prometer.";

    tabla(caja, [
      { k: "nombre", t: "Punto", l: 1, f: function (r) {
          return "<b>" + esc(r.nombre) + "</b>"; } },
      { k: "dep", t: "Región", l: 1, f: function (r) {
          /* El departamento viene en mayúsculas del padrón; aquí se lee al
             lado de nombres de empresa en caja mixta y grita. */
          return "<span class='sub2'>" + esc(
            String(r.dep).charAt(0) + String(r.dep).slice(1).toLowerCase()) +
            "</span>"; } },
      { k: "hub", t: "Se surte de", l: 1, f: function (r) {
          return esc(r.hub); } },
      { k: "horas_reparto", t: "Horas", f: function (r) {
          return '<span class="mono">' + nf(r.horas_reparto, 1) + "</span>"; } },
      { k: "clientes", t: "Clientes", f: function (r) {
          return '<span class="mono">' + nf(r.clientes, 0) + "</span>"; } },
      { k: "margen_anual", t: "US$/año", f: function (r) {
          return '<span class="mono">' + nf(r.margen_anual, 0) + "</span>"; } },
    ], R.lista, { sort: "margen_anual", pagina: 25 });

    /* Y cuánto compra ese argumento, que es la pregunta siguiente. Poco: los
       bloqueados no están apenas fuera de la línea sino lejos, así que
       alargar la promesa desbloquea una cuarta parte del margen. Va con su
       límite escrito: el costo de servir peor no está medido. */
    var cad = R.si_se_promete_mas_largo || [];
    document.getElementById("recNota").innerHTML = esc(R.salvedad) +
      " Los <b>" + no.puntos + "</b> que quedan fuera de promesa no son " +
      "clientes a visitar: son el argumento para mover la promesa o abrir un " +
      "centro." +
      (cad.length
        ? " Y ese argumento compra menos de lo que parece — " +
          cad.map(function (c) {
            return nf(c.promesa_h, 0) + " h: " + c.puntos + " puntos, " +
              usd(c.margen_anual); }).join(" · ") +
          ", de " + usd(no.margen_anual) + " bloqueados. No están apenas " +
          "fuera de la línea: están lejos. <b>" + esc(R.limite) + "</b>."
        : "");
  }).catch(fallo);
}

/* ------------------------------------------------ las rutas de visita -----
   El proyecto tenía la red mapeada y los tiempos punto a punto, pero ninguna
   ruta: nada que dijera «salir de Chiclayo, visitar estos siete en este orden
   y volver». `visitable_en_dia` era un proxy —la caja del territorio mide
   menos de 120 km—, que dice que el territorio es compacto y no que exista
   una vuelta que lo recorra en un día.

   Aquí está la vuelta. Y sobre todo: aquí están **los supuestos**, en un
   recuadro de advertencia y no en una nota al pie. La jornada, el tiempo de
   visita y el tope de lejanía no salen del dato —nadie los midió— y una ruta
   vale lo que valga su supuesto. Lo medido es el viaje, ruteado con pendiente
   y en el sentido correcto. */
function pintarRutas() {
  var caja = document.getElementById("tRutas");
  if (!caja) return;
  cargar("rutas").then(function (R) {
    var S = R.supuestos;
    document.getElementById("rutEyebrow").textContent =
      R.rutas + " rutas · " + R.en_ruta + " de " + R.puntos + " puntos";
    document.getElementById("rutIntro").innerHTML =
      "<b>" + R.rutas + " jornadas</b> cubren <b>" + R.en_ruta + "</b> de los " +
      R.puntos + " puntos reclutables, saliendo y volviendo al centro. Los " +
      "otros <b>" + R.sueltos.length + "</b> no caben en una jornada y se " +
      "listan aparte en el archivo: no se reparten a la fuerza en una ruta " +
      "que no se puede cumplir.";
    document.getElementById("rutSupuestos").innerHTML =
      "<span class='h'>Con qué se armaron</span>" +
      "<p><b>Medido:</b> " + esc(S.medido) + ".</p>" +
      "<p><b>Supuesto:</b> jornada de " + nf(S.jornada_h, 0) + " h, " +
      Math.round(S.visita_h * 60) + " min por visita, tope de " +
      nf(S.tope_h, 0) + " h de lejanía. " + esc(S.supuesto) + ".</p>" +
      "<p class='sub'>" + esc(S.sensibilidad) + ". No se modela " +
      esc(S.sin_modelar) + ". " + esc(R.metodo) + ".</p>";

    tabla(caja, [
      { k: "hub", t: "Centro", l: 1, f: function (r) {
          return "<b>" + esc(r.hub) + "</b>"; } },
      { k: "rutas", t: "Jornadas", f: function (r) {
          return '<span class="mono">' + r.rutas + "</span>"; } },
      { k: "puntos", t: "Puntos", f: function (r) {
          return '<span class="mono">' + r.puntos + "</span>"; } },
      { k: "horas_total", t: "Horas", f: function (r) {
          return '<span class="mono">' + nf(r.horas_total, 1) + "</span>"; } },
      { k: "margen_anual", t: "US$/año", f: function (r) {
          return '<span class="mono">' + nf(r.margen_anual, 0) + "</span>"; } },
    ], R.por_hub.filter(function (h) { return h.rutas > 0; }),
       { sort: "margen_anual" });

    var ej = R.lista.slice().sort(function (a, b) {
      return b.margen_anual - a.margen_anual; })[0];
    document.getElementById("rutNota").textContent = ej
      ? "La que más deja: " + ej.hub + ", ruta " + ej.ruta + " — " +
        ej.puntos + " paradas en " + nf(ej.horas_total, 1) + " h por " +
        usd(ej.margen_anual) + " al año. El orden de cada parada está en " +
        "rutas.csv."
      : "";
  }).catch(fallo);
}

function quitarVistaInicial() {
  var vi = document.getElementById("vistaInicial");
  if (vi) vi.parentNode.removeChild(vi);
}

function ir(hash) {
  /* Los filtros viajan tras «?» dentro del hash y no forman parte de la ruta:
     se apartan antes de decidir qué vista se abre. */
  var dir = leerHash(hash || "#resumen");
  var id = dir.ruta || "resumen";
  /* Una ficha lleva su entidad en el propio hash —"fichas/molecula/ABAMECTIN"—
     para que el enlace a una molecula se pueda mandar por correo y abra ahi.
     La vista es el primer tramo; el resto lo atiende fchRutear. */
  if (id.indexOf("/") > 0) id = id.split("/")[0];
  /* El perfil no es una vista mas: lleva el RUC en el propio hash, de modo
     que cada empresa tiene su direccion y se comparte como cualquier pagina. */
  var mE = /^empresa=(\d+)$/.exec(id);
  if (mE) {
    document.querySelectorAll(".view").forEach(function (v) {
      v.classList.toggle("on", v.id === "v-empresa"); });
    quitarVistaInicial();
    marcarCifras("empresa");
    document.querySelectorAll("nav a").forEach(function (a) {
      var act = a.getAttribute("href") === "#empresas";
      a.classList.toggle("on", act);
      if (act) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    abrirGrupo("empresas");
    vistaEmpresa(mE[1]);
    return;
  }
  /* `#estacionalidad` se fusionó en `#canasta`. Quien tenga el enlace viejo
     —un correo, un marcador— aterriza donde está ahora la respuesta en vez de
     rebotar al resumen sin explicación. */
  if (id === "estacionalidad") id = "canasta";
  if (!document.getElementById("v-" + id)) id = "resumen";
  document.querySelectorAll(".view").forEach(function (v) {
    v.classList.toggle("on", v.id === "v-" + id); });
  /* La regla que el <head> puso para pintar de entrada la vista del enlace ya
     no hace falta: desde aquí las clases mandan. */
  quitarVistaInicial();
  marcarCifras(id);
  document.querySelectorAll("nav a").forEach(function (a) {
    var activa = a.getAttribute("href") === "#" + id;
    a.classList.toggle("on", activa);
    /* `aria-current` y no solo una clase: el color dice cuál es la vista
       abierta a quien lo ve, y esto lo dice a quien no. */
    if (activa) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  /* El grupo se abre solo: llegar a una vista por enlace, por marcador o por
     el buscador tiene que dejar el menú mostrando dónde está uno. */
  if (GRUPO_DE[id]) abrirGrupo(GRUPO_DE[id]);

  var slot = document.querySelector("#v-" + id + " .mapaslot");
  if (slot) mapaEn(slot.id, slot.dataset.hash);

  if (!CARGADO[id]) {
    CARGADO[id] = true;
    /* Antes de pedir nada: el hueco con la forma del dato se ve enseguida y no
       se mueve cuando el dato llega. Solo la primera vez —después la vista ya
       está pintada y repintar esqueletos sería borrarla. */
    esqueletosDe(id);
    if (id === "territorios") vistaTerritorios();
    if (id === "empresas") vistaEmpresas();
    if (id === "departamentos") vistaDepartamentos();
    if (id === "comercio") vistaComercio();
    if (id === "productos") vistaProductos();
    if (id === "precios") vistaPrecios();
    if (id === "importacion") vistaImportacion();
    if (id === "exportacion") vistaExportacion();
    if (id === "logistica") { vistaLogistica(); pintarCoberturaMes(); }
    if (id === "metodo") vistaMetodo();
    /* Expansión se dibuja con los datos del resumen, pero no se dibuja desde
       el resumen: hacerlo ahí arrastraba `canal.json` y `red.json` —30 KB— a
       todo el que abría la portada sin pisar esta vista. `cargar` cachea, así
       que al que ya pasó por el resumen esto no le cuesta una petición. */
    if (id === "expansion") {
      cargar("resumen").then(vistaExpansion).catch(fallo);
      pintarReclutar(); pintarRutas();
    }
    if (id === "canasta") vistaCanasta();
    if (id === "decisiones") vistaDecisiones();
    if (id === "fichas") vistaFichas();
    if (id === "registro") vistaRegistro();
  }

  /* Después de mostrar la sección, no antes: recién ahora el contenedor tiene
     ancho y un canvas puede medirse. */
  repintarVista(id);

  /* «#departamentos/junin» abre la vista con esa región ya elegida. Hasta ahora
     la región solo se podía elegir a mano en el desplegable, de modo que no
     había forma de enlazar a una: ni desde el buscador, ni desde un correo. El
     segundo tramo del hash la nombra, igual que «#fichas/molecula/X» nombra su
     molécula. */
  if (id === "departamentos" && dir.tramos[1]) elegirDepartamento(dir.tramos[1]);

  /* Después de que la vista arrancó: los controles pueden estar todavía
     vacíos, y `aplicarFiltro` sabe esperarlos. */
  aplicarDesdeURL(id, dir.params);
}

/* Se encadena a la misma promesa de datos que usa la vista: cuando esto corre,
   el desplegable ya está lleno y tiene la opción que se le va a pedir. */
function elegirDepartamento(k) {
  cargar("departamentos").then(function () {
    setTimeout(function () {
      var sel = document.getElementById("fDepto");
      if (!sel || sel.value === k) return;
      sel.value = k;
      sel.dispatchEvent(new Event("change"));
    }, 0);
  });
}

/* El scroll al cambiar de vista.

   Cambiar de pestaña y aterrizar a mitad de página es desorientador: se llega
   al medio de una tabla que no se pidió. Así que se vuelve arriba. La excepción
   es el botón «atrás», donde lo que el lector espera es reencontrar lo que
   estaba mirando.

   Distinguir una cosa de otra es simple porque el navegador ya lo hace:
   `popstate` solo se dispara al navegar por el historial, nunca al poner un
   hash nuevo, y llega antes que `hashchange`. La bandera dura lo que tarda el
   siguiente evento. */
var POS = {};
var HASH_ACTUAL = location.hash || "#resumen";
var VOLVIENDO = false;
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.addEventListener("popstate", function () { VOLVIENDO = true; });

window.addEventListener("hashchange", function () {
  /* En este momento el scroll todavía es el de la vista que se deja. */
  POS[HASH_ACTUAL] = window.scrollY;
  HASH_ACTUAL = location.hash || "#resumen";

  ir(location.hash);
  /* Un hash de ficha —"#fichas/molecula/X"— tiene que mover la
     ficha ademas de la vista. `ir` se queda con el primer tramo. */
  if (leerHash(location.hash).ruta.indexOf("fichas/") === 0) fchRutear();

  var guardado = POS[HASH_ACTUAL];
  window.scrollTo(0, VOLVIENDO && guardado !== undefined ? guardado : 0);
  VOLVIENDO = false;
});

/* El resumen se pinta siempre al arrancar, se entre por donde se entre, y por
   eso queda fuera del arranque perezoso de `ir`. Hay que decírselo a `CARGADO`
   igualmente: si no, la primera vez que el lector llegue al resumen desde otra
   vista, `ir` lo tomaría por recién abierto y pintaría esqueletos encima de los
   datos que ya estaban puestos. */
esqueletosDe("resumen");
CARGADO.resumen = true;
vistaResumen();
ir(location.hash);
/* Respaldo para navegadores sin ResizeObserver; donde lo hay, el observador
   del contenedor ya cubre este caso. */
if (!window.ResizeObserver) {
  window.addEventListener("resize", function () { repintarCurva(true); });
}
})();
