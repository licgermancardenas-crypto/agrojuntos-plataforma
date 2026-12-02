/* Mapa multicapa del Perú (oleada M): MapLibre GL sobre tiles/peru.pmtiles.

   Lo baja app.js recién cuando el mapa está por entrar en pantalla y el
   navegador está ocioso: MapLibre pesa ~1 MB y no tiene por qué competir con
   las cifras de la portada. Sin servidor de teselas ni mapa base de terceros:
   todas las capas salen del archivo PMTiles del sitio, que se lee por pedidos
   de rango. Las fuentes y licencias están en docs/mapa-fuentes.md.

   montarMapaCapas(caja, opciones) -> Promise
     caja      el contenedor (ya con su alto reservado)
     opciones  { capas: {sam, departamentos, provincias, hex, vial},  // visibles
                 detalle(props) -> texto del recuadro al pasar }
   Devuelve { capa(nombre, visible), tema() }. */
(function (global) {
"use strict";

var BASE = "/vendor/";
var cargando = null;

function script(src) {
  return new Promise(function (ok, mal) {
    var s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = function () { mal(new Error(src + " no llegó")); };
    document.head.appendChild(s);
  });
}
function hoja(href) {
  var l = document.createElement("link");
  l.rel = "stylesheet"; l.href = href;
  document.head.appendChild(l);
}
function librerias() {
  if (!cargando) {
    hoja(BASE + "maplibre-gl.css");
    cargando = Promise.all([script(BASE + "maplibre-gl.js"), script(BASE + "pmtiles.js")])
      .then(function () {
        var proto = new global.pmtiles.Protocol();
        global.maplibregl.addProtocol("pmtiles", proto.tile);
      });
  }
  return cargando;
}

function webgl() {
  try {
    var c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) { return false; }
}

function tok(n) {
  return getComputedStyle(document.documentElement).getPropertyValue(n).trim();
}

/* Colores de cada capa, leídos de los tokens: cambian con el tema. */
function pintura() {
  return {
    fondo: tok("--surf"), tierra: tok("--surf3"), borde: tok("--line"),
    tinta: tok("--muted"), menta: tok("--forest"), lima: tok("--lima"),
    vial: tok("--brass"), tenue: tok("--faint")
  };
}

function estilo(P, vis) {
  function v(n) { return vis[n] ? "visible" : "none"; }
  return {
    version: 8,
    sources: {
      peru: { type: "vector", url: "pmtiles://" + location.origin + "/tiles/peru.pmtiles" }
    },
    layers: [
      { id: "fondo", type: "background", paint: { "background-color": P.fondo } },
      { id: "dep-relleno", type: "fill", source: "peru", "source-layer": "departamentos",
        layout: { visibility: v("departamentos") },
        paint: { "fill-color": P.tierra } },
      { id: "hex", type: "fill", source: "peru", "source-layer": "hex",
        layout: { visibility: v("hex") },
        paint: { "fill-color": P.menta,
                 /* `sam` de la celda en miles de US$ (máximo ~4,300). */
                 "fill-opacity": ["interpolate", ["linear"], ["sqrt", ["get", "sam"]],
                                  0, 0.06, 66, 0.9] } },
      { id: "prov-linea", type: "line", source: "peru", "source-layer": "provincias",
        layout: { visibility: v("provincias") },
        paint: { "line-color": P.tenue, "line-width": 0.5, "line-opacity": 0.8 } },
      { id: "dep-linea", type: "line", source: "peru", "source-layer": "departamentos",
        layout: { visibility: v("departamentos") },
        paint: { "line-color": P.borde, "line-width": 1 } },
      { id: "vial", type: "line", source: "peru", "source-layer": "vial",
        layout: { visibility: v("vial"), "line-cap": "round", "line-join": "round" },
        paint: { "line-color": P.vial,
                 "line-width": ["match", ["get", "nivel"], 1, 1.4, 2, 0.8, 0.5],
                 "line-opacity": 0.5 } },
      /* Burbujas: el área (no el radio) proporcional al SAM. La mayor va en
         lima, que es lo clave; el resto en menta. */
      { id: "sam", type: "circle", source: "peru", "source-layer": "sam",
        layout: { visibility: v("sam") },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"],
            4, ["max", 2.5, ["*", 0.0022, ["sqrt", ["get", "sam"]]]],
            8, ["max", 4, ["*", 0.0080, ["sqrt", ["get", "sam"]]]]],
          "circle-color": ["case", ["==", ["get", "rank"], 1], P.lima, P.menta],
          "circle-opacity": 0.55,
          "circle-stroke-color": ["case", ["==", ["get", "rank"], 1], P.lima, P.menta],
          "circle-stroke-width": 1.2 } }
    ]
  };
}

var NOMBRE_CAPA = { sam: ["sam"], departamentos: ["dep-relleno", "dep-linea"],
                    provincias: ["prov-linea"], hex: ["hex"], vial: ["vial"] };

function montarMapaCapas(caja, opc) {
  opc = opc || {};
  if (!webgl()) return Promise.reject(new Error("sin WebGL"));
  return librerias().then(function () {
    var ml = global.maplibregl;
    var vis = opc.capas || { sam: true, departamentos: true, vial: true };
    var map = new ml.Map({
      container: caja, style: estilo(pintura(), vis),
      bounds: [[-81.4, -18.4], [-68.6, -0.0]], fitBoundsOptions: { padding: 12 },
      minZoom: 2.5, maxZoom: 10, attributionControl: false,
      /* En una página que se recorre con la rueda, el mapa no se adueña del
         desplazamiento: con Ctrl (o dos dedos) se acerca. */
      cooperativeGestures: true, dragRotate: false, pitchWithRotate: false,
      locale: { "CooperativeGesturesHandler.WindowsHelpText": "Ctrl + rueda para acercar",
                "CooperativeGesturesHandler.MacHelpText": "⌘ + rueda para acercar",
                "CooperativeGesturesHandler.MobileHelpText": "Dos dedos para mover el mapa",
                "NavigationControl.ZoomIn": "Acercar", "NavigationControl.ZoomOut": "Alejar" }
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new ml.NavigationControl({ showCompass: false }), "top-left");
    map.addControl(new ml.AttributionControl({ compact: true, customAttribution:
      "Límites: geoBoundaries (IGN, OCHA), CC BY 3.0 IGO · Vías: © OpenStreetMap, ODbL" }),
      "bottom-right");

    var tip = document.createElement("div");
    tip.className = "mc-tip"; tip.hidden = true;
    caja.appendChild(tip);
    map.on("mousemove", "sam", function (e) {
      var f = e.features && e.features[0];
      if (!f || !opc.detalle) return;
      map.getCanvas().style.cursor = "pointer";
      tip.innerHTML = opc.detalle(f.properties);
      tip.hidden = false;
      tip.style.left = e.point.x + 12 + "px"; tip.style.top = e.point.y + 12 + "px";
    });
    map.on("mouseleave", "sam", function () {
      map.getCanvas().style.cursor = ""; tip.hidden = true;
    });

    return new Promise(function (ok) {
      map.on("load", function () {
        /* La atribución compacta arranca desplegada y tapa medio mapa en una
           tarjeta: se pliega al cargar y queda el botón (i) que la abre. */
        var at = caja.querySelector(".maplibregl-ctrl-attrib");
        if (at) at.classList.remove("maplibregl-compact-show");
        ok({
          map: map,
          capa: function (n, visible) {
            vis[n] = visible;
            (NOMBRE_CAPA[n] || []).forEach(function (id) {
              map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
            });
          },
          /* El tema cambió: se vuelve a armar el estilo con los tokens nuevos. */
          tema: function () { map.setStyle(estilo(pintura(), vis)); }
        });
      });
    });
  });
}

global.montarMapaCapas = montarMapaCapas;
})(window);
