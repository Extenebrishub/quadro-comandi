import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { leggiInstallate, leggiManifesto, statoInParole } from './elenco'
import { leggiInterruttori } from './interruttore'

// Le parti pure.

test('gli interruttori si leggono; solo false spegne', () => {
  expect(leggiInterruttori('{"a": true, "b": false, "c": "no", "d": 0}')).toEqual({ a: true, b: false })
  expect(leggiInterruttori('\uFEFF{"a": false}')).toEqual({ a: false })
  expect(leggiInterruttori('non è json')).toEqual({})
  expect(leggiInterruttori('[true]')).toEqual({})
})

test('installed_plugins.json si legge in ordine di nome', () => {
  const testo = JSON.stringify({
    version: 2,
    plugins: {
      'zeta@altro': [{ installPath: 'C:\\p\\zeta', version: '2.0.0' }],
      'alfa@alfa': [{ installPath: 'C:\\p\\alfa', version: '0.1.0' }],
      'rotto@x': [{}],
    },
  })
  expect(leggiInstallate(testo)).toEqual([
    { id: 'alfa@alfa', nome: 'alfa', percorso: 'C:\\p\\alfa', versione: '0.1.0' },
    { id: 'zeta@altro', nome: 'zeta', percorso: 'C:\\p\\zeta', versione: '2.0.0' },
  ])
  expect(leggiInstallate('{')).toEqual([])
})

test('il manifesto dà descrizione e autore', () => {
  expect(leggiManifesto('{"description":"Fa una cosa","author":{"name":"Alessio e Claude Code"}}')).toEqual({
    descrizione: 'Fa una cosa',
    autore: 'Alessio e Claude Code',
  })
  expect(leggiManifesto('{"author":"Qualcuno"}').autore).toBe('Qualcuno')
  expect(leggiManifesto(`{"description":"${'x'.repeat(300)}"}`).descrizione.length).toBe(140)
})

test('lo stato si dice in parole', () => {
  const base = { id: 'a@a', nome: 'a', percorso: '', versione: '', descrizione: '', nostra: true, collegata: true, accesa: true, attivaInClaude: true }
  expect(statoInParole(base)).toBe('accesa')
  expect(statoInParole({ ...base, accesa: false })).toBe('spenta')
  expect(statoInParole({ ...base, collegata: false, nostra: false })).toBe('di un altro autore, senza interruttore')
  expect(statoInParole({ ...base, attivaInClaude: false })).toBe('disattivata nelle impostazioni di Claude')
  expect(statoInParole({ ...base, nome: 'quadro-comandi' })).toBe('il pannello, sempre acceso')
})

// Un disco finto: la cartella di Claude è /casa/.claude.

const INSTALLATE = JSON.stringify({
  version: 2,
  plugins: {
    'impegno-giusto@impegno-giusto': [{ installPath: '/p/impegno', version: '0.2.0' }],
    'quadro-comandi@quadro-comandi': [{ installPath: '/p/quadro', version: '0.1.0' }],
    'esterna@altri': [{ installPath: '/p/esterna', version: '1.0.0' }],
  },
})

function disco(on: On, iniziali: Record<string, string>) {
  const file: Record<string, string> = {
    '/casa/.claude/plugins/installed_plugins.json': INSTALLATE,
    '/p/impegno/.claude-plugin/plugin.json': '{"description":"Sceglie l\'impegno","author":{"name":"Alessio e Claude Code"}}',
    '/p/impegno/hooks/interruttore.ts': '//',
    '/p/quadro/.claude-plugin/plugin.json': '{"description":"Il pannello","author":{"name":"Alessio e Claude Code"}}',
    '/p/quadro/hooks/interruttore.ts': '//',
    '/p/esterna/.claude-plugin/plugin.json': '{"description":"Di altri","author":{"name":"Altri"}}',
    ...iniziali,
  }
  mock.env(on, { USERPROFILE: '/casa' })
  // Il motore rende assoluti i percorsi (su Windows E:\casa\...): qui si riportano a /casa/...
  const norma = (p: string) => p.replace(/^[A-Za-z]:/, '').replace(/\\/g, '/')
  on('fs.read', (_, e) => {
    const p = norma(e.path)
    return (p in file ? { value: file[p]! } : { deny: `ENOENT ${p}` }) as never
  })
  on('fs.exists', (_, e) => ({ value: norma(e.path) in file }) as never)
  on('fs.write', (_, e) => {
    file[norma(e.path)] = e.text
    return { value: undefined } as never
  })
  return file
}

const INTERRUTTORI = '/casa/.claude/mod-italiane/interruttori.json'

const PANE = {
  plugin: 'quadro-comandi',
  component: 'Pane',
  requestId: 'quadro',
  props: {
    title: 'Quadro comandi',
    isFocused: false,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

test('il pannello mostra le mod e spegne/riaccende impegno-giusto', async ($, on) => {
  const file = disco(on, {})
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /Di un altro autore/ }))?.text).toContain('senza interruttore')
    expect((await ui.find({ type: 'Text', text: /sempre acceso/ }))?.text).toContain('Questo pannello')
    expect((await ui.find({ type: 'Text', text: /Accesa/ }))?.text).toContain('Accesa')
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'impegno-giusto' })
  expect(JSON.parse(file[INTERRUTTORI]!)).toEqual({ 'impegno-giusto': false })
  expect((await ui.find({ type: 'Text', text: /Spenta/ }))?.text).toContain('Spenta')
  await ui.press({ key: 'impegno-giusto' })
  expect(JSON.parse(file[INTERRUTTORI]!)).toEqual({ 'impegno-giusto': true })
  await ui.unmount()
})

test('lo spegnimento tiene gli altri interruttori', async ($, on) => {
  const file = disco(on, { [INTERRUTTORI]: '{"riordina-messaggi": false, "quadro-comandi": true}' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'impegno-giusto' })
  await ui.unmount()
  expect(JSON.parse(file[INTERRUTTORI]!)).toEqual({
    'riordina-messaggi': false,
    'quadro-comandi': true,
    'impegno-giusto': false,
  })
})

const inizio = { cwd: '/', surface: 'desktop', isInteractive: true } as const

test('/quadro spegni e /quadro elenco', async ($, on) => {
  const file = disco(on, {})
  on('command.register', () => ({ value: { command: 'quadro' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start(inizio)

  const spento = JSON.stringify(await $.command.run({ command: 'quadro', args: 'spegni impegno-giusto' } as never))
  expect(spento).toContain('impegno-giusto spenta')
  expect(JSON.parse(file[INTERRUTTORI]!)['impegno-giusto']).toBe(false)

  const elenco = JSON.stringify(await $.command.run({ command: 'quadro', args: 'elenco' } as never))
  expect(elenco).toContain('impegno-giusto: spenta')
  expect(elenco).toContain('esterna: di un altro autore')

  expect(JSON.stringify(await $.command.run({ command: 'quadro', args: 'spegni esterna' } as never))).toContain('non ha l')
  expect(JSON.stringify(await $.command.run({ command: 'quadro', args: 'spegni quadro-comandi' } as never))).toContain('sempre acceso')
})

test('/quadro apre il pannello', async ($, on) => {
  disco(on, {})
  const aperti: unknown[] = []
  on('command.register', () => ({ value: { command: 'quadro' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.open', (_, e) => {
    aperti.push(e)
    return { value: { isPlaced: true } }
  })
  await $.session.start(inizio)
  const r = JSON.stringify(await $.command.run({ command: 'quadro', args: '' } as never))
  expect(r).toContain('pannello laterale')
  expect(JSON.stringify(aperti)).toContain('"quadro"')
})
