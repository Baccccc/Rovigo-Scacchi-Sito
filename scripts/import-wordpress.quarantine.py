"""Reversibly withhold public-backup PDFs with financial/personal markers.

Moves only generated copies into .local/quarantine (gitignored). The original
WordPress backup is never changed. Removes CMS links to withheld copies.
"""
from pathlib import Path
import argparse
import json
import logging
import re
import shutil
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public' / 'wp-content' / 'uploads'
QUARANTINE = ROOT / '.local' / 'quarantine'
logging.getLogger('pypdf').setLevel(logging.ERROR)
PATTERNS = {
    'fiscal': re.compile(r'codice\s+fiscale|\bC\.?\s*F\.?\s*[:.]|partita\s+iva|\bP\.?\s*Iva\b', re.I),
    'iban': re.compile(r'\bIBAN\b|\bIT\d{2}[A-Z]\d{10}[A-Z0-9]{12}\b', re.I),
    'personal': re.compile(r'\bdata\s+di\s+nascita\b|\bnato\s+a\b|\bnata\s+a\b|\bresidenza\b', re.I),
}
NAME_RISK = re.compile(r'bilancio|ricevuta|lista-atleti', re.I)


def inside(path, parent):
    return path.resolve().is_relative_to(parent.resolve())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--apply', action='store_true', help='Requires explicit approval of exact files before use')
    args = ap.parse_args()
    flagged = {}
    for path in sorted(PUBLIC.rglob('*.pdf')):
        rel = path.relative_to(PUBLIC).as_posix()
        reasons = []
        if NAME_RISK.search(path.name): reasons.append('name-risk')
        try:
            reader = PdfReader(str(path))
            text = '\n'.join(page.extract_text() or '' for page in reader.pages)
            reasons += [label for label, pattern in PATTERNS.items() if pattern.search(text)]
        except Exception:
            reasons.append('unreadable')
        if reasons:
            flagged[rel] = reasons
    # Previously moved copies also remain excluded on repeated runs.
    for path in (QUARANTINE / 'wp-content' / 'uploads').rglob('*.pdf') if (QUARANTINE / 'wp-content' / 'uploads').exists() else []:
        flagged.setdefault(path.relative_to(QUARANTINE / 'wp-content' / 'uploads').as_posix(), ['previously-withheld'])
    if not args.apply:
        print(json.dumps({'candidate_paths': flagged, 'action': 'none; --apply requires explicit approval of exact paths'}, ensure_ascii=False, indent=2))
        return
    urls = {'/wp-content/uploads/' + rel for rel in flagged}
    moved_docs = set()
    changed = []
    for path in sorted((ROOT / 'content' / 'documents').glob('*.yaml')):
        try: data = json.loads(path.read_text(encoding='utf-8'))
        except json.JSONDecodeError: continue
        if data.get('file') not in urls: continue
        dest = QUARANTINE / 'content' / 'documents' / path.name
        if not inside(path, ROOT / 'content' / 'documents') or not inside(dest, QUARANTINE): raise RuntimeError('unsafe document path')
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists(): raise FileExistsError(dest)
        shutil.move(str(path), str(dest))
        moved_docs.add('content/documents/' + path.name)
    for path in sorted((ROOT / 'content').rglob('*.yaml')):
        if path.parent.name == 'documents': continue
        try: data = json.loads(path.read_text(encoding='utf-8'))
        except json.JSONDecodeError: continue
        before = json.dumps(data, ensure_ascii=False, sort_keys=True)
        def scrub(value):
            if isinstance(value, list): return [x for item in value if (x := scrub(item)) is not None]
            if isinstance(value, dict):
                if value.get('url') in urls: return None
                result = {k: scrub(v) for k, v in value.items()}
                return {k: v for k, v in result.items() if v is not None}
            if isinstance(value, str):
                if value in moved_docs: return None
                for url in urls:
                    value = re.sub(r'!?\[([^\]]*)\]\(' + re.escape(url) + r'\)', r'\1', value)
                    value = value.replace(url, '')
                return value
            return value
        data = scrub(data)
        if json.dumps(data, ensure_ascii=False, sort_keys=True) != before:
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            changed.append(path.relative_to(ROOT).as_posix())
    for rel in flagged:
        source = PUBLIC / rel
        dest = QUARANTINE / 'wp-content' / 'uploads' / rel
        if not inside(source, PUBLIC) or not inside(dest, QUARANTINE): raise RuntimeError('unsafe media path')
        if source.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            if dest.exists(): raise FileExistsError(dest)
            shutil.move(str(source), str(dest))
    print(json.dumps({'withheld': flagged, 'document_records_withheld': len(moved_docs), 'cms_records_updated': changed}, ensure_ascii=False, indent=2))


if __name__ == '__main__': main()
