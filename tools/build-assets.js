// Gera assets/assets.js com as logos embutidas em base64.
// Necessário porque, abrindo index.html via file://, imagens locais "contaminam"
// o canvas e impedem a exportação PNG. Rode: node tools/build-assets.js
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'assets', 'logos');
const map = {
  logoWhite: 'marca_30_anos_inf_horizontal_branco.png',
  logoColor: 'marca_30_anos_inf_horizontal_colorida.png',
  logoBlack: 'marca_30_anos_inf_horizontal_preto_branca.png'
};
const base = { footerNoticia: 'rodape-noticia.png' }; // recortado de exemplos/template.png
const out = {};
for (const [key, file] of Object.entries(map)) {
  out[key] = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, file)).toString('base64');
}
for (const [key, file] of Object.entries(base)) {
  out[key] = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '..', 'assets', 'base', file)).toString('base64');
}
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'assets.js'), 'window.ASSETS = ' + JSON.stringify(out) + ';\n');
console.log('assets/assets.js gerado');
