# quadro-comandi

Mod per Claude Code in italiano: un pannello laterale con gli interruttori che accendono e spengono le mod italiane, senza disinstallarle.

## Installazione

Dal prompt di Claude Code nel terminale:

```
/plugin install quadro-comandi --marketplace Extenebrishub/quadro-comandi
```

Da una shell:

```
claude plugin install quadro-comandi --marketplace Extenebrishub/quadro-comandi
```

Nell'app desktop, dove `/plugin` non funziona: clicca **+** accanto alla casella del messaggio, poi **Plugins**, **Add marketplace** con `Extenebrishub/quadro-comandi`, poi **Add plugin**.

Le mod già collegate al quadro: [impegno-giusto](https://github.com/Extenebrishub/impegno-giusto) e [riordina-messaggi](https://github.com/Extenebrishub/riordina-messaggi) (dalla versione 0.2.0).

## Come si usa

- Scrivi `/quadro`: si apre il pannello **Quadro comandi** accanto alla chat.
- C'è una riga per ogni mod installata. Le mod collegate al quadro hanno lo stato (● Accesa / ○ Spenta) e un pulsante **Spegni** o **Accendi**. Le mod di altri autori compaiono senza interruttore.
- Il cambio vale dal messaggio successivo, in tutte le chat aperte.
- Senza pannello (per esempio dal telefono): `/quadro elenco`, `/quadro spegni <mod>`, `/quadro accendi <mod>`.

## Come funziona

Lo stato sta in un file comune, `~/.claude/mod-italiane/interruttori.json`:

```json
{
  "riordina-messaggi": true,
  "impegno-giusto": false,
  "quadro-comandi": true
}
```

Se il file manca, o una mod non è nominata, la mod è accesa: solo `false` spegne. Ogni mod collegata legge il file a ogni evento e, se è spenta, lascia passare tutto senza fare niente (niente domande, nessuna chiamata al modello).

## Collegare una mod nuova

1. Copia `hooks/interruttore.ts`, identico, nella cartella `hooks/` della mod.
2. In ogni hook che fa qualcosa, come prima riga:

   ```ts
   import { accesa } from './interruttore'

   if (!(await accesa($, 'nome-della-mod'))) return next(e)
   ```

   Nei hook che trasmettono (`turn.step`) si scrive `return yield* next(e)`.
3. Il quadro riconosce le mod collegate da quel file in `hooks/`: compaiono da sole con l'interruttore.

## Prove

```
claude plugin test .
```

## Autori

Alessio e Claude Code. Licenza MIT.
