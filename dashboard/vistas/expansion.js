/* Vista «expansion» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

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
