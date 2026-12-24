// Puts the plain source files into one HTML page. Nothing is minified or bundled.
const fs = require('fs'), path = require('path');
let html = fs.readFileSync(path.join(__dirname, 'src/index.template.html'), 'utf8');
html = html.replace(/<script src="([\w.]+)"><\/script>/g, (m, f) => {
  const src = fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
  if (src.includes('</script')) throw new Error(f + ' contains a closing script tag');
  return '<script>\n' + src.trimEnd() + '\n</script>';
});
fs.writeFileSync(path.join(__dirname, 'index.html'), html);      // the page GitHub Pages serves
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
