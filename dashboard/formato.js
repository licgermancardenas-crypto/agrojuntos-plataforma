/* Formato de cifras de AgroJuntos: la única forma de escribir un número en el
   sitio (app.js) y en el atlas (mapa.html), que cargan este archivo antes que
   su propio script. Antes cada página tenía su copia y llegaron a diferir.

   es-PE, con coma de miles y punto decimal. Un dato que falta se escribe «—». */

/* ------------------------------------------------------------- formato -- */
/* Un dato que falta se escribe como raya, nunca como «NaN» ni «undefined».
   La diferencia importa: «NaN» parece un error del sitio y hace dudar de todas
   las demás cifras de la página; una raya dice lo que pasa, que ese dato no
   está. Todo formateador pasa por aquí antes de imprimir. */
var SIN_DATO = "—";
function hayDato(v) {
  if (v === null || v === undefined || v === "") return false;
  return isFinite(typeof v === "number" ? v : +v);
}
/* Un formateador por cantidad de decimales, creado una vez. toLocaleString
   con opciones arma un Intl.NumberFormat nuevo en cada llamada, y con miles
   de cifras por vista eso se notaba en el teléfono. Mismo resultado, la
   misma API por dentro. */
var NF_ES = {};
function nf(v, d) {
  if (!hayDato(v)) return SIN_DATO;
  d = d || 0;
  var f = NF_ES[d] || (NF_ES[d] = new Intl.NumberFormat("es-PE",
    { minimumFractionDigits: d, maximumFractionDigits: d }));
  return f.format(+v);
}
/* Un solo sufijo por monto, nunca dos palabras.

   «US$ 1.73 mil MM» medía quince caracteres y se partía en dos líneas en cuanto
   la celda bajaba de 180px, que es lo que mide en una pantalla de 1024 y en
   cualquier móvil. Y obligaba a comparar dos unidades distintas: el TAM en
   «mil MM» contra el SAM en «MM», que es aritmética mental gratuita.

   Ahora todo lo que pasa del millón se dice en millones. «US$ 1,734 MM» junto a
   «US$ 512.3 MM» se comparan de un vistazo, y ninguno se parte. Por encima de
   mil millones se deja el decimal: a esa escala, la décima de millón es ruido
   y son dos caracteres que hacen la diferencia entre caber y no caber. */
function usd(v) {
  if (!hayDato(v)) return SIN_DATO;
  if (v >= 1e9) return "US$ " + nf(v / 1e6) + " MM";
  if (v >= 1e6) return "US$ " + nf(v / 1e6, 1) + " MM";
  if (v >= 1e3) return "US$ " + nf(v / 1e3) + " mil";
  return "US$ " + nf(v);
}
function pct(v, d) {
  if (!hayDato(v)) return SIN_DATO;
  return nf(v, d === undefined ? 1 : d) + "%";
}
