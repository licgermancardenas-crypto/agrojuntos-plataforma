/* Vista «metodo» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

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
