/** Cresce a ogni interruttore premuto: fa ridisegnare il pannello. */
export type Giro = number

declare module 'claude-code' {
  interface PluginState {
    'quadro-comandi': {
      giro: Giro
    }
  }
}
