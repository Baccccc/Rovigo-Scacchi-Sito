"""Write a content and media reconciliation report without exposing PDF bodies."""
from pathlib import Path
from collections import Counter
from pypdf import PdfReader
import hashlib
import html
import json
import logging
import re
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT.parent / '_archivio-sito-vecchio'
PUBLIC = ROOT / 'public' / 'wp-content' / 'uploads'
OUT = ROOT / 'docs' / 'importazione.md'
logging.getLogger('pypdf').setLevel(logging.ERROR)
IMAGE_EXT = {'.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'}
PDF_RISK = {
    'identificatori fiscali': re.compile(r'codice\s+fiscale|\bC\.?\s*F\.?\s*[:.]|partita\s+iva|\bP\.?\s*Iva\b', re.I),
    'coordinate bancarie': re.compile(r'\bIBAN\b|\bIT\d{2}[A-Z]\d{10}[A-Z0-9]{12}\b', re.I),
    'dati personali': re.compile(r'\bdata\s+di\s+nascita\b|\bnato\s+a\b|\bnata\s+a\b|\bresidenza\b', re.I),
}


def records():
    for path in sorted((ROOT / 'content').rglob('*.yaml')):
        try: yield path.relative_to(ROOT).as_posix(), json.loads(path.read_text(encoding='utf-8'))
        except json.JSONDecodeError: continue


def contains(data, url):
    if isinstance(data, str): return url in data
    if isinstance(data, list): return any(contains(item, url) for item in data)
    if isinstance(data, dict): return any(contains(value, url) for key, value in data.items() if key != 'legacy')
    return False


def main():
    all_records = list(records())
    counts = Counter(path.split('/')[1] for path, data in all_records if not path.split('/')[-1].startswith('prova-'))
    html_files = sorted(ARCHIVE.rglob('*.html'))
    images = set()
    pattern = re.compile(r'/wp-content/uploads/([^\s"\'<>\),;]+)', re.I)
    for page in html_files:
        for item in pattern.findall(html.unescape(page.read_text(encoding='utf-8', errors='replace'))):
            rel = unquote(item.split('?', 1)[0].split('#', 1)[0])
            if Path(rel).suffix.lower() in IMAGE_EXT and '..' not in Path(rel).parts:
                images.add(rel)
    absent = sorted(x for x in images if not (PUBLIC / x).is_file())
    risks = []
    for pdf in sorted(PUBLIC.rglob('*.pdf')):
        rel = pdf.relative_to(PUBLIC).as_posix()
        reasons = []
        if re.search(r'bilancio|ricevuta|lista-atleti', pdf.name, re.I): reasons.append('nome da verificare')
        try:
            reader = PdfReader(str(pdf))
            text = '\n'.join(page.extract_text() or '' for page in reader.pages)
            reasons += [reason for reason, marker in PDF_RISK.items() if marker.search(text)]
        except Exception:
            reasons.append('lettura PDF non riuscita')
        if reasons:
            url = '/wp-content/uploads/' + rel
            uses = [record for record, data in all_records if contains(data, url)]
            risks.append((url, ', '.join(reasons), uses))
    active_refs = set()
    def walk(value):
        if isinstance(value, str):
            active_refs.update(re.findall(r'/wp-content/uploads/[^\s\)\]"\'<>]+', value))
        elif isinstance(value, list):
            for item in value: walk(item)
        elif isinstance(value, dict):
            for key, item in value.items():
                if key != 'legacy': walk(item)
    for _, data in all_records:
        if data.get('status') not in ('draft', 'archived'): walk(data)
    missing_active = sorted(x for x in active_refs if not (ROOT / 'public' / x.lstrip('/')).is_file())
    lines = [
        '# Riconciliazione importazione WordPress → Pages CMS', '',
        'Fonte: backup Hostinger del 5 settembre 2026, letto come dati. SQL e PHP non sono stati eseguiti né copiati.',
        'Gli originali del backup rimangono invariati. Questo report riporta solo nomi e percorsi degli allegati da verificare, non i dati contenuti.', '',
        '## Contenuti', '',
        '| Origine pubblicata | Destinazione CMS | Esito |', '| --- | --- | --- |',
        '| 31 articoli WordPress | `content/news/` | 31 importati e pubblicati |',
        '| 29 pagine WordPress | Home, footer, 25 pagine, 2 residui demo | Home e 23 pagine pubblicate; privacy/cookie in bozza; footer in navigation; residui demo esclusi |',
        '| 6 portfolio scacchistici | `content/games/` | 6 PGN importati, scacchiera invertita, URL `/partite/<slug>/` conservati |',
        '| 4 tabelle TablePress | `content/tournaments/` | 9 righe importate per categoria, date incerte mantenute come etichetta |',
        '| 3 categorie pubbliche | `content/categories/` | 3 importate; vecchie rotte `/category/` reindirizzate |',
        f'| 135 allegati documento registrati | `content/documents/` | {counts["documents"]} schede con file sorgente; verifica sensibilità PDF ancora aperta |', '',
        'Le 58 voci della pagina Deliberazioni sono riconciliate con 58 schede documento e raggruppate per anno. ',
        'Galleria: 15 immagini in un blocco CMS, con descrizioni verificate visivamente. ',
        'Home: intro, galleria, notizie automatiche, schede tornei, partite automatiche e storia come blocchi separati.', '',
        '## Media e URL', '',
        f'- {len(html_files)} HTML pubblici archiviati analizzati: {len(images)} URL immagine distinte; {len(images)-len(absent)} presenti nel nuovo `public`, {len(absent)} senza corrispondenza esatta nel backup.',
        f'- {sum(p.is_file() for p in PUBLIC.rglob("*"))} file selezionati in `public/wp-content/uploads/`, {sum(p.stat().st_size for p in PUBLIC.rglob("*") if p.is_file()):,} byte. Nessuna copia indiscriminata di `uploads`.',
        f'- {len(active_refs)} URL media nei record CMS attivi; {len(missing_active)} riferimenti a file assenti, escluso il campo storico `legacy`.',
        '- Due allegati indicati nei metadati WordPress non esistono nel filesystem recuperato: `2025/02/Convocazione-Assemblea-Ordinaria-1.pdf`, `2024/09/PREMIO-GIOVANILE-Comunicazione-ISTITUZIONE.pdf`. Non sono stati inventati.',
        '- I PDF estratti come `.pdf0` (`Comunicato-Organizzativo-n°-1.pdf`, `Bando-3°-Memorial-Landi-2025-.pdf`) sono stati copiati con il nome `.pdf` originale; la precedente analisi locale ne verifica SHA-256 identico al tar.',
        '- Vecchio link allegato `180--SAGRA-DI-SAN-BORTOLO.pdf`: il file recuperato ha `180-^-SAGRA-DI-SAN-BORTOLO.pdf`. La scheda usa il percorso reale; il valore `legacy.url` conserva quello storico.', '',
        '### Immagini referenziate negli HTML ma assenti dal backup', '',
    ]
    lines += ['- `' + path + '`' for path in absent] or ['Nessuna.']
    lines += ['', '## SEO e impostazioni', '',
              '- URL canonico `https://rovigoscacchi.it` senza www; titolo e descrizione del sito dal backup e dalla meta description Yoast della home.',
              '- Meta Yoast specifiche importate solo dove presenti: home, una pagina e una notizia. Variabili Yoast risolte; nessun noindex storico rilevato nei record importati. Altre schede usano la generazione SEO del frontend.',
              '- Menu principale ricostruito dall’ordine WordPress; voci senza destinazione trasformate in link a pagine esistenti. Due sedi e orari sono campi CMS in `club`.',
              '- Redirect per tre archivi categoria, due percorsi tassonomia partite e archivio Uncategorized in `site.redirects`. Le sei partite e le pagine ordinarie mantengono gli slug.',
              '- Contatto renderizzato dal blocco CMS e da `club`; codice fiscale presente nel vecchio footer/contatto omesso per la regola sui dati fiscali. Privacy e cookie restano bozze perché il database ha corpi vuoti; non è stato inventato testo legale.', '',
              '## Allegati PDF da verificare prima di commit o deploy', '',
              'I PDF seguenti sono ancora nella copia locale `public`. Lo scan testuale cerca indicatori fiscali, bancari e personali; i nomi `bilancio`, `ricevuta`, `lista-atleti` richiedono revisione. Un PDF illeggibile richiede ispezione separata. Nessun file è stato spostato o cancellato.', '',
              '| Percorso pubblico | Motivo | Record CMS che lo referenziano |', '| --- | --- | --- |']
    for url, reason, uses in risks:
        lines.append('| `' + url + '` | ' + reason + ' | ' + ', '.join('`' + ref + '`' for ref in uses) + ' |')
    lines += ['', f'Totale PDF da verificare: **{len(risks)}**. Attendere la decisione di Bac prima di includerli in Git o pubblicarli.', '',
              '## Verifiche e limiti', '',
              '- `npm run check:cms`: 217 file validati, inclusi i tre record tecnici archiviati.',
              '- I contenuti dei PDF scansionati sono stati letti per rilevare indicatori, ma i PDF immagine senza testo estraibile non sono attestati come privi di dati sensibili.',
              '- La fedeltà visiva, i link, le scacchiere PGN e le modifiche dal pannello Pages CMS richiedono verifica sul sito generato e sul pannello reale. Questa importazione non equivale a deploy.',
              '- `scripts/import-wordpress.py` genera i record iniziali; `scripts/import-wordpress.refine.py` applica tre trasformazioni controllate; `scripts/import-wordpress.media.py` copia solo immagini referenziate dagli HTML; `scripts/import-wordpress.quarantine.py` è solo in modalità lettura senza `--apply`.',
              '']
    OUT.write_text('\n'.join(lines), encoding='utf-8')
    print(json.dumps({'report': str(OUT), 'pdfs_to_review': len(risks), 'missing_active_media': len(missing_active), 'missing_archive_images': len(absent)}, ensure_ascii=False))


if __name__ == '__main__': main()
