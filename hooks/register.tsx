import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { QUESTA_MOD, righe, statoInParole } from './elenco'
import type { Riga } from './elenco'
import { imposta } from './interruttore'

const PANNELLO = 'quadro'
const TITOLO = 'Quadro comandi'

// Cresce a ogni interruttore premuto: chi disegna il pannello lo legge e si ridisegna.
const giroAtom = atom({ plugin: 'quadro-comandi', key: 'giro' } as const, 0)

async function cambia($: EngineInterface, r: Riga, acceso: boolean) {
  try {
    await imposta($, r.nome, acceso)
    $.ui.toast(`${r.nome} ${acceso ? 'accesa' : 'spenta'}: vale dal prossimo messaggio.`)
  } catch {
    $.ui.toast(`Non riesco a scrivere il file degli interruttori: ${r.nome} resta com'era.`)
  }
  await update($, giroAtom, n => n + 1)
}

function trova(elenco: Riga[], nome: string): Riga | undefined {
  const n = nome.trim().toLowerCase()
  return elenco.find(r => r.nome.toLowerCase() === n)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'quadro',
      description:
        'Quadro comandi: apre il pannello con gli interruttori delle mod. Anche /quadro spegni <mod> e /quadro accendi <mod>',
    })
    return next(e)
  })

  on('command.run', { command: 'quadro' }, async ($, e) => {
    const [azione = '', ...resto] = e.args.trim().split(/\s+/)
    const verbo = azione.toLowerCase()
    const elenco = await righe($)

    if (verbo === 'spegni' || verbo === 'accendi') {
      const r = trova(elenco, resto.join(' '))
      if (!r) return { text: `Non trovo la mod "${resto.join(' ')}". Scrivi /quadro elenco per vedere i nomi.` }
      if (r.nome === QUESTA_MOD) return { text: 'Il quadro comandi resta sempre acceso: è il pannello stesso.' }
      if (!r.collegata) return { text: `${r.nome} non ha l'interruttore: si accende e si spegne solo da /plugin.` }
      const acceso = verbo === 'accendi'
      await imposta($, r.nome, acceso)
      await update($, giroAtom, n => n + 1)
      return { text: `${r.nome} ${acceso ? 'accesa' : 'spenta'}: vale dal prossimo messaggio.` }
    }

    const testo = [
      'Mod installate:',
      ...elenco.map(r => `- ${r.nome}: ${statoInParole(r)}`),
      elenco.length === 0 ? '(nessuna trovata)' : '',
      'Comandi: /quadro, /quadro spegni <mod>, /quadro accendi <mod>.',
    ]
      .filter(Boolean)
      .join('\n')
    if (verbo === 'elenco') return { text: testo }

    const aperto = await $.ui.open({ id: PANNELLO, title: TITOLO }).catch(() => ({ isPlaced: false as const }))
    return aperto.isPlaced ? { text: 'Quadro comandi aperto nel pannello laterale.' } : { text: testo }
  })

  on('ui.render', { component: 'Pane', requestId: PANNELLO }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    await read($, giroAtom)
    const elenco = await righe($)

    const controllo = (r: Riga) => {
      if (r.nome === QUESTA_MOD) return <Text dimColor>Questo pannello: sempre acceso</Text>
      if (!r.attivaInClaude) return <Text dimColor>Disattivata nelle impostazioni di Claude (/plugin)</Text>
      if (!r.collegata) {
        return <Text dimColor>{r.nostra ? 'Nostra, ancora senza interruttore' : 'Di un altro autore: senza interruttore'}</Text>
      }
      return (
        <Box flexDirection="row" gap={1}>
          <Text color={r.accesa ? '#16a34a' : '#9ca3af'} bold>
            {r.accesa ? '● Accesa' : '○ Spenta'}
          </Text>
          <Button
            key={r.nome}
            label={r.accesa ? 'Spegni' : 'Accendi'}
            variant={r.accesa ? 'secondary' : 'primary'}
            onPress={() => cambia($, r, !r.accesa)}
          />
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={1}>
        <Text dimColor>Accendi o spegni le mod. Il cambio vale dal prossimo messaggio.</Text>
        {elenco.length === 0 && <Text>Nessuna mod installata trovata.</Text>}
        {elenco.map(r => (
          <Box flexDirection="column">
            <Text>
              <Text bold>{r.nome}</Text>
              {r.versione ? <Text dimColor> {r.versione}</Text> : null}
            </Text>
            {r.descrizione ? <Text dimColor>{r.descrizione}</Text> : null}
            {controllo(r)}
          </Box>
        ))}
      </Box>
    )
  })
}
