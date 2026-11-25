---
name: Circolo Scacchistico Rodigino
description: Identità editoriale essenziale per il sito del circolo
logo: Marchio originale completo logo_def_idle.png con scritta, largo 210px su desktop e 185px su mobile
colors:
  primary-orange: "#ff7c0a"
  ink: "#242424"
  paper: "#fafaf8"
  muted: "#66645f"
  line: "#deddd8"
  soft: "#f1f0ec"
  link: "#ff7c0a"
typography:
  display:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "clamp(3.25rem, 5.2vw, 5.35rem)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-.045em"
  headline:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "clamp(2rem, 3.2vw, 3.4rem)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-.035em"
  title:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "clamp(1.2rem, 1.7vw, 1.55rem)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-.035em"
  body:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: ".73rem"
    fontWeight: 700
    letterSpacing: ".11em"
rounded:
  square: "0px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.square}"
    padding: "13px 22px"
  button-on-dark:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "13px 22px"
  input-search:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "15px"
  navigation-cta:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.square}"
    padding: "10px 18px"
---

# Design System: Circolo Scacchistico Rodigino

## Overview

**Creative North Star: "Il circolo in pagina"**

Il sito presenta un'associazione di scacchi con la chiarezza di una pagina editoriale: una dichiarazione iniziale forte, fotografie del circolo e poi sezioni leggibili. La testata e l'hero della home sfumano dall'arancione al nero del sito, con testo chiaro nella parte centrale; il resto si posa su carta appena sporca, con testo antracite e linee sottili. Il tono è serio e diretto.

Le pagine interne mantengono la stessa famiglia tipografica e lo stesso ritmo, ma la testata torna scura. Notizie, tornei, partite e blocchi di pagina sono alimentati dai contenuti modificabili nel CMS; il sistema visivo deve funzionare anche quando cambiano titoli, fotografie e ordine delle sezioni.

**Key Characteristics:**

- Testata e hero della home riempiono il primo schermo: l'arancione sfuma gradualmente nel nero con una curvatura appena visibile verso i bordi, senza righe verticali decorative (richiesta del 25 novembre 2026).
- Fotografie reali e titoli guidano la prima sezione e le notizie.
- Carta chiara, filetti e spaziatura separano i contenuti senza sollevare le superfici.
- Un solo carattere, DM Sans, costruisce tutta la gerarchia.

## Colors

La palette usa un solo accento vivo e neutri caldi appena percepibili.

### Primary

- **Arancione del circolo** (primary-orange): inizio della sfumatura della home, selezione e contorno di focus; fuori dalla testata resta un accento misurato.
- **Link di accento** (link): usano lo stesso arancione pieno della hero; la sottolineatura li rende riconoscibili anche nel testo.

### Neutral

- **Antracite** (ink): testo, pulsanti principali, testate delle pagine interne e footer. Il valore segue il colore principale modificabile nel CMS.
- **Carta** (paper): sfondo delle pagine, testo sui fondi scuri e pulsante invertito nel riquadro scuro.
- **Testo secondario** (muted): date, didascalie e descrizioni subordinate.
- **Filetto** (line): separatori di sezioni, righe e bordi funzionali.
- **Carta secondaria** (soft): superfici discrete come i dettagli tecnici della partita.

**The Single Accent Rule.** Dopo l'hero, l'arancione segnala interazioni o piccoli dettagli; non diventa il fondo ricorrente delle sezioni.

## Typography

**Display Font:** DM Sans (fallback Arial, sans-serif).
**Body Font:** DM Sans (fallback Arial, sans-serif).

**Character:** sans serif unica, con titoli densi e testo aperto. La dimensione e lo spazio sostituiscono cambi di famiglia o trattamenti decorativi.

### Hierarchy

- **Display** (700, `clamp(3.25rem, 5.2vw, 5.35rem)`, 1.02): titolo centrato della home; su telefono il CSS lo adatta a `clamp(2.7rem, 11.4vw, 3.25rem)`.
- **Headline** (650, `clamp(2rem, 3.2vw, 3.4rem)`, 1.1): titoli delle sezioni.
- **Title** (650, `clamp(1.2rem, 1.7vw, 1.55rem)`, 1.1): voci e schede; la notizia in evidenza usa una scala più grande.
- **Body** (400, 16px, 1.55): testo generale; i blocchi di lettura arrivano a circa 72 caratteri per riga e hanno interlinea più ariosa (1.75).
- **Label** (700, .73rem, spaziatura .11em, maiuscolo): date e categorie sulle schede.

**The One Typeface Rule.** DM Sans copre navigazione, titoli, testo e comandi; non introdurre un secondo font espressivo.

## Layout

Il contenitore arriva a 1280px e lascia margini fluidi (`clamp(32px, 7vw, 96px)` complessivi); sotto 600px usa 18px per lato. Le sezioni generali hanno respiro verticale (`clamp(56px, 6.5vw, 98px)`) e sono separate da un filetto. Nella home, testata e hero occupano insieme circa quattro quinti dell'altezza visibile (`80svh`), così la sezione chiara successiva si intravede subito. Questa composizione specifica resta una scelta della home, non una regola per ogni pagina.

La prima sezione della home dispone fotografia, testo e un piccolo elenco di attività in tre colonne da 1100px; sotto, si ricompone. Le ultime notizie accostano un articolo fotografico principale a una lista di titoli e date; a 850px diventano un'unica colonna. Gallerie e griglie scendono a una colonna sotto 600px. La navigazione diventa un menu espandibile sotto 850px; i sottomenu hanno comandi dedicati.

**The Immediate Club Rule.** Dopo il benvenuto si vede una foto del circolo con una descrizione breve e un percorso verso le informazioni utili.

## Elevation & Depth

Le superfici correnti sono piatte. Il CSS finale elimina le ombre nei sottomenu e usa filetti, differenze di tono e spazio per creare ordine. La hero conserva la sfumatura arancione e antracite e la grana; le righe verticali decorative sono state rimosse. Le transizioni di pulsanti e navigazione durano .15s; con preferenza di movimento ridotto vengono disattivate.

**The Flat Surface Rule.** Le notizie e le schede si distinguono con immagine, tipografia e bordo superiore, senza ombre o fondi rialzati.

## Shapes

La geometria è rettangolare e nitida (raggio 0px). Pulsanti, input e controlli di partita hanno angoli dritti. Le immagini conservano proporzioni definite e ritagli `object-fit: cover`; i contenuti editoriali privilegiano fotografie senza cornici decorative. I filetti sottili separano le sezioni; la hero non contiene righe verticali decorative.

## Components

### Buttons

- **Primario:** rettangolo antracite con testo chiaro, bordo dello stesso colore e imbottitura 13px × 22px. Compare nell'hero e nei blocchi che portano a una pagina.
- **Su fondo scuro:** inversione carta/antracite nel riquadro di avviso, con hover trasparente.
- **Stati:** il primario diventa trasparente al passaggio del puntatore; il focus visibile usa un contorno arancione da 3px con distanza di 3px. La CTA del menu segue la stessa grammatica cromatica.

### Cards / Containers

- **Notizie:** nessuna ombra o cornice piena. Una linea superiore apre la voce; fotografia proporzionata, data in maiuscolo, titolo e testo opzionale costruiscono la gerarchia. In home la prima notizia è fotografica e le successive sono righe compatte.
- **Tornei e partite:** stessa struttura leggera. In home i tornei possono mostrare piccole icone monocromatiche provenienti dal CMS; ogni partita mostra una scacchiera con la posizione finale ricavata dal suo PGN.
- **Galleria:** sei immagini CMS formano due righe da tre su desktop. Ogni foto si apre a dimensione maggiore in una finestra modale con comandi da tastiera; il link diretto all'immagine resta disponibile senza JavaScript.
- **Mappa:** il blocco riordinabile compare in home e in Chi siamo. La posizione e il link alle indicazioni sono gestiti nelle impostazioni del circolo.

### Inputs / Fields

- **Ricerca:** campo chiaro, bordo sottile grigio, angoli dritti e imbottitura 15px; il pulsante accanto è antracite. Il focus visibile mantiene il contorno arancione condiviso.
- **Selettore partita:** campo chiaro, bordo sottile e altezza minima di 42px.

### Navigation

Il simbolo del circolo appare da solo, senza scritta accanto. Le voci hanno testo compatto e peso 600; hover e pagina corrente sono sottolineati. “Contattaci” è la CTA rettangolare all'estremità del menu. La testata resta sticky: sulla home parte arancione e diventa antracite quando si supera la hero, con la CTA arancione. Nelle pagine interne è antracite con la stessa CTA arancione; in mobile si apre come elenco verticale e i sottomenu si espandono con un comando distinto.

### Hero and editorial lead

La home usa un titolo grande centrato e il pulsante principale “Vedi i tornei”, diretto alla pagina Tornei; il nome del circolo resta in piccolo a lato su desktop. “Contattaci” resta nella navigazione. La sezione chiara successiva entra nell'ultimo quinto del primo schermo con una fotografia orizzontale, la descrizione del circolo e, dove c'è spazio, l'elenco delle attività.

## Do's and Don'ts

### Do:

- **Do** mantenere l'arancione come accento dominante nel benvenuto e misurato nel resto del sito.
- **Do** usare fotografie e date reali come struttura delle notizie.
- **Do** usare la stessa gerarchia di testo, spazio e filetti per contenuti aggiunti dal CMS.
- **Do** lasciare visibile il focus da tastiera e adattare le griglie alle larghezze piccole.

### Don't:

- **Don't** introdurre ombre, sfumature o controlli giocosi.
- **Don't** aggiungere un secondo font o una palette decorativa.
- **Don't** trasformare notizie e tornei in riquadri pesanti con fondi colorati.
