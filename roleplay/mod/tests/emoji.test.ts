// The three emoji of a bookend line: the offers drawn from a character's pool
// (roleplay/emoji.tsv), and the model's JSON reply checked and repaired into
// the line shown. Plan: .cc/plans/PLAN-bookend-emoji.md.
import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { MOOD, OPENER_WAIT_MS, assemble, drawOffers, parsePools } from '../hooks/register'
import type { Offers } from '../hooks/register'
import { ROLL, start, world } from './world'
import type { World } from './world'

const WOLF_POOL = ['🍎', '🍺', '🌾', '🍷', '🐾', '🌕', '🍞', '🧀', '🍖', '😏', '🥂', '🍇', '🍂', '🌙', '💰', '🎭', '🐺']

// A seeded generator, so a draw can be repeated.
function seeded(n: number): () => number {
  return () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648)
}

test('pool rows parse by universe and name; comments and short rows do not', () => {
  const p = parsePools('# a comment\nWOLVES\tFenrir\t🍎 🌾  🍷\nBAD ROW\nX\t\t🍎\n')
  expect([...p.keys()]).toEqual(['WOLVES\tFenrir'])
  expect(p.get('WOLVES\tFenrir')).toEqual(['🍎', '🌾', '🍷'])
})

test('offers: three per slot, none twice, never 🎭 or the own emoji, start mostly moods', () => {
  for (let s = 1; s <= 50; s++) {
    const o = drawOffers(WOLF_POOL, '🐺', seeded(s))
    const all = [...o.inside, ...o.end, ...o.start]
    expect(o.inside).toHaveLength(3)
    expect(o.end).toHaveLength(3)
    expect(o.start).toHaveLength(3)
    expect(new Set(all).size).toBe(9)
    expect(all).not.toContain('🎭')
    expect(all).not.toContain('🐺')
    for (const e of [...o.inside, ...o.end]) expect(WOLF_POOL).toContain(e)
    // Two moods and one from her own pool (a mood such as 😏 may be in it too).
    expect(o.start.filter(e => !MOOD.includes(e) || WOLF_POOL.includes(e)).length).toBeGreaterThanOrEqual(1)
    expect(o.start.filter(e => MOOD.includes(e)).length).toBeGreaterThanOrEqual(2)
  }
})

test('offers for a character with no pool come from the mood list', () => {
  const o = drawOffers([], '🔍', seeded(3))
  const all = [...o.inside, ...o.end, ...o.start]
  expect(new Set(all).size).toBe(9)
  for (const e of all) expect(MOOD).toContain(e)
})

const O: Offers = { inside: ['🍷', '🌾', '🍞'], end: ['🌙', '🐾', '💰'], start: ['😏', '🤔', '🍂'] }

test('a clean reply is built start, line with inside, end', () => {
  const r = assemble('{"line":"Fetch an apple<EMOJI> and we begin.","inside":"🌾","end":"🌙","start":"🍂"}', O)
  expect(r.text).toBe('🍂 Fetch an apple 🌾 and we begin. 🌙')
  expect(r.fixes).toEqual([])
})

test('a self-correction is read from its last object', () => {
  const raw = '{"line":"A <EMOJI> deal.","inside":"🍎","end":"🌙","start":"😏"} Wait, 🍎 is not offered. ' +
    'Corrected: {"line":"A <EMOJI> deal.","inside":"🍷","end":"🌙","start":"😏"}'
  const r = assemble(raw, O)
  expect(r.text).toBe('😏 A 🍷 deal. 🌙')
  expect(r.fixes).toEqual(['extra text'])
})

test('off-list picks take the first offer; stray emoji in the line are dropped', () => {
  const r = assemble('```json\n{"line":"A 🐺 deal <EMOJI>.","inside":"🐺","end":"🎭","start":"🍷"}\n```', O)
  expect(r.text).toBe('😏 A deal 🍷. 🌙')
  expect(r.fixes).toEqual(['emoji in line', 'inside off-list', 'end off-list', 'start off-list'])
})

test('a missing placeholder drops the inside emoji; two keep only the first', () => {
  expect(assemble('{"line":"No slot here.","inside":"🌾","end":"🌙","start":"😏"}', O)).toEqual({
    text: '😏 No slot here. 🌙', fixes: ['placeholder x0'],
  })
  expect(assemble('{"line":"One<EMOJI> two<EMOJI>.","inside":"🌾","end":"🌙","start":"😏"}', O).text)
    .toBe('😏 One 🌾 two. 🌙')
})

test('plain text is still a line; a broken object gives its line or nothing', () => {
  expect(assemble('"*A plain line.*"', O)).toEqual({ text: '😏 A plain line. 🌙', fixes: ['no json'] })
  expect(assemble('{"line":"Cut <EMOJI> short.","inside":"🌾","en', O).text).toBe('😏 Cut 🍷 short. 🌙')
  expect(assemble('{"inside":"🌾"', O).text).toBeNull()
  expect(assemble('', O).text).toBeNull()
})

test('emoji in `avoid` are never offered', () => {
  for (let s = 1; s <= 20; s++) {
    const o = drawOffers(WOLF_POOL, '🐺', seeded(s), ['🍎', '🌾', '😏'])
    expect([...o.inside, ...o.end, ...o.start].filter(e => ['🍎', '🌾', '😏'].includes(e))).toEqual([])
  }
})

// The offers listed at the end of an ask, by slot.
function offersIn(ask: string): Offers {
  const get = (slot: string) => (new RegExp(`^- ${slot}: (.*)$`, 'm').exec(ask)?.[1] ?? '').split(' ')
  return { inside: get('inside'), end: get('end'), start: get('start') }
}

// The model takes the first offer in each slot, so an opener's three emoji
// are known from its ask.
function firstPicks(ask: string): string {
  const o = offersIn(ask)
  return JSON.stringify({ line: 'A line <EMOJI> here.', inside: o.inside[0], end: o.end[0], start: o.start[0] })
}

// Togusa's pool is one emoji, and drawOffers puts the pool before MOOD, so
// 🔫 heads every inside offer unless it is avoided: the opener always uses
// it, and a closer that is not told to avoid it is always offered it.
const POOL = 'GHOST IN THE SHELL\tTogusa\t🔫\n'
function run(argv: readonly string[]) {
  const s = argv.join(' ')
  return { stdout: s.includes('roleplay-roll') ? ROLL : s.includes('emoji.tsv') ? POOL : '' }
}

// One turn: submit, let the opener start, end the turn.
async function turn($: Engine, w: World) {
  await start($, w)
  await $.prompt.submit({ text: 'please fix the queue', origin: { kind: 'composer' }, wait: false })
  await w.clock.settle()
  await $.turn.complete({ answer: 'Fixed it.', durationMs: 10, isAborted: false, turnId: 't-20', reason: 'answer' })
  await w.clock.settle()
}

const closerAsk = (w: World) => w.asks.find(a => a.includes('CLOSER'))

// The closer's offers hold none of the opener's three picks.
function expectAvoided(w: World) {
  const o = offersIn(w.asks.find(a => a.includes('OPENER'))!)
  expect(o.inside[0]).toBe('🔫')
  const used = [o.inside[0], o.end[0], o.start[0]]
  const c = offersIn(closerAsk(w)!)
  expect([...c.inside, ...c.end, ...c.start].filter(e => used.includes(e))).toEqual([])
  expect(c.inside).toHaveLength(3)
}

test("a turn's closer is not offered the emoji its opener used", async ($, on) => {
  const w = world($, on, { run, answer: firstPicks })
  await turn($, w)
  expectAvoided(w)
})

test('a turn that ends before its opener is written: the closer waits, then avoids', async ($, on) => {
  const w: World = world($, on, {
    run,
    answer: async ask => {
      if (ask.includes('OPENER')) await w.clock.sleep(3000)
      return firstPicks(ask)
    },
  })
  await turn($, w)
  expect(closerAsk(w)).toBeUndefined()
  await w.clock.advance(3000)
  expectAvoided(w)
})

test('an opener that fails does not hold up the closer', async ($, on) => {
  const w = world($, on, { run, answer: ask => (ask.includes('OPENER') ? '' : firstPicks(ask)) })
  await turn($, w)
  expect(closerAsk(w)).toBeDefined()
})

test('a closer waits for a slow opener at most OPENER_WAIT_MS', async ($, on) => {
  const w: World = world($, on, {
    run,
    answer: async ask => {
      if (ask.includes('OPENER')) await w.clock.sleep(OPENER_WAIT_MS + 20_000)
      return firstPicks(ask)
    },
  })
  await turn($, w)
  await w.clock.advance(OPENER_WAIT_MS - 1)
  expect(closerAsk(w)).toBeUndefined()
  await w.clock.advance(1)
  expect(closerAsk(w)).toBeDefined()
  await w.clock.advance(20_000)
})
