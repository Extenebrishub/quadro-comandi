// L'elenco delle mod installate, letto dai file di Claude. Le parti pure stanno
// in cima, senza `$`, così si provano nei test.

import type { EngineInterface } from 'claude-code'

import { cartellaClaude, interruttori } from './interruttore'

export const AUTORI_NOSTRI = 'Alessio e Claude Code'
export const QUESTA_MOD = 'quadro-comandi'

/** Una mod come la scrive installed_plugins.json. */
export type Installata = { id: string; nome: string; percorso: string; versione: string }

/** Una riga del pannello. */
export type Riga = Installata & {
  descrizione: string
  /** Scritta dai nostri autori. */
  nostra: boolean
  /** Ha in hooks/ il file interruttore.ts: legge l'interruttore comune. */
  collegata: boolean
  /** Accesa nel file degli interruttori (vale solo per le collegate). */
  accesa: boolean
  /** Attivata nelle impostazioni di Claude (enabledPlugins). */
  attivaInClaude: boolean
}

/** Legge installed_plugins.json: una voce per mod, in ordine di nome. */
export function leggiInstallate(testo: string): Installata[] {
  let dati: unknown
  try {
    dati = JSON.parse(testo.replace(/^﻿/, ''))
  } catch {
    return []
  }
  const plugins = (dati as { plugins?: unknown } | null)?.plugins
  if (!plugins || typeof plugins !== 'object') return []
  const fuori: Installata[] = []
  for (const [id, voci] of Object.entries(plugins as Record<string, unknown>)) {
    const prima = Array.isArray(voci) ? (voci[0] as { installPath?: unknown; version?: unknown } | undefined) : undefined
    if (!prima || typeof prima.installPath !== 'string') continue
    fuori.push({
      id,
      nome: id.split('@')[0] ?? id,
      percorso: prima.installPath,
      versione: typeof prima.version === 'string' ? prima.version : '',
    })
  }
  return fuori.sort((a, b) => a.nome.localeCompare(b.nome))
}

/** Dal plugin.json di una mod: descrizione breve e autore. */
export function leggiManifesto(testo: string): { descrizione: string; autore: string } {
  try {
    const m = JSON.parse(testo.replace(/^﻿/, '')) as { description?: unknown; author?: unknown }
    const autore =
      typeof m.author === 'string'
        ? m.author
        : m.author && typeof m.author === 'object' && typeof (m.author as { name?: unknown }).name === 'string'
          ? (m.author as { name: string }).name
          : ''
    const descrizione = typeof m.description === 'string' ? m.description.replace(/\s+/g, ' ').trim() : ''
    return { descrizione: descrizione.length > 140 ? `${descrizione.slice(0, 139)}…` : descrizione, autore }
  } catch {
    return { descrizione: '', autore: '' }
  }
}

async function leggi($: EngineInterface, percorso: string): Promise<string | null> {
  try {
    return await $.fs.read(percorso)
  } catch {
    return null
  }
}

async function esiste($: EngineInterface, percorso: string): Promise<boolean> {
  try {
    return await $.fs.exists(percorso)
  } catch {
    return false
  }
}

async function attivate($: EngineInterface): Promise<Record<string, unknown>> {
  try {
    const v = await $.settings.read({ key: 'enabledPlugins' })
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Tutte le righe del pannello, lette ora dai file. */
export async function righe($: EngineInterface): Promise<Riga[]> {
  const cartella = await cartellaClaude($)
  if (!cartella) return []
  const testo = await leggi($, `${cartella}/plugins/installed_plugins.json`)
  if (testo === null) return []
  const stato = await interruttori($)
  const abilitate = await attivate($)
  const fuori: Riga[] = []
  for (const m of leggiInstallate(testo)) {
    const manifesto = leggiManifesto((await leggi($, `${m.percorso}/.claude-plugin/plugin.json`)) ?? '')
    fuori.push({
      ...m,
      descrizione: manifesto.descrizione,
      nostra: manifesto.autore === AUTORI_NOSTRI,
      collegata: await esiste($, `${m.percorso}/hooks/interruttore.ts`),
      accesa: stato[m.nome] !== false,
      attivaInClaude: abilitate[m.id] !== false,
    })
  }
  return fuori
}

/** Lo stato di una riga in parole, per il comando /quadro senza pannello. */
export function statoInParole(r: Riga): string {
  if (r.nome === QUESTA_MOD) return 'il pannello, sempre acceso'
  if (!r.attivaInClaude) return 'disattivata nelle impostazioni di Claude'
  if (!r.collegata) return r.nostra ? 'nostra, ancora senza interruttore' : 'di un altro autore, senza interruttore'
  return r.accesa ? 'accesa' : 'spenta'
}
