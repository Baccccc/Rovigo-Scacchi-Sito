"""Restore image URLs actually referenced by the archived public HTML.

Includes srcset thumbnails and linked originals. Never copies PDFs, SQL, PHP,
private WordPress files, or a wildcard uploads directory.
"""
from pathlib import Path
import argparse
import hashlib
import html
import json
import re
import shutil
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT.parent / '_archivio-sito-vecchio'
BACKUP = ROOT.parent.parent / 'Backup sito vecchio'
WORDPRESS = next(BACKUP.glob('*/domains/rovigoscacchi.it/public_html'))
SOURCE = WORDPRESS / 'wp-content' / 'uploads'
TARGET = ROOT / 'public' / 'wp-content' / 'uploads'
IMAGES = {'.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'}
PATTERN = re.compile(r'/wp-content/uploads/([^\s"\'<>\),;]+)', re.I)


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--copy', action='store_true', help='Copy selected public images')
    args = ap.parse_args()
    pages = sorted(ARCHIVE.rglob('*.html'))
    references = set()
    for page in pages:
        source = html.unescape(page.read_text(encoding='utf-8', errors='replace'))
        for match in PATTERN.findall(source):
            relative = unquote(match.split('?', 1)[0].split('#', 1)[0])
            if Path(relative).suffix.lower() in IMAGES and '..' not in Path(relative).parts:
                references.add(relative)
    present, found, absent = [], [], []
    for relative in sorted(references):
        source = SOURCE / relative
        destination = TARGET / relative
        if destination.is_file():
            present.append(relative)
            continue
        if source.is_file():
            found.append(relative)
            if args.copy:
                destination.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, destination)
                if sha256(source) != sha256(destination):
                    raise RuntimeError('Media copy failed integrity check: ' + relative)
        else:
            absent.append(relative)
    print(json.dumps({'archive_html_files': len(pages), 'distinct_image_urls': len(references),
                      'already_present': len(present), 'available_to_copy': len(found),
                      'absent_in_backup': absent, 'copied': len(found) if args.copy else 0}, ensure_ascii=False, indent=2))


if __name__ == '__main__': main()
