/* Portada (oleada P): /portada, separada de la herramienta.

   No carga app.js ni toca su router. Lee los mismos datos que la plataforma
   —data/resumen.json y data/geo_min.json— y escribe cada cifra con el mismo
   formateador (formato.js): ninguna cifra está escrita a mano en la página.

   Arriba, el Perú con su relieve (portada-relieve.webp, derivado del relieve
   del atlas). Abajo, cuatro pasos con una figura fija que cambia al llegar a
   cada uno (el patrón de Pulso Energético): el texto dice la cifra, la figura
   la muestra. La figura es decorativa para un lector de pantalla
   (aria-hidden): todo lo que dice está en el texto del paso. */
(function () {
"use strict";

var NS = "http://www.w3.org/2000/svg";
var LAT0 = -9.2, KX = Math.cos(LAT0 * Math.PI / 180);   // como el atlas
/* Extensión de portada-relieve.webp (la de data/relieve.jpg). */
var RELIEVE = { url: "/portada-relieve.webp",
                x0: -82.265625, x1: -68.203125, y0: -18.646245, y1: 0.703107 };
var MES = { Ene: "enero", Feb: "febrero", Mar: "marzo", Abr: "abril", May: "mayo",
  Jun: "junio", Jul: "julio", Ago: "agosto", Set: "setiembre", Sep: "setiembre",
  Oct: "octubre", Nov: "noviembre", Dic: "diciembre" };

function cargar(n) {
  return fetch("/data/" + n + ".json").then(function (r) {
    if (!r.ok) throw new Error(n + ": HTTP " + r.status);
    return r.json();
  });
}
function el(tag, at, padre) {
  var e = document.createElementNS(NS, tag);
  for (var k in at) e.setAttribute(k, at[k]);
  if (padre) padre.appendChild(e);
  return e;
}
function slug(s) {
  return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]/g, "");
}
function txt(id, t) { var e = document.getElementById(id); if (e) e.textContent = t; }

/* Proyección equirectangular del atlas, encajada en una caja W×H. */
function proyeccion(GEO, W, H, margen) {
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  GEO.forEach(function (d) { d.r.forEach(function (a) { a.forEach(function (p) {
    var x = p[0] * KX, y = -p[1];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }); }); });
  var k = Math.min((W - 2 * margen) / (x1 - x0), (H - 2 * margen) / (y1 - y0));
  var ox = (W - k * (x1 - x0)) / 2 - k * x0, oy = (H - k * (y1 - y0)) / 2 - k * y0;
  return {
    x: function (lo) { return lo * KX * k + ox; },
    y: function (la) { return -la * k + oy; },
    k: k
  };
}
function camino(anillos, P) {
  return anillos.map(function (a) {
    return "M" + a.map(function (p) {
      return P.x(p[0]).toFixed(1) + " " + P.y(p[1]).toFixed(1); }).join("L") + "Z";
  }).join("");
}
/* Centro de un departamento: el del anillo mayor, promedio de vértices. Basta
   para ubicar una burbuja en una figura de este tamaño. */
function centro(d) {
  var a = d.r[0], sx = 0, sy = 0;
  a.forEach(function (p) { sx += p[0]; sy += p[1]; });
  return [sx / a.length, sy / a.length];
}

/* ---------------------------------------------------------------- hero -- */
function heroMapa(GEO) {
  var svg = document.getElementById("ptHeroMapa");
  var W = 420, H = 600;
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  var P = proyeccion(GEO, W, H, 10);
  var todo = GEO.map(function (d) { return camino(d.r, P); }).join("");
  var defs = el("defs", {}, svg);
  var clip = el("clipPath", { id: "ptPeru" }, defs);
  el("path", { d: todo }, clip);
  el("path", { d: todo, class: "h-tierra" }, svg);
  el("image", { href: RELIEVE.url, x: P.x(RELIEVE.x0), y: P.y(RELIEVE.y1),
    width: P.x(RELIEVE.x1) - P.x(RELIEVE.x0), height: P.y(RELIEVE.y0) - P.y(RELIEVE.y1),
    preserveAspectRatio: "none", "clip-path": "url(#ptPeru)", class: "h-relieve" }, svg);
  GEO.forEach(function (d) { el("path", { d: camino(d.r, P), class: "h-dep" }, svg); });
}

/* ------------------------------------------------------- figura fija -- */
function figura(GEO, R) {
  var svg = document.getElementById("ptFig");
  var W = 420, H = 600;
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  var P = proyeccion(GEO, W, H, 14);
  var porNombre = {};
  R.regiones.forEach(function (r) { porNombre[slug(r.n)] = r; });

  var gMapa = el("g", { class: "f-mapa" }, svg);
  GEO.forEach(function (d) {
    var r = porNombre[slug(d.n)];
    el("path", { d: camino(d.r, P), class: "f-dep" + (r && r.rank <= 5 ? " top" : "") }, gMapa);
  });

  /* Burbujas: área proporcional al SAM del departamento. */
  var gBur = el("g", { class: "f-burbujas" }, svg);
  var mx = Math.max.apply(null, R.regiones.map(function (r) { return r.sam; }));
  GEO.forEach(function (d) {
    var r = porNombre[slug(d.n)];
    if (!r) return;
    var c = centro(d);
    el("circle", { cx: P.x(c[0]), cy: P.y(c[1]), r: (4 + 30 * Math.sqrt(r.sam / mx)).toFixed(1),
      class: "f-bur" + (r.sam === mx ? " mayor" : "") }, gBur);
  });

  /* Los cinco primeros del ranking, con su número. */
  var gTop = el("g", { class: "f-top" }, svg);
  GEO.forEach(function (d) {
    var r = porNombre[slug(d.n)];
    if (!r || r.rank > 5) return;
    var c = centro(d);
    el("circle", { cx: P.x(c[0]), cy: P.y(c[1]), r: 11, class: "f-rk" }, gTop);
    var t = el("text", { x: P.x(c[0]), y: P.y(c[1]) + 4, class: "f-rkt" }, gTop);
    t.textContent = r.rank;
  });

  /* La temporada: doce barras con su valor; pico en lima, temporada en menta. */
  var gCur = el("g", { class: "f-curva" }, svg);
  var cur = R.curva, mxc = Math.max.apply(null, cur.map(function (x) { return x.pct; }));
  var top4 = cur.slice().sort(function (a, b) { return b.pct - a.pct; }).slice(0, 4)
               .map(function (x) { return x.m; });
  var bx = 24, bw = (W - 48) / cur.length, base = H - 70, alto = 300;
  el("rect", { x: 8, y: base - alto - 40, width: W - 16, height: alto + 92, rx: 10, class: "f-panel" }, gCur);
  cur.forEach(function (x, i) {
    var h = alto * x.pct / mxc, cls = x.pct === mxc ? "pico" : top4.indexOf(x.m) >= 0 ? "fuerte" : "";
    el("rect", { x: bx + i * bw + 3, y: base - h, width: bw - 6, height: h, class: "f-bar " + cls }, gCur);
    var v = el("text", { x: bx + i * bw + bw / 2, y: base - h - 6, class: "f-val " + cls }, gCur);
    v.textContent = nf(x.pct, 1);
    var m = el("text", { x: bx + i * bw + bw / 2, y: base + 16, class: "f-mes" }, gCur);
    m.textContent = x.m;
  });
}

/* --------------------------------------------------------------- textos -- */
function textos(R) {
  var k = R.kpi;
  txt("ptTam", usd(k.tam));
  txt("ptSam", usd(k.sam));
  txt("ptSamNota", Math.round(100 * k.sam / k.tam) + "% del TAM, atendible hoy");
  txt("ptCli", nf(k.clientes));
  txt("ptTer", nf(k.territorios));
  txt("ptTerNota", k.territorios_dia + " recorribles en un día");

  txt("p1t", "Un mercado de " + usd(k.tam) + " al año.");
  txt("p1p", "Es lo que gastan en fertilizante y fitosanitario los productores del " +
    "país, sobre " + nf(k.ha_cosechada / 1e6, 2) + " millones de hectáreas cosechadas a " +
    "US$ " + nf(k.gasto_ha) + " por hectárea en promedio.");

  var regs = R.regiones.slice().sort(function (a, b) { return b.sam - a.sam; });
  var cinco = regs.slice(0, 5).reduce(function (s, r) { return s + r.sam; }, 0);
  txt("p2t", usd(k.sam) + " se pueden atender hoy.");
  txt("p2p", "Es el " + Math.round(100 * k.sam / k.tam) + "% del total: los " +
    nf(k.clientes) + " productores que ya compran insumos, a " + "US$ " + nf(k.ticket) +
    " por cliente al año. Cinco departamentos —" + regs.slice(0, 5).map(function (r) {
      return r.n; }).join(", ").replace(/, ([^,]*)$/, " y $1") + "— suman el " +
    Math.round(100 * cinco / k.sam) + "%.");

  var cur = R.curva, pico = cur.reduce(function (a, b) { return b.pct > a.pct ? b : a; });
  var top4 = cur.slice().sort(function (a, b) { return b.pct - a.pct; }).slice(0, 4);
  var conc = top4.reduce(function (s, x) { return s + x.pct; }, 0);
  var orden = cur.map(function (x) { return x.m; });
  var idx = top4.map(function (x) { return orden.indexOf(x.m); }).sort(function (a, b) { return a - b; });
  var seguidos = idx.every(function (v, i) { return i === 0 || v === idx[i - 1] + 1; });
  txt("p3t", pct(conc, 0) + " de la demanda cae en cuatro meses.");
  txt("p3p", (seguidos ? "De " + MES[orden[idx[0]]] + " a " + MES[orden[idx[idx.length - 1]]]
      : "En " + idx.map(function (i) { return MES[orden[i]]; }).join(", ")) +
    ", con el pico en " + MES[pico.m] + " (" + pct(pico.pct) + " del año). El inventario " +
    "y el crédito tienen que estar listos antes, no repartidos en doce cuotas iguales.");

  var rk = R.regiones.slice().sort(function (a, b) { return a.rank - b.rank; }).slice(0, 5);
  txt("p4t", "Por dónde empezar.");
  txt("p4p", "Ordenados por atractivo —mercado, acceso, crédito y concentración de la " +
    "demanda—, encabezan " + rk.map(function (r) { return r.n; }).join(", ")
      .replace(/, ([^,]*)$/, " y $1") + ". Las " + R.regiones.length + " regiones, los " +
    nf(k.territorios) + " territorios de venta y cada empresa con RUC están en la plataforma.");
}

/* ------------------------------------------------------------- pasos -- */
function pasos() {
  var fig = document.getElementById("ptFig");
  var arts = document.querySelectorAll(".pt-paso");
  if (!window.IntersectionObserver) { fig.setAttribute("data-paso", "2"); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) {
        fig.setAttribute("data-paso", e.target.dataset.paso);
        arts.forEach(function (a) { a.classList.toggle("activo", a === e.target); });
      }
    });
  /* En escritorio manda el paso del centro de la pantalla. En el teléfono la
     figura ocupa la mitad de arriba, así que manda el que pasa por la franja
     de abajo: su tarjeta nunca tapa la figura que describe. */
  }, { rootMargin: window.matchMedia("(max-width: 860px)").matches
         ? "-55% 0px -20% 0px" : "-45% 0px -45% 0px" });
  arts.forEach(function (a) { io.observe(a); });
}

Promise.all([cargar("resumen"), cargar("geo_min")]).then(function (r) {
  var R = r[0], GEO = r[1];
  textos(R);
  heroMapa(GEO);
  figura(GEO, R);
  pasos();
}).catch(function (e) {
  console.error(e);
  document.body.classList.add("sin-datos");
});
})();
