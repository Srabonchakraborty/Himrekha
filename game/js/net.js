// Live play over the page's room (presence only, so invited guests can take part) and saves in its database.
const CODE = 'abcdefghjkmnpqrstuvwxyz23456789';
export const newCode = () => [...Array(4)].map(() => CODE[Math.random() * CODE.length | 0]).join('');
const str = (s, n) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, n) : '';
const num = (x, a, b, d = 0) => typeof x === 'number' && isFinite(x) ? Math.min(b, Math.max(a, x)) : d;
export class Net {
  constructor(on) { this.on = on; this.me = {}; this.list = []; this.seen = new Set; this.ok = false; this.state = 'connecting'; this.friends = []; this.players = {}; this.cn = 0; this.ch = []; this.iv = []; }
  async start() {
    const use = n => self.claude?.use ? self.claude.use(n).catch(() => null) : Promise.resolve(null); const T = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
    const [user, db] = await Promise.all([T(use('user'), 20000), T(use('db'), 20000)]); this.user = user; this.uid = user ? await user.id().catch(() => null) : null; this.db = db; if (db && this.uid) this.store(); else this.on('save', null);
    const room = this.room = await use('room'); if (!room) { this.state = 'off'; this.on('net'); return; } const dead = () => { this.ok = false; this.state = 'off'; this.list = []; this.on('net'); }; room.onConnection(c => { this.ok = c; this.state = c ? 'on' : 'connecting'; this.on('net'); }, dead); room.onPeers(c => this.peers(c.peers), dead); this.push();
  }
  set(p) { Object.assign(this.me, p); this.push(); }
  push() { this.room?.presence(this.me).catch(() => { }); }
  peers(L) {
    this.list = L.filter(p => p.kind === 'viewer').map(p => { const d = p.presence || {}; return { peer: p.peer, by: p.by, me: p.sameTab, name: str(d.n, 18) || 'Skier', lv: num(d.lv, 1, 99, 1) | 0, look: d.lk && typeof d.lk === 'object' ? d.lk : {}, pet: str(d.pt, 12), st: str(d.st, 8), py: str(d.py, 6), ld: !!d.ld, md: str(d.md, 6), mp: str(d.mp, 12), rc: d.rc && typeof d.rc === 'object' ? { id: str(d.rc.id, 12), md: str(d.rc.md, 6), mp: str(d.rc.mp, 12) } : null, p: Array.isArray(d.p) ? d.p : null, ch: Array.isArray(d.ch) ? d.ch : [], iv: Array.isArray(d.iv) ? d.iv : [], v: !!d.n }; }).filter(p => p.me || p.v);
    const self = this.list.find(p => p.me); if (self) this.peer = self.peer;
    for (const p of this.list) { if (p.me) continue; for (const c of p.ch.slice(-4)) { if (!c) continue; const k = p.peer + ':' + num(c.i, 0, 1e9); if (this.seen.has(k)) continue; this.seen.add(k); const s = c.s === 'p' ? 'p' : 'w'; if (s === 'p' && p.py !== this.me.py) continue; const x = str(c.x, 140); if (x && num(c.t, 0, 9e15) > Date.now() - 180000) this.on('chat', { who: p.name, x, s }); } for (const v of p.iv.slice(-3)) { if (!v || v.to !== this.peer) continue; const k = 'iv' + p.peer + str(v.k, 10); if (this.seen.has(k)) continue; this.seen.add(k); this.on('invite', { from: p.name, code: str(v.c, 6) }); } }
    const lead = this.leader(); if (lead && !lead.me && lead.rc?.id && lead.rc.id !== this.rcSeen) { const first = this.rcSeen === undefined; this.rcSeen = lead.rc.id; if (!first || lead.st === 'count' || lead.st === 'load' || lead.st === 'ready') this.on('start', { md: lead.rc.md, mp: lead.rc.mp }); } else if (this.rcSeen === undefined && this.me.py) this.rcSeen = lead?.rc?.id || ''; this.on('peers');
  }
  party() { return this.me.py ? this.list.filter(p => p.py === this.me.py).sort((a, b) => a.peer < b.peer ? -1 : 1) : []; }
  leader() { const p = this.party(); return p.find(x => x.ld) || p[0]; }
  get isLead() { const l = this.leader(); return !l || l.me; }
  join(code) { code = (code || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6); if (code.length < 4) return false; const has = this.list.some(p => !p.me && p.py === code); this.rcSeen = undefined; this.set({ py: code, ld: !has, rc: null }); return true; }
  open() { if (!this.me.py) { this.rcSeen = undefined; this.set({ py: newCode(), ld: true }); } return this.me.py; }
  leave() { this.set({ py: null, ld: null, rc: null }); }
  invite(peer) { const c = this.open(); this.iv = [...this.iv, { to: peer, c, k: Date.now().toString(36) }].slice(-4); this.set({ iv: this.iv }); }
  say(x, s) { x = str(x, 140).trim(); if (!x) return; this.ch = [...this.ch, { i: ++this.cn + (this.base ||= (Math.random() * 1e6 | 0) * 100), s, x, t: Date.now() }].slice(-4); this.set({ ch: this.ch }); this.on('chat', { who: 'You', x, s, me: 1 }); }
  go(md, mp) { const id = Math.random().toString(36).slice(2, 10); this.rcSeen = id; this.set({ rc: { id, md, mp } }); }
  ride(r, clock) { const f = (x, k = 100) => Math.round(x * k) / k; this.set({ p: [f(r.p.x), f(r.p.y), f(r.p.z), f(r.v.x), f(r.v.y), f(r.v.z), f(r.h), f(r.lean), f(r.tk, 10), f(r.bk, 10), r.air ? 1 : 0, r.crash > 0 ? 1 : 0, f(r.flip), f(r.spin), r.gi, r.miss, r.done ? f(r.tot) : 0, r.pts | 0, r.push > .5 ? 1 : 0, ++this.sq || (this.sq = 1)] }); }
  ghost(peer) { const p = this.list.find(x => x.peer === peer); if (!p?.p || p.p.length < 20) return null; const a = p.p.map(x => num(x, -1e5, 1e5)); return { x: a[0], y: a[1], z: a[2], vx: a[3], vy: a[4], vz: a[5], h: a[6], l: a[7], k: a[8], b: a[9], a: a[10] ? 1 : 0, c: a[11], fl: a[12], sp: a[13], gi: a[14] | 0, m: a[15] | 0, d: a[16], pt: a[17] | 0, pu: a[18], t0: a[19] }; }
  // ---- database
  async store() { const d = this.db, id = this.uid; this.sdoc = d.doc(`data/users/${id}/save`); this.pdoc = d.doc(`players/${id}`); const s = await this.sdoc.get().catch(() => null); this.on('save', s?.exists ? s.data() : null); d.collection('players').limit(200).onSnapshot(q => { this.players = {}; q.docs.forEach(x => { const v = x.data(); this.players[x.id] = { id: x.id, name: str(v.n, 18) || 'Skier', lv: num(v.lv, 1, 99, 1) | 0, bt: v.bt && typeof v.bt === 'object' ? v.bt : {}, fr: Array.isArray(v.fr) ? v.fr : [], pf: v.pf && typeof v.pf === 'object' ? v.pf : null, f: typeof v.f === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.f) && v.f.length < 40000 ? v.f : null }; }); this.on('players'); this.dms(); }, () => { }); }
  async write(k, doc, data) { if (!doc) return; const w = this.w ||= {}; w[k] ||= { busy: 0 }; const q = w[k]; q.next = data; if (q.busy) return; q.busy = 1; while (q.next) { const x = q.next; q.next = null; await doc.set(x).catch(e => { if (e?.code === 'invalid_argument' || e?.code === 'quota_exceeded') q.dead = 1; }); if (q.dead) break; } q.busy = 0; }
  save(s) { this.write('s', this.sdoc, s); } publish(p) { this.write('p', this.pdoc, p); }
  dms() { const d = this.db, me = this.uid; if (!d || !me) return; for (const f of this.friends) { if ((this.dsub ||= {})[f]) continue; this.dsub[f] = 1; const take = (k, s) => { ((this.dm ||= {})[f] ||= {})[k] = (s.exists && Array.isArray(s.data().m) ? s.data().m : []).slice(-30).map(m => ({ t: num(m?.t, 0, 9e15), x: str(m?.x, 300) })); this.on('dm', { f, new: k === 'in' }); }; d.doc(`dm/${f}/to/${me}`).onSnapshot(s => take('in', s), () => { }); d.doc(`dm/${me}/to/${f}`).onSnapshot(s => take('out', s), () => { }); } }
  tell(f, x) { x = str(x, 300).trim(); if (!x || !this.db) return; const o = ((this.dm ||= {})[f] ||= {}); o.out = [...(o.out || []), { t: Date.now(), x }].slice(-30); this.write('d' + f, this.db.doc(`dm/${this.uid}/to/${f}`), { m: o.out }); this.on('dm', { f }); }
  thread(f) { const o = this.dm?.[f] || {}; return [...(o.in || []).map(m => ({ ...m, me: 0 })), ...(o.out || []).map(m => ({ ...m, me: 1 }))].sort((a, b) => a.t - b.t); }
}
