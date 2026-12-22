// Управление аккаунтами из консоли сервера. Примеры:
//   sudo node /opt/last-gates/server/admin.js list
//   sudo node /opt/last-gates/server/admin.js reset <ник>     — выдать временный пароль (все входы сбрасываются)
//   sudo node /opt/last-gates/server/admin.js errors          — последние ошибки с устройств, сгруппированные
'use strict';
const path = require('node:path'), fs = require('node:fs'), crypto = require('node:crypto');
const DATA = process.env.DATA_DIR || '/var/lib/last-gates';
const [, , cmd, arg] = process.argv;
if (cmd === 'errors') {
  const m = new Map();
  ['errors.log.1', 'errors.log'].forEach(f => { let t = ''; try { t = fs.readFileSync(path.join(DATA, f), 'utf8'); } catch (e) { return; }
    t.split('\n').forEach(l => { let o; try { o = JSON.parse(l); } catch (e) { return; } const k = o.v + ' | ' + o.m, r = m.get(k) || { n: 0, last: '', st: '', sc: new Set() }; r.n += o.n || 1; r.last = o.at; r.st = o.st || r.st; r.sc.add(o.sc); m.set(k, r); }); });
  const a = [...m].sort((x, y) => y[1].n - x[1].n).slice(0, 25);
  if (!a.length) console.log('Ошибок с устройств нет');
  a.forEach(([k, r]) => console.log('× ' + r.n + '  ' + k + '\n     последняя: ' + r.last + ', экран: ' + [...r.sc].join(', ') + (r.st ? '\n     ' + r.st.split('\n').slice(0, 3).join('\n     ') : '')));
  process.exit(0);
}
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(path.join(DATA, 'lastgates.sqlite'));
db.exec('PRAGMA busy_timeout=5000');
if (cmd === 'list') {
  const rows = db.prepare('SELECT u.id, u.nick, u.created, c.race, c.lvl, c.saved FROM users u LEFT JOIN chars2 c ON c.uid=u.id AND c.slot=u.cur ORDER BY u.id').all();
  console.table(rows.map(r => ({ id: r.id, ник: r.nick, создан: new Date(r.created).toISOString().slice(0, 10), герой: r.race ? r.race + ' ур.' + r.lvl : '—', сохранён: r.saved ? new Date(r.saved).toISOString().slice(0, 16).replace('T', ' ') : '—' })));
} else if (cmd === 'reset' && arg) {
  const u = db.prepare('SELECT id, nick FROM users WHERE nkey=?').get(arg.trim().toLowerCase());
  if (!u) { console.error('Игрок «' + arg + '» не найден. Список: admin.js list'); process.exit(1); }
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789'; let p = ''; for (let i = 0; i < 10; i++) p += abc[crypto.randomInt(abc.length)];
  const salt = crypto.randomBytes(16).toString('hex');
  db.prepare('UPDATE users SET salt=?, hash=? WHERE id=?').run(salt, crypto.scryptSync(p, salt, 64).toString('hex'), u.id);
  db.prepare('DELETE FROM sessions WHERE uid=?').run(u.id);
  console.log('Временный пароль для «' + u.nick + '»: ' + p + '\nПередайте его игроку: сменить пароль можно в игре, в Ратуше → Настройки.');
} else {
  console.log('Команды: list | reset <ник> | errors');
}
