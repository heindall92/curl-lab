// Utilidad para las pruebas: crea una terminal simulada (bash + curl + Dojo).
const E = require('../gen/sim/engine.js');
const S = require('../gen/sim/server.js');
function mk(env) {
  const server = new S.DojoServer();
  const sh = new E.Shell({ server, fs: new E.FS({}), env: Object.assign({ U: 'http://127.0.0.1:8080' }, env || {}) });
  sh.runText = function (line) {
    const r = sh.run(line);
    return { text: r.out.map(s => s.text).join(''), stdout: r.out.filter(s => s.fd === 1).map(s => s.text).join(''), stderr: r.out.filter(s => s.fd === 2).map(s => s.text).join(''), exit: r.exit, transfers: r.transfers, out: r.out, error: r.error };
  };
  return sh;
}
module.exports = { mk, E, S };
