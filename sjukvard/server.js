const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const KOD = process.env.KOD || 'byt-mig';          // personalkod
const DATA = path.join(__dirname, 'data.json');
let db = { senaste: 0, ko: [], aktuell: null };
try { db = JSON.parse(fs.readFileSync(DATA)); } catch {}
const klienter = new Set();
const publikt = () => ({ aktuell: db.aktuell?.nummer ?? null, nasta: db.ko[0]?.nummer ?? null, vantar: db.ko.length });
const sand = res => res.write(`data: ${JSON.stringify(publikt())}\n\n`);
const spara = () => { fs.writeFileSync(DATA, JSON.stringify(db, null, 2)); klienter.forEach(sand); };
setInterval(() => klienter.forEach(r => r.write(': ping\n\n')), 25000);

const sidor = { '/sjukskoterska': 'sjukskoterska.html', '/sjuksköterska': 'sjukskoterska.html',
  '/lakare': 'lakare.html', '/läkare': 'lakare.html', '/view': 'view.html', '/': 'index.html', '/app.css': 'app.css' };

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  let p; try { p = decodeURIComponent(url).replace(/(.)\/$/, '$1'); } catch { p = url; }
  const json = (kod, obj) => { res.writeHead(kod, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

  if (p === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    klienter.add(res); sand(res);
    return req.on('close', () => klienter.delete(res));
  }
  if (p.startsWith('/api/')) {
    if (req.headers['x-kod'] !== encodeURIComponent(KOD)) return json(401, { fel: 'Fel personalkod' });
    let body = '';
    req.on('data', d => { body += d; if (body.length > 10000) req.destroy(); });
    return req.on('end', () => {
      if (req.method === 'GET' && p === '/api/status') return json(200, db);
      if (req.method !== 'POST') return json(404, {});
      let b = {}; try { b = JSON.parse(body || '{}') || {}; } catch { return json(400, { fel: 'Ogiltig data' }); }
      if (p === '/api/patient') {
        const t = k => String(b[k] || '').slice(0, 1000).trim();
        if (!t('namn')) return json(400, { fel: 'Namn saknas' });
        db.ko.push({ nummer: ++db.senaste, namn: t('namn'), prio: t('prio'), besvar: t('besvar'), anteckning: t('anteckning') });
      } else if (p === '/api/nasta') {
        if (!db.ko.length) return json(409, { fel: 'Ingen väntar' });
        db.aktuell = db.ko.shift();
      } else if (p === '/api/nollstall') db = { senaste: 0, ko: [], aktuell: null };
      else return json(404, {});
      spara(); json(200, db);
    });
  }
  const fil = Object.hasOwn(sidor, p) && sidor[p];
  if (!fil) { res.writeHead(404); return res.end('Sidan finns inte'); }
  res.writeHead(200, { 'Content-Type': (fil.endsWith('css') ? 'text/css' : 'text/html') + '; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'public', fil)).pipe(res);
}).listen(PORT, () => console.log(`Kör på http://localhost:${PORT}  (personalkod: ${KOD})`));
