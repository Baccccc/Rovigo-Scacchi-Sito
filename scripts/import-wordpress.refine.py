"""One-time verified refinement of three imported Elementor pages.

Run after import-wordpress.py. Stops if a CMS editor changed the source file.
"""
from collections import OrderedDict
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
PAGES = ROOT / 'content' / 'pages'
EXPECTED = {
    'galleria': 'b20745c974f528d4cdc12d201f5a7f45cec94d4dabbb33b02038aea789468600',
    'tutti-i-tornei': 'e49c950f09990e012a6481d1a53512f1057b0ac4fc44238481fac7e472b78c1a',
    'deliberazioni-del-circolo': '6557e232c4ce4ce6ca3dbe06460ee3a85cdcc84437ea7e2d7b0f37978279659c',
}


def load(name):
    path = PAGES / (name + '.yaml')
    return path, json.loads(path.read_text(encoding='utf-8'))


def save(path, data, name):
    if hashlib.sha256(path.read_bytes()).hexdigest() != EXPECTED[name]:
        # A refined file is a no-op; a manual/CMS edit must not be overwritten.
        if name == 'galleria' and [x['type'] for x in data['sections']] == ['gallery']: return
        if name == 'tutti-i-tornei' and any(x['type'] == 'cards' for x in data['sections']): return
        if name == 'deliberazioni-del-circolo' and all(x['type'] == 'documents' for x in data['sections']): return
        raise FileExistsError(f'{path} differs from verified import')
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def main():
    path, data = load('galleria')
    data['sections'] = [block for block in data['sections'] if block['type'] == 'gallery']
    alts = [
        'Due giocatori concentrati davanti a una scacchiera durante un torneo al chiuso',
        "Due giocatori disputano una partita di scacchi sotto un tendone all'aperto",
        'Giocatori seduti a più tavoli con scacchiere e orologi durante un torneo',
        "Partite di scacchi all'aperto di sera davanti a un edificio in mattoni",
        'Torneo di scacchi in una sala affrescata, con più tavoli occupati',
        "Giocatori impegnati su diverse scacchiere durante un evento serale all'aperto",
        'Tre partite di scacchi in corso su un lungo tavolo verde',
        'Due giocatori si fronteggiano su una scacchiera in una sala del circolo',
        'Partite di scacchi in una sala con scaffali di libri alle pareti',
        'Quattro persone conversano attorno a un tavolo con una scacchiera',
        'Giocatore in camicia rosa osserva una scacchiera a partita avanzata',
        'Vista dall’alto di una sala torneo con molte partite di scacchi in corso',
        'Due giocatori concentrati sulla scacchiera, con altre partite sullo sfondo',
        "Partite di scacchi all'aperto di sera davanti a un edificio in mattoni",
        'Due partite di scacchi in corso su tavoli affiancati, con fogli per annotare le mosse',
    ]
    if len(data['sections'][0]['images']) != len(alts): raise ValueError('Gallery count changed')
    for image, alt in zip(data['sections'][0]['images'], alts): image['alt'] = alt
    save(path, data, 'galleria')

    path, data = load('tutti-i-tornei')
    home = json.loads((ROOT / 'content' / 'settings' / 'home.yaml').read_text(encoding='utf-8'))
    cards = next(block for block in home['sections'] if block['type'] == 'cards')
    list_block = next(block for block in data['sections'] if block['type'] == 'tournament_list')
    data['sections'] = [
        {'type': 'text', 'heading': 'Tornei e competizioni',
         'body': 'Dai tornei locali ai campionati nazionali, il nostro club è da sempre uno dei protagonisti delle varie competizioni.'},
        cards, list_block,
    ]
    save(path, data, 'tutti-i-tornei')

    path, data = load('deliberazioni-del-circolo')
    body = data['sections'][0]['body']
    by_file = {}
    for record in (ROOT / 'content' / 'documents').glob('*.yaml'):
        try: document = json.loads(record.read_text(encoding='utf-8'))
        except json.JSONDecodeError: continue
        if document.get('file'): by_file[document['file']] = record.relative_to(ROOT).as_posix()
    groups = OrderedDict()
    year = None
    labels = []
    for line in body.splitlines():
        heading = re.search(r'Deliberazioni\s+(20\d{2})', line, re.I)
        if heading:
            year = heading.group(1)
            groups.setdefault(year, [])
        link = re.search(r'-\s*\[([^\]]+)\]\((/wp-content/uploads/[^)]+)\)', line)
        if link:
            if year is None: raise ValueError('Document without year')
            record = by_file.get(link.group(2))
            if not record: raise ValueError('Unmatched document: ' + link.group(2))
            groups[year].append(record)
            labels.append((year, link.group(1), record))
    if sum(map(len, groups.values())) != 58: raise ValueError('Expected 58 source links')
    data['sections'] = [{'type': 'documents', 'heading': 'Deliberazioni ' + year, 'documents': records}
                        for year, records in groups.items()]
    save(path, data, 'deliberazioni-del-circolo')
    print(json.dumps({'gallery_images': len(load('galleria')[1]['sections'][0]['images']),
                      'tournament_blocks': 3, 'deliberation_years': list(groups),
                      'deliberation_links_reconciled': len(labels)}, ensure_ascii=False))


if __name__ == '__main__': main()
