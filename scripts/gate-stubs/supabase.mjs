// 가짜 DB. globalThis.__gate.db[표 이름] 배열을 읽고 쓴다. 쓰기는 globalThis.__gate.writes에도 적는다.
//   점이 든 컬럼(다른 표를 건 조건)은 무시한다. or(...)는 무시한다(선점 조건은 이 게이트의 관심이 아니다).
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
class Q {
  constructor(table) { this.t = table; this.f = []; this.op = 'select'; this.opts = {}; this.ord = null; this.lim = null; this.one = false; this.returning = false; this.vals = null }
  rows() { const g = globalThis.__gate; if (!g.db[this.t]) g.db[this.t] = []; return g.db[this.t] }
  select(_cols, opts) { if (this.op === 'select') this.opts = opts || {}; else this.returning = true; return this }
  insert(v) { this.op = 'insert'; this.vals = v; return this }
  update(v) { this.op = 'update'; this.vals = v; return this }
  delete() { this.op = 'delete'; return this }
  _add(fn, col) { if (!String(col).includes('.')) this.f.push(fn); return this }
  eq(c, v) { return this._add(r => r[c] === v, c) }
  neq(c, v) { return this._add(r => r[c] !== v, c) }
  in(c, vs) { return this._add(r => vs.includes(r[c]), c) }
  is(c, v) { return this._add(r => (v === null ? r[c] == null : r[c] === v), c) }
  not(c, op, v) { return this._add(r => (op === 'is' && v === null ? r[c] != null : true), c) }
  lt(c, v) { return this._add(r => r[c] != null && r[c] < v, c) }
  lte(c, v) { return this._add(r => r[c] != null && r[c] <= v, c) }
  gt(c, v) { return this._add(r => r[c] != null && r[c] > v, c) }
  gte(c, v) { return this._add(r => r[c] != null && r[c] >= v, c) }
  like() { return this }
  or() { return this }
  order(c, o) { this.ord = [c, !(o && o.ascending === false)]; return this }
  limit(n) { this.lim = n; return this }
  range() { return this }
  maybeSingle() { this.one = true; return this }
  single() { this.one = true; return this }
  run() {
    const g = globalThis.__gate
    // step701: grade_sweeps 표는 "표 없음"과 기본 키(minute) 충돌을 흉내 낸다
    if (this.op === 'insert' && this.t === 'grade_sweeps') {
      if (g.noSweepTable) return { data: null, error: { code: '42P01', message: 'relation "grade_sweeps" does not exist' } }
      if (this.rows().some(r => r.minute === this.vals.minute)) return { data: null, error: { code: '23505', message: 'duplicate key' } }
    }
    if (this.op === 'insert') {
      const list = Array.isArray(this.vals) ? this.vals : [this.vals]
      // step707: 제출 행은 DB처럼 id·저장 시각을 채우고, 같은 시도 번호(submit_key)는 한 번만 받는다
      if (this.t === 'submissions') {
        if (list.some(v => v.submit_key && this.rows().some(r => r.submit_key === v.submit_key))) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "submissions_submit_key_uniq"' } }
        for (const v of list) { if (!v.id) v.id = `new-${++g.seq || (g.seq = 1)}`; if (!v.created_at) v.created_at = new Date(g.nowMs || Date.now()).toISOString(); if (v.deleted_at === undefined) v.deleted_at = null }
      }
      this.rows().push(...list); g.writes.push({ table: this.t, op: 'insert', rows: list })
      const out = list.map(r => ({ ...r }))
      return { data: this.returning ? (this.one ? out[0] : out) : null, error: null }
    }
    let rows = this.rows().filter(r => this.f.every(fn => fn(r)))
    if (this.op === 'update') { rows.forEach(r => Object.assign(r, this.vals)); g.writes.push({ table: this.t, op: 'update', vals: this.vals, n: rows.length, ids: rows.map(r => r.id) }); return { data: this.returning ? rows.map(r => ({ ...r })) : null, error: null } }
    if (this.op === 'delete') { const all = this.rows(); const ids = rows.map(r => r.id); for (const r of rows) all.splice(all.indexOf(r), 1); g.writes.push({ table: this.t, op: 'delete', n: rows.length, ids }); return { data: null, error: null } }
    if (this.ord) { const [c, asc] = this.ord; rows = [...rows].sort((a, b) => (asc ? cmp(a[c], b[c]) : cmp(b[c], a[c]))) }
    if (this.opts.head) return { data: null, count: rows.length, error: null }
    if (this.lim != null) rows = rows.slice(0, this.lim)
    const out = rows.map(r => ({ ...r }))
    return this.one ? { data: out[0] || null, error: null } : { data: out, count: out.length, error: null }
  }
  then(res, rej) { try { res(this.run()) } catch (e) { rej(e) } }
}
export function createClient() {
  return {
    auth: { async getUser(token) { const id = globalThis.__gate.tokens[token]; return id ? { data: { user: { id } }, error: null } : { data: { user: null }, error: { message: 'invalid' } } } },
    from: (t) => new Q(t),
    rpc: async () => ({ data: null, error: null }),
  }
}
