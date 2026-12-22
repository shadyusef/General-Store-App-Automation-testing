// Works out the expected cart total from the catalogue in data/products.json.
// Input (env): NAMES = JSON array of regex-escaped product names (from output.cartRegex.* / output.productsRegex.*)
// Output: output.cartTotal = {
//   value:         number, e.g. 280.97
//   numberRegex:   matches the amount whatever the currency formatting, e.g. "$ 280.97" or "$280.970"
//   expectedRegex: matches only the agreed format, e.g. "$280.97"
// }
var names = JSON.parse(NAMES);
var escaped = output.productsRegex.catalogue;
var raw = output.products.catalogue;
var cents = 0;
for (var i = 0; i < names.length; i++) {
  var idx = -1;
  for (var j = 0; j < escaped.length; j++) {
    if (escaped[j].name === names[i]) { idx = j; break; }
  }
  if (idx < 0) throw new Error('Product not in data/products.json catalogue: ' + names[i]);
  cents += Math.round(parseFloat(raw[idx].price.replace(/[^0-9.]/g, '')) * 100);
}
var value = cents / 100;
var plain = String(value);
var hasDecimals = plain.indexOf('.') >= 0;
output.cartTotal = {
  value: value,
  numberRegex: '[^0-9]*' + plain.replace('.', '\\.') + (hasDecimals ? '0*' : '(\\.0+)?'),
  expectedRegex: output.cartRegex.currencySymbol + value.toFixed(2).replace('.', '\\.')
};
