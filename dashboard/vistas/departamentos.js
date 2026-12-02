/* Vista «departamentos» de AgroJuntos. La baja app.js la primera vez que se abre la
   vista (ver necesitarVista); usa las funciones y el estado comunes de
   app.js, que siempre está cargado antes. Generado al partir app.js: se edita
   aquí, y scripts/verificar_vistas.py comprueba que no use nada de otra vista. */
"use strict";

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
