// Salvataggio punteggi su GitHub. Il token resta solo sul telefono master e va solo ad api.github.com.
const b64 = s => { let o = ''; for (const b of new TextEncoder().encode(s)) o += String.fromCharCode(b); return btoa(o); };
const head = c => ({ Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
const url = (c, p = '') => `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}${p}`;
const why = s => ({ 401: 'token non valido o scaduto', 403: 'il token non ha il permesso di scrittura (Contents: Read and write)', 404: 'repo non trovata, oppure il token non può vederla', 409: 'conflitto: riprova', 422: 'richiesta rifiutata: controlla il nome del ramo' }[s] || 'errore GitHub ' + s);

export async function prova(c) {
  const r = await fetch(url(c), { headers: head(c) }); if (!r.ok) throw new Error(why(r.status));
  const j = await r.json(); if (j.permissions && !j.permissions.push) throw new Error(why(403));
  return j.private ? 'repo privata' : 'repo pubblica: i nomi dei giocatori saranno visibili a tutti';
}
async function put(c, path, text, msg) {
  for (let i = 0; ; i++) {
    const q = c.branch ? '?ref=' + encodeURIComponent(c.branch) : '';
    const g = await fetch(url(c, '/contents/' + path + q), { headers: head(c), cache: 'no-store' });
    if (!g.ok && g.status !== 404) throw new Error(why(g.status));
    const sha = g.ok ? (await g.json()).sha : undefined;
    const r = await fetch(url(c, '/contents/' + path), { method: 'PUT', headers: head(c), body: JSON.stringify({ message: msg, content: b64(text), sha, branch: c.branch || undefined }) });
    if (r.ok) return; if (r.status !== 409 || i) throw new Error(why(r.status));
  }
}
const cell = s => String(s).replace(/[|\\`<>\[\]]/g, ' ').replace(/\s+/g, ' ');
export async function salva(c, s) {
  const rows = [...s.giocatori].sort((a, b) => b.punti - a.punti);
  const md = `# Il Grugno: serata del ${s.data}\n\n| # | Giocatore | Punti | Vittorie |\n|---|---|---|---|\n` +
    rows.map((p, i) => `| ${i + 1} | ${cell(p.nome)} | ${p.punti} | ${p.vittorie} |`).join('\n') +
    `\n\n## Partite\n\n` + s.partite.map((g, i) => `${i + 1}. **${g.gioco}**: ` + g.classifica.map(x => `${cell(x.nome)} ${x.punteggio}`).join(', ')).join('\n') + '\n';
  await put(c, `punteggi/${s.id}.json`, JSON.stringify(s, null, 2), `Punteggi ${s.id}: ${s.partite.length} partite`);
  await put(c, `punteggi/${s.id}.md`, md, `Classifica ${s.id}`);
}
