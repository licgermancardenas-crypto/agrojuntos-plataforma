/* Dashboard AgroJuntos.
   Cada vista carga su propio JSON la primera vez que se abre: el directorio de
   empresas pesa más que todo el resto junto y no debe frenar la portada. */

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

    document.getElementById("kpis").innerHTML = [
      { v: usd(k.tam), l: "TAM", s: "mercado nacional de insumos" },
      { v: usd(k.sam), l: "SAM", s: Math.round(100 * k.sam / k.tam) + "% del TAM" },
      { v: nf(k.clientes), l: "Clientes", s: "ya compran insumos" },
      { v: "US$ " + nf(k.ticket), l: "Gasto anual", s: "por cliente" },
      { v: nf(k.ha_cosechada / 1e6, 2) + " M", l: "Hectáreas", s: "cosechadas en 2023" },
      { v: nf(k.territorios), l: "Territorios", s: k.territorios_dia + " de un día" }
    ].map(function (x) {
      /* El SAM es la cifra que decide: lleva borde y el lima, el único
         acento de la portada que no es menta. */
      return '<div' + (x.l === "SAM" ? ' class="clave"' : "") + '><span class="v">' + x.v +
             '</span><span class="l">' + x.l +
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
    var conc = top4.reduce(function (s, x) { return s + x.pct; }, 0);
    document.getElementById("curvaNota").textContent =
      "El pico es " + pico.m + " con " + pct(pico.pct) + " de la demanda anual. " +
      "Cuatro meses concentran " + pct(conc, 0) + ".";
    /* La frase de hallazgo de la portada sale de los mismos datos que la
       curva: qué meses concentran la demanda y cuál es el pico. */
    document.getElementById("resHallazgo").textContent =
      "La demanda de insumos se concentra " + mesesTexto(D.curva, top4) +
      ": " + pct(conc, 0) + " del año, con el pico en " + MES_LARGO[pico.m] +
      " (" + pct(pico.pct) + ").";

    prepararMapaResumen(D.regiones);

    /* Lo de arriba (cifras, frase, embudo, curva) ya está pintado. La tabla
       de 24 regiones va en una tarea aparte: pintarla junto con lo demás
       hacía una sola tarea de ~240 ms con CPU de teléfono, y un toque en ese
       momento esperaba a que terminara. Cediendo el turno, el navegador pinta
       lo de arriba y atiende al lector entre una cosa y la otra. */
    ceder().then(function () {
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
    });

  }).catch(fallo);
}

/* Devuelve el turno al navegador: pinta lo pendiente y atiende la entrada
   antes de seguir. `scheduler.yield` donde existe (mantiene la prioridad de
   la tarea), un `setTimeout` de 0 donde no. */
function ceder() {
  if (window.scheduler && scheduler.yield) return scheduler.yield();
  return new Promise(function (ok) { setTimeout(ok, 0); });
}

/* Mezcla dos colores #RRGGBB: `t` del primero. El canvas no entiende
   color-mix(), y el teal apagado de las barras sale del acento y la tarjeta
   del tema, no de un tercer color suelto. */
function mezclar(a, b, t) {
  function rgb(h) {
    h = String(h).trim().replace("#", "");
    if (h.length === 3) h = h.replace(/./g, "$&$&");
    return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16); });
  }
  var x = rgb(a), y = rgb(b);
  return "rgb(" + x.map(function (v, i) {
    return Math.round(v * t + y[i] * (1 - t)); }).join(",") + ")";
}

var MES_LARGO = { Ene: "enero", Feb: "febrero", Mar: "marzo", Abr: "abril",
  May: "mayo", Jun: "junio", Jul: "julio", Ago: "agosto", Set: "setiembre",
  Sep: "setiembre", Oct: "octubre", Nov: "noviembre", Dic: "diciembre" };

/* «de setiembre a diciembre» si los meses elegidos son seguidos (también
   cruzando el año: «de noviembre a febrero»); si no, «en marzo, mayo y
   julio», en orden del calendario. */
function mesesTexto(curva, elegidos) {
  var orden = curva.map(function (x) { return x.m; });
  var idx = elegidos.map(function (x) { return orden.indexOf(x.m); })
                    .sort(function (a, b) { return a - b; });
  var n = orden.length, k = idx.length;
  for (var ini = 0; ini < k; ini++) {
    var seguidos = true;
    for (var j = 1; j < k; j++) {
      if (idx[(ini + j) % k] !== (idx[ini] + j) % n) { seguidos = false; break; }
    }
    if (seguidos) {
      return "de " + MES_LARGO[orden[idx[ini]]] + " a " +
             MES_LARGO[orden[(idx[ini] + k - 1) % n]];
    }
  }
  var nombres = idx.map(function (i) { return MES_LARGO[orden[i]]; });
  return "en " + nombres.slice(0, -1).join(", ") + " y " + nombres[nombres.length - 1];
}

/* ------------------------------------------------- mapa del resumen (M) -- */
/* El mapa multicapa se monta cuando su tarjeta está por entrar en pantalla y
   el navegador está ocioso: MapLibre pesa ~1 MB y no compite con las cifras.
   Si el navegador no puede (sin WebGL) o algo no llega, la tarjeta lo dice y
   remite a la tabla de regiones, que tiene los mismos datos. */
var MAPA_RES = null;
function prepararMapaResumen(regiones) {
  var caja = document.getElementById("resMapa");
  if (!caja || caja.dataset.listo) return;
  caja.dataset.listo = "1";
  var top = regiones.slice().sort(function (a, b) { return b.sam - a.sam; }).slice(0, 5);
  caja.setAttribute("aria-label", "Mapa del SAM por departamento. Los cinco mayores: " +
    top.map(function (r) { return r.n + " " + usd(r.sam); }).join(", ") +
    ". Los 24 departamentos están en la tabla de abajo.");
  var estado = document.getElementById("resMapaEstado");

  function montar() {
    estado.textContent = "Cargando el mapa…";
    var url = window.MAPA_CAPAS_JS || "/mapa-capas.js";
    var listo = window.montarMapaCapas ? Promise.resolve() : new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = url; s.onload = ok; s.onerror = function () { mal(new Error("mapa-capas.js")); };
      document.head.appendChild(s);
    });
    listo.then(function () {
      var vis = {};
      document.querySelectorAll(".mc-capas [data-capa]").forEach(function (b) {
        vis[b.dataset.capa] = b.getAttribute("aria-pressed") === "true";
      });
      return window.montarMapaCapas(caja, {
        capas: vis,
        detalle: function (p) {
          return "<b>" + esc(p.n) + "</b><br>SAM " + usd(+p.sam) + " · " +
                 nf(+p.cli) + " clientes";
        }
      });
    }).then(function (m) {
      MAPA_RES = m;
      estado.remove();
    }).catch(function (e) {
      console.warn(e);
      estado.innerHTML = e && /WebGL/.test(e.message)
        ? "Este navegador no puede dibujar el mapa (le falta WebGL). Los mismos datos están en la tabla de regiones."
        : "El mapa no se pudo cargar. Los mismos datos están en la tabla de regiones.";
    });
  }

  function cuandoOcioso() {
    (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(montar, { timeout: 2500 });
  }
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (e) {
      if (!e[0].isIntersecting) return;
      io.disconnect();
      if (document.readyState === "complete") cuandoOcioso();
      else window.addEventListener("load", cuandoOcioso, { once: true });
    }, { rootMargin: "200px 0px" });
    io.observe(caja);
  } else {
    window.addEventListener("load", cuandoOcioso, { once: true });
  }

  document.querySelectorAll(".mc-capas [data-capa]").forEach(function (b) {
    b.onclick = function () {
      var on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      if (MAPA_RES) MAPA_RES.capa(b.dataset.capa, on);
    };
  });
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
  /* El tamaño lo trae el ResizeObserver (TAM_CURVA) y no se mide aquí: leer
     clientWidth mientras la página se arma obliga a calcular la geometría de
     toda la página, y en el perfil del teléfono eso era casi todo el costo
     de la portada (~700 ms de CPU con 4x). Solo si el observador todavía no
     habló se mide una vez. */
  var t = TAM_CURVA || { w: caja.clientWidth, h: caja.clientHeight };
  var w = t.w, h = Math.max(150, t.h);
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
  /* Arriba queda lugar para el valor de cada barra. */
  var pad = 22, arriba = 16, bw = (w - pad) / curva.length;
  var orden = curva.slice().sort(function (a, b) { return b.v - a.v; })
                .slice(0, 4).map(function (x) { return x.m; });
  /* El pico en lima, los otros meses fuertes en menta, el resto en un teal
     apagado: el ojo va primero al pico y después a la temporada. */
  /* Los colores se leen una vez: getComputedStyle dentro del bucle forzaba
     un recálculo de estilos por barra. */
  var cLima = css("--lima"), cMenta = css("--serie"), cMuted = css("--muted"),
      cResto = mezclar(cMenta, css("--surf"), 0.22);
  var mono = "'IBM Plex Sans','Plex Sans Respaldo',sans-serif";

  curva.forEach(function (x, i) {
    var bh = (h - pad - arriba - 6) * x.v / mx;
    var esPico = x.m === picoC.m, fuerte = orden.indexOf(x.m) >= 0;
    c.fillStyle = esPico ? cLima : fuerte ? cMenta : cResto;
    var x0 = pad / 2 + i * bw + 2;
    c.fillRect(x0, h - pad - bh, bw - 4, bh);
    c.textAlign = "center";
    /* El valor sobre la barra, en el color de la barra si es de temporada:
       la unidad (% del año) está en el rótulo de la tarjeta. */
    c.fillStyle = esPico ? cLima : fuerte ? cMenta : cMuted;
    c.font = (bw < 30 ? "9px " : "10px ") + mono;
    c.fillText(nf(x.pct, 1), x0 + (bw - 4) / 2, h - pad - bh - 5);
    c.fillStyle = cMuted;
    c.font = "9px 'IBM Plex Sans','Plex Sans Respaldo',sans-serif";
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
    /* En la barra del teléfono entran cinco grupos sin deslizar si el más
       largo se abrevia; el nombre entero queda para lectores de pantalla. */
    var nombre = g.querySelector(".gt").textContent;
    var CORTO = { "Comercio exterior": "Comex" };
    b.textContent = CORTO[nombre] || nombre;
    if (CORTO[nombre]) b.setAttribute("aria-label", nombre);
    b.dataset.g = clave;
    b.setAttribute("role", "tab");
    b.onclick = function () {
      /* Tocar el grupo abierto con el panel a la vista lo cierra. */
      var abierta = envoltura.classList.contains("desplegado") &&
        b.getAttribute("aria-selected") === "true";
      abrirGrupo(clave);
      envoltura.classList.toggle("desplegado", !abierta);
      b.setAttribute("aria-expanded", String(!abierta));
    };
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
  /* El panel de módulos se cierra al elegir uno, al tocar fuera o con Esc. */
  function plegar() {
    envoltura.classList.remove("desplegado");
    barra.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-expanded", "false"); });
  }
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) plegar(); });
  document.addEventListener("click", function (e) { if (!envoltura.contains(e.target)) plegar(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") plegar(); });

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
var ANCHO_CURVA = 0, TAM_CURVA = null;
function repintarCurva(forzar) {
  var cv = document.getElementById("curva");
  if (!cv || !cache.resumen) return;
  /* Ancho y alto: la caja de la curva crece con su fila, y un cambio solo de
     alto también pide repintar. Del observador si ya midió; si no, una
     medición. */
  var t = TAM_CURVA || { w: cv.parentNode.clientWidth, h: cv.parentNode.clientHeight };
  var w = t.w, medida = w + "x" + t.h;
  if (!w) return;
  if (!forzar && medida === ANCHO_CURVA) return;
  ANCHO_CURVA = medida;
  cache.resumen.then(function (D) { dibujarCurva(D.curva); });
}
alMostrar("resumen", function () { repintarCurva(false); });

(function observarCurva() {
  var cv = document.getElementById("curva");
  if (!cv || !window.ResizeObserver) return;
  new ResizeObserver(function (e) {
    var r = e[e.length - 1].contentRect;
    TAM_CURVA = { w: Math.round(r.width), h: Math.round(r.height) };
    repintarCurva(false);
  }).observe(cv.parentNode);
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
  if (mE) { conVista("empresa", function () { vistaEmpresa(mE[1]); }); return; }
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

/* ------------------------------------------------------------- empresas -- */
var EMP = null;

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

function kpi(v, l, s, extra) {
  return "<div><span class='v'>" + v + "</span><span class='l'>" + l +
    "</span><span class='s'>" + esc(s || "") + "</span>" + (extra || "") +
    "</div>";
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
  if (MAPA_RES) MAPA_RES.tema();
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
  /* Sin elección guardada, el <head> puso oscuro: ese es el botón marcado. */
  var guardado = "dark";
  try { guardado = localStorage.getItem("tema") || "dark"; } catch (e) {}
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
    if (!document.documentElement.dataset.theme) {
      repintarCurva(true);
      if (MAPA_RES) MAPA_RES.tema();
    }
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

function quitarVistaInicial() {
  var vi = document.getElementById("vistaInicial");
  if (vi) vi.parentNode.removeChild(vi);
}

/* ------------------------------------------------------------- conteo -- */
/* Las cifras de una parrilla de KPI suben desde cero la primera vez que se
   llenan, desacelerando (portado de Pulso Energético). Solo cambia el número;
   prefijo, sufijo, decimales y separadores quedan como los escribió el
   formateador, y al terminar el texto es exactamente el original. Mientras
   cuenta, `aria-label` lleva la cifra final.

   No cuenta con prefers-reduced-motion, ni en navegadores automatizados
   (navigator.webdriver): las verificaciones leen cifras y tienen que leer la
   final, no una a medio camino. */
var CONTEO_OK = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) &&
                !navigator.webdriver;

function contar(v) {
  if (v.childNodes.length !== 1 || v.firstChild.nodeType !== 3) return;
  var final = v.textContent;
  var m = /(\d[\d,]*(?:\.\d+)?)/.exec(final);
  if (!m) return;
  var num = +m[1].replace(/,/g, "");
  if (!isFinite(num) || num === 0) return;
  var dec = (m[1].split(".")[1] || "").length;
  var antes = final.slice(0, m.index), despues = final.slice(m.index + m[1].length);
  var dur = parseFloat(css("--dur-cuenta")) || 800, t0 = null;
  v.setAttribute("aria-label", final);
  function paso(ahora) {
    if (t0 === null) t0 = ahora;
    var s = Math.min(1, (ahora - t0) / dur);
    if (s < 1) {
      var x = num * (1 - Math.pow(1 - s, 3));
      var txt = nf(x, dec);
      if (m[1].indexOf(",") < 0) txt = txt.replace(/,/g, "");
      v.textContent = antes + txt + despues;
      requestAnimationFrame(paso);
    } else {
      v.textContent = final;
      v.removeAttribute("aria-label");
    }
  }
  requestAnimationFrame(paso);
}

if (CONTEO_OK && window.MutationObserver) {
  new MutationObserver(function (muts) {
    muts.forEach(function (mu) {
      var k = mu.target;
      if (!k.classList || !k.classList.contains("kpis") || k.dataset.contado) return;
      if (k.querySelector(".skel, .sk")) return;
      var sec = k.closest(".view");
      if (sec && !sec.classList.contains("on")) return;
      k.dataset.contado = "1";
      k.querySelectorAll(".v").forEach(contar);
    });
  }).observe(document.getElementById("vistas") || document.body, { childList: true, subtree: true });
}

/* ------------------------------------------------------ íconos de KPI -- */
/* Cada rótulo de KPI lleva un ícono chico según lo que mide. La regla va por
   palabras del rótulo, en orden: primero las entidades (quién), después el
   dinero, la superficie, el tiempo… Un rótulo que no coincide con ninguna
   queda sin ícono: mejor nada que un ícono que diga otra cosa. Los nombres
   son símbolos del sprite embebido (scripts/build_iconos.py lo comprueba). */
var ICONO_KPI = [
  [/^tam$/i, "target"], [/^sam$/i, "crosshair"],
  [/importador|exportador|empresas|agroexportadores/i, "building-2"],
  [/cliente/i, "users"],
  [/territorio/i, "mountain"],
  [/hect|superficie/i, "wheat"],
  [/peso/i, "weight"],
  [/precio|por kg|caro|barato|normal/i, "tag"],
  [/centro|puntos|comercio cerca|donde abrir|cadena completa/i, "store"],
  [/horas|min|minutos|al centro/i, "clock"],
  [/destino|país|paises|países|origen|salida/i, "globe"],
  [/mes|temporada|semanas|ytd|embarque|\d{2} a \d{2}/i, "calendar"],
  [/categor|familia|línea|canasta/i, "layers"],
  [/promesa|margen|repartido|leíd|leído|concentración/i, "trending-up"],
  [/gasto|ticket|mercado|import|export|fob|insumos|acumulado/i, "coins"],
  [/productos|documentos|padrón|fertilizante/i, "file-check"]
];
function iconoKpi(texto) {
  for (var i = 0; i < ICONO_KPI.length; i++)
    if (ICONO_KPI[i][0].test(texto)) return ICONO_KPI[i][1];
  return "";
}
function ponerIconosKpi(raiz) {
  (raiz || document).querySelectorAll(".kpis .l").forEach(function (l) {
    if (l.querySelector(".ico") || l.closest(".sk")) return;
    var n = iconoKpi(l.textContent.trim());
    if (!n) return;
    l.insertAdjacentHTML("afterbegin",
      '<svg class="ico" aria-hidden="true"><use href="#i-' + n + '"/></svg>');
  });
}
/* Las parrillas se llenan al llegar los datos; el observador corre antes de
   pintar, así que el ícono aparece con la cifra y no después. */
if (window.MutationObserver) {
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (t.classList && t.classList.contains("kpis")) { ponerIconosKpi(t.parentNode); return; }
    }
  }).observe(document.getElementById("vistas") || document.body, { childList: true, subtree: true });
}

/* ---------------------------------------------------- carga por vista -- */
/* El código de cada vista vive en vistas/<vista>.js y se baja la primera vez
   que se abre esa vista. app.js tiene lo común —router, formato, tablas,
   esqueletos, filtros, el resumen— y la portada no paga las otras quince.

   Las direcciones, con su huella, las escribe el <head> de index.html en
   VISTA_JS (las pone scripts/versionar_assets.py); el mismo <head> ya precargó
   la de la vista del enlace con que se entró. */
var VISTA_JS = window.VISTA_JS || {};
var VISTA_LISTA = {}, VISTA_PIDIENDO = {};

/* null si la vista no tiene archivo propio o ya está; si no, la promesa de que
   llegue. Una descarga fallida no queda guardada: el próximo intento la pide
   otra vez. */
function necesitarVista(v) {
  if (!VISTA_JS[v] || VISTA_LISTA[v]) return null;
  if (!VISTA_PIDIENDO[v]) {
    VISTA_PIDIENDO[v] = new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = VISTA_JS[v];
      s.onload = function () { VISTA_LISTA[v] = true; ok(); };
      s.onerror = function () {
        delete VISTA_PIDIENDO[v];
        s.remove();
        mal(new Error("vistas/" + v + ".js no llegó"));
      };
      document.head.appendChild(s);
    });
  }
  return VISTA_PIDIENDO[v];
}

/* Corre `fn` con el código de la vista ya cargado: en el acto si ya estaba
   —igual que antes de partir app.js—, o cuando llegue. Si no llega, la vista
   muestra el aviso de siempre, con «Reintentar». */
function conVista(v, fn, siFalla) {
  var p = necesitarVista(v);
  if (!p) { fn(); return; }
  p.then(fn, function (e) { if (siFalla) siFalla(); fallo(e); });
}

/* Pedirlo antes de que haga falta: al pasar el puntero o el foco por un
   enlace a otra vista, el archivo suele llegar antes que el clic. */
function vistaDeEnlace(href) {
  if (!href || href.charAt(0) !== "#") return "";
  if (/^#empresa=/.test(href)) return "empresa";
  return leerHash(href).ruta.split("/")[0];
}
["pointerover", "focusin"].forEach(function (ev) {
  document.addEventListener(ev, function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href^='#']");
    if (a) necesitarVista(vistaDeEnlace(a.getAttribute("href")));
  }, { passive: true });
});

/* El chip «Corte de datos» del encabezado dice hasta qué fecha llegan los
   datos de la vista abierta. Solo cuando el archivo trae esa fecha (el último
   registro de aduanas, por ejemplo); si no, dice «pendiente» —no se inventa
   una fecha ni se usa la de procesamiento, que no es un corte—. */
var CORTE = {};
function ponerCorte(vista, fecha) {
  CORTE[vista] = fecha;
  if (vistaVisible(vista)) mostrarCorte(vista);
}
function mostrarCorte(vista) {
  var el = document.getElementById("corteV");
  if (!el) return;
  var f = CORTE[vista];
  if (f) {
    var p = String(f).slice(0, 10).split("-");
    el.textContent = p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : f;
    el.removeAttribute("data-pendiente");
  } else {
    el.textContent = "pendiente";
    el.setAttribute("data-pendiente", "");
  }
}

function vistaVisible(id) {
  var v = document.getElementById("v-" + id);
  return !!v && v.classList.contains("on");
}

var YA_ENTRO = false;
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
    mostrarCorte("empresa");
    document.querySelectorAll("nav a").forEach(function (a) {
      var act = a.getAttribute("href") === "#empresas";
      a.classList.toggle("on", act);
      if (act) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    abrirGrupo("empresas");
    esqueleto(document.getElementById("empPerfil"));
    conVista("empresa", function () {
      if (location.hash.indexOf("#empresa=" + mE[1]) === 0) vistaEmpresa(mE[1]);
    });
    return;
  }
  /* `#estacionalidad` se fusionó en `#canasta`. Quien tenga el enlace viejo
     —un correo, un marcador— aterriza donde está ahora la respuesta en vez de
     rebotar al resumen sin explicación. */
  if (id === "estacionalidad") id = "canasta";
  if (!document.getElementById("v-" + id)) id = "resumen";
  document.querySelectorAll(".view").forEach(function (v) {
    var era = v.classList.contains("on");
    v.classList.toggle("on", v.id === "v-" + id);
    /* Entrada escalonada al cambiar de vista; no en la primera (ver CSS). */
    if (v.id === "v-" + id && !era && YA_ENTRO) {
      v.classList.remove("entra"); void v.offsetWidth; v.classList.add("entra");
      setTimeout(function () { v.classList.remove("entra"); }, 700);
    }
  });
  YA_ENTRO = true;
  /* La regla que el <head> puso para pintar de entrada la vista del enlace ya
     no hace falta: desde aquí las clases mandan. */
  quitarVistaInicial();
  marcarCifras(id);
  mostrarCorte(id);
  /* Menú lateral y pestañas de grupo (Comercio exterior) marcan lo mismo. */
  document.querySelectorAll("nav a, .tabsg a").forEach(function (a) {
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

  var nueva = !CARGADO[id];
  if (nueva) {
    CARGADO[id] = true;
    /* Un intento anterior que falló dejó su aviso: este intento empieza
       limpio, y si vuelve a fallar, `fallo` lo pone de nuevo. */
    var sec = document.getElementById("v-" + id);
    if (sec) {
      sec.classList.remove("fallida");
      sec.querySelectorAll(".fallo").forEach(function (f) { f.remove(); });
    }
    /* Antes de pedir nada: el hueco con la forma del dato se ve enseguida y no
       se mueve cuando el dato llega. Solo la primera vez —después la vista ya
       está pintada y repintar esqueletos sería borrarla. */
    esqueletosDe(id);
  }
  conVista(id, function () {
    if (nueva) {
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
    /* Si el código llegó cuando el lector ya se había ido a otra vista, esta
       queda pintada para cuando vuelva, pero no se repinta ni se le ponen los
       filtros de una dirección que ya no es la suya. */
    if (!vistaVisible(id)) return;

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
  }, function () { CARGADO[id] = false; });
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
  if (leerHash(location.hash).ruta.indexOf("fichas/") === 0) conVista("fichas", fchRutear);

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
