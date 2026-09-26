"""One-time, read-only WordPress backup conversion into Pages CMS records.

The SQL dump is parsed as text. No SQL, PHP, or WordPress code is executed.
Only published public content is emitted. Run from the repository root.
"""
from __future__ import annotations

import argparse
import collections
import datetime as dt
import hashlib
import html
from html.parser import HTMLParser
import importlib.util
import json
from pathlib import Path
import re
import shutil
import sys
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
BACKUP = ROOT.parent.parent / 'Backup sito vecchio'
ANALYZER = ROOT.parent / 'scripts' / 'analyze-wordpress-backup.py'
ORIGIN = 'https://rovigoscacchi.it'
PUBLIC = ROOT / 'public' / 'wp-content' / 'uploads'
IMAGE_EXT = {'.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'}
DOC_EXT = {'.pdf', '.doc', '.docx', '.odt', '.xls', '.xlsx', '.csv', '.txt'}
MEDIA_EXT = IMAGE_EXT | DOC_EXT | {'.pgn', '.mp4', '.webm'}
SKIP_PAGES = {'products-compare', 'wishlist', 'home', 'footer'}
RESERVED_PAGES = {'partite', 'tornei', 'documenti'}
SAFE_REWRITE_SHA256 = {
    # Files produced by the first import pass, plus the untouched appearance placeholder.
    # A CMS edit changes the hash and stops the importer rather than replacing it.
    'content/settings/home.yaml': 'cae610aa9015d4977acb6cb7a4f3ed0c296a2fc4910c47b1a6e857276b3249ce',
    'content/settings/navigation.yaml': '8d3f49fbaac768791e5c00af8f385560a5992d4efc2c218fd8b071e7135de280',
    'content/settings/club.yaml': '49d22b3895852685045e6ee11629e8694de052fa5c561e050c2a3bf6ca9753bb',
    'content/settings/site.yaml': '5ef5d7161eb4c9666c9b982c5ed372ee9df23c312fe0533c6060bb09d0a85c7a',
    'content/settings/appearance.yaml': '839e87d2e548e75c94e18849e69b1ef4f6a51aae8f59963d747fbab27e5e86c5',
    'content/pages/statuto-2006.yaml': '923d2ec0c9b58117cfec80e729517fcaac62505f66fb080be19967791bd0b43a',
    'content/pages/statuto-2023.yaml': '6fde8814aeb2364b913dbb18cc49fd8b94968cba578b60190d293c87af6a6e57',
    'content/pages/verbale-assemblea-costituente-2006.yaml': '41459d0fbf59e74580455f458e105c4b63b837095fbfadcf3abf0d67ee0def38',
    'content/pages/verbale-assemblea-straordinaria-26-11-2023.yaml': 'a2ca8d645c2bb51afdd3799cf10095c8b6e1737c2c29613ab7dff712190d3408',
}


def load_tables():
    spec = importlib.util.spec_from_file_location('wp_analyzer', ANALYZER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    sql = next(BACKUP.glob('*sql/*.sql'))
    wordpress = next(BACKUP.glob('*/domains/rovigoscacchi.it/public_html'))
    return module.parse_sql(sql), wordpress


def clean(value):
    return html.unescape(str(value or '')).replace('\u00a0', ' ').replace('\ufffd', '’').strip()


def slug(value):
    import unicodedata
    value = unicodedata.normalize('NFKD', clean(value)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', value)).strip('-')


class Markdown(HTMLParser):
    def __init__(self, media):
        super().__init__(convert_charrefs=True)
        self.media = media
        self.parts = []
        self.hrefs = []
        self.skip = 0
        self.list_depth = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('style', 'script'):
            self.skip += 1
        if self.skip:
            return
        if tag in ('p', 'div', 'section', 'article', 'blockquote'):
            self.parts.append('\n\n' if tag != 'blockquote' else '\n> ')
        elif re.fullmatch(r'h[1-6]', tag):
            self.parts.append('\n\n' + '#' * int(tag[1]) + ' ')
        elif tag == 'br':
            self.parts.append('  \n')
        elif tag in ('strong', 'b'):
            self.parts.append('**')
        elif tag in ('em', 'i'):
            self.parts.append('*')
        elif tag == 'a':
            self.hrefs.append(a.get('href', ''))
            self.parts.append('[')
        elif tag == 'img':
            src = self.media(a.get('src', ''))
            if src:
                self.parts.append(f"![{clean(a.get('alt'))}]({src})")
        elif tag in ('ul', 'ol'):
            self.list_depth += 1
            self.parts.append('\n')
        elif tag == 'li':
            self.parts.append('\n' + '  ' * max(0, self.list_depth - 1) + '- ')
        elif tag in ('iframe', 'video', 'source'):
            url = a.get('src', '')
            if url:
                self.parts.append('\n\n' + self.media(url) + '\n\n')
        elif tag in ('td', 'th'):
            self.parts.append(' | ')
        elif tag == 'tr':
            self.parts.append('\n')

    def handle_endtag(self, tag):
        if tag in ('style', 'script'):
            self.skip = max(0, self.skip - 1)
        if self.skip:
            return
        if tag in ('strong', 'b'):
            self.parts.append('**')
        elif tag in ('em', 'i'):
            self.parts.append('*')
        elif tag == 'a':
            href = self.hrefs.pop() if self.hrefs else ''
            self.parts.append('](' + self.media(href) + ')' if href else ']')
        elif tag in ('ul', 'ol'):
            self.list_depth = max(0, self.list_depth - 1)
            self.parts.append('\n')
        elif tag in ('p', 'div', 'section', 'article', 'blockquote', 'li') or re.fullmatch(r'h[1-6]', tag):
            self.parts.append('\n')

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(clean(data))

    def result(self):
        text = ''.join(self.parts)
        text = re.sub(r'[ \t]+\n', '\n', text)
        text = re.sub(r'\n{3,}', '\n\n', text)
        return text.strip()


def main():
    ap = argparse.ArgumentParser()
    ap.parse_args()
    tables, wordpress = load_tables()
    posts = {p['ID']: p for p in tables['wp_posts']}
    meta = collections.defaultdict(dict)
    for item in tables['wp_postmeta']:
        meta[item['post_id']][item['meta_key']] = item['meta_value']
    terms = {t['term_id']: t for t in tables['wp_terms']}
    tax = {t['term_taxonomy_id']: t for t in tables['wp_term_taxonomy']}
    relations = collections.defaultdict(list)
    for item in tables['wp_term_relationships']:
        if item['term_taxonomy_id'] in tax:
            relations[item['object_id']].append(tax[item['term_taxonomy_id']])
    options = {o['option_name']: o['option_value'] for o in tables['wp_options']}
    attachments = {p['ID']: p for p in posts.values() if p['post_type'] == 'attachment'}
    counts = collections.Counter()
    unresolved = collections.Counter()
    copied = set()
    files = []
    placeholders = {
        'home': 'title: Home\nstatus: draft\nsections: []\n',
        'navigation': 'menu: []\nfooter: ""\nfooter_links: []\n',
        'club': 'name: ""\nhours: []\nsocial: []\n',
        'site': 'name: ""\ndescription: ""\nurl: ""\nlanguage: it\ntimezone: Europe/Rome\nredirects: []\n',
    }

    def write(collection, filename, data):
        path = ROOT / 'content' / collection / (filename + '.yaml') if collection != 'settings' else ROOT / 'content' / 'settings' / (filename + '.yaml')
        if path.exists():
            old_text = path.read_text(encoding='utf-8').replace('\r\n', '\n')
            planned_text = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
            if old_text == planned_text:
                return
            relpath = path.relative_to(ROOT).as_posix()
            if hashlib.sha256(path.read_bytes()).hexdigest() == SAFE_REWRITE_SHA256.get(relpath):
                pass
            # The first run wrote numeric WordPress IDs as strings. Repair only
            # when every other byte of the parsed record is identical.
            else:
              try:
                old_record = json.loads(old_text)
                old_id = old_record.get('legacy', {}).get('wordpress_id')
                new_id = data.get('legacy', {}).get('wordpress_id')
                # Limited repairs of this import's original output are safe
                # only when no unrelated field has changed in Pages CMS.
                old_compare = json.loads(old_text)
                new_compare = json.loads(planned_text)
                if old_compare.get('legacy', {}).get('url', '').startswith(ORIGIN + '/portfolio/') and new_compare.get('legacy', {}).get('url', '').startswith(ORIGIN + '/partite/'):
                    old_compare['legacy']['url'] = new_compare['legacy']['url']
                if old_compare.get('seo') != new_compare.get('seo'):
                    old_compare['seo'] = new_compare.get('seo')
                    if old_compare['seo'] is None: old_compare.pop('seo')
                if old_compare == new_compare:
                    pass
                if isinstance(old_id, str) and old_id.isdigit() and new_id == int(old_id):
                    old_record['legacy']['wordpress_id'] = int(old_id)
                    if old_record != data and old_compare != new_compare:
                        raise FileExistsError(f'{path}: other data differs from import')
                elif old_compare != new_compare:
                    raise FileExistsError(f'{path}: existing CMS record differs from import')
              except json.JSONDecodeError:
                if collection != 'settings' or old_text != placeholders.get(filename):
                    raise FileExistsError(f'{path}: not a verified empty placeholder')
        path.parent.mkdir(parents=True, exist_ok=True)
        # JSON is a YAML subset, read and edited by Pages CMS as normal YAML.
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        files.append(path.relative_to(ROOT).as_posix())
        counts[collection] += 1

    def media_url(url):
        url = clean(url)
        if not url:
            return ''
        parsed = urlparse(url)
        if parsed.scheme in ('http', 'https') and parsed.netloc.lower() not in ('rovigoscacchi.it', 'www.rovigoscacchi.it'):
            return url
        path = unquote(parsed.path)
        marker = '/wp-content/uploads/'
        if marker not in path:
            if parsed.netloc.lower() in ('rovigoscacchi.it', 'www.rovigoscacchi.it'):
                return path or '/'
            return url
        rel = path.split(marker, 1)[1]
        if '..' in Path(rel).parts or Path(rel).suffix.lower() not in MEDIA_EXT:
            unresolved[rel] += 1
            return ''
        source = wordpress / 'wp-content' / 'uploads' / rel
        if not source.is_file() and source.suffix.lower() == '.pdf':
            alternative = source.with_name(source.name + '0')
            if alternative.is_file():
                source = alternative
        if not source.is_file():
            unresolved[rel] += 1
            return ''
        target = PUBLIC / rel
        if rel not in copied:
            target.parent.mkdir(parents=True, exist_ok=True)
            if not target.exists():
                shutil.copyfile(source, target)
            elif target.read_bytes() != source.read_bytes():
                raise RuntimeError(f'Existing media differs: {target}')
            copied.add(rel)
        return marker + rel

    def attachment(attachment_id):
        rel = meta[str(attachment_id)].get('_wp_attached_file')
        return media_url(ORIGIN + '/wp-content/uploads/' + rel) if rel else ''

    def markdown(source):
        # Gutenberg comments and WordPress block wrappers are removed by parser.
        source = re.sub(r'\[(?:/?(?:table|cz_[\w-]+|rpb[\w-]*)\b)[^\]]*\]', '', source or '', flags=re.I)
        converter = Markdown(media_url)
        converter.feed(source)
        return converter.result()

    def seo(post):
        seo_meta = meta[post['ID']]
        result = {}
        title = clean(seo_meta.get('_yoast_wpseo_title'))
        description = clean(seo_meta.get('_yoast_wpseo_metadesc'))
        substitutions = {'%%title%%': clean(post['post_title']), '%%sitename%%': clean(options.get('blogname')),
                         '%%sep%%': '–'}
        for token, replacement in substitutions.items():
            title = title.replace(token, replacement)
            description = description.replace(token, replacement)
        if title:
            result['title'] = title
        if description:
            result['description'] = description
        if seo_meta.get('_yoast_wpseo_meta-robots-noindex') == '1':
            result['noindex'] = True
        return result

    def legacy(post, url=None):
        return {'wordpress_id': int(post['ID']), 'url': url or ORIGIN + '/' + post['post_name'] + '/'}

    def sections(post):
        body = markdown(post['post_content'])
        blocks = [{'type': 'text', 'body': body}] if body else []
        pid = post['ID']
        if post['post_name'] == 'contattaci':
            return [{'type': 'contact', 'heading': 'Contatti', 'show_map_link': True}]
        if post['post_name'] == 'home':
            hero = body.split('LE ULTIME NOVITÀ', 1)[0].strip()
            history = body.split('Cenni storici', 1)[-1].strip()
            hero_images = re.findall(r'!\[[^\]]*\]\((/wp-content/uploads/[^)]+)\)', hero)
            hero = re.sub(r'!\[[^\]]*\]\(/wp-content/uploads/[^)]+\)', '', hero).strip()
            blocks = [{'type': 'text', 'heading': 'Il circolo', 'body': hero}]
            gallery = []
            verified_alts = {
                'DSC00627-scaled-1-scaled.jpg': 'Due giocatori di scacchi al tavolo durante un torneo, con altre partite sullo sfondo',
                'Mardimago-11-luglio-2010-011-scaled-1.jpg': "Due giocatori di scacchi si affrontano all'aperto mentre altre partite si svolgono ai tavoli vicini",
                'IMG-20191110-WA0003-scaled-1.jpg': 'Giocatori impegnati in più partite di scacchi in una sala',
            }
            for image in dict.fromkeys(hero_images):
                source_title = next((clean(a['post_title']) for a in attachments.values()
                                     if image.endswith('/' + (meta[a['ID']].get('_wp_attached_file') or '___'))), '')
                gallery.append({'image': image, 'alt': verified_alts.get(Path(image).name, source_title or 'Fotografia del circolo')})
            if gallery: blocks.append({'type': 'gallery', 'heading': 'Il circolo in immagini', 'images': gallery})
            blocks.append({'type': 'news_list', 'heading': 'Le ultime novità', 'limit': 6})
            service_cards = []
            try:
                elementor = json.loads(meta[pid].get('_elementor_data') or '[]')
                def gather(node):
                    if isinstance(node, dict):
                        if node.get('widgetType') == 'cz_service_box':
                            info = node.get('settings', {})
                            title = markdown(info.get('title', '')).replace('\n', ' ').strip()
                            target = media_url(info.get('link', {}).get('url', ''))
                            image = media_url(info.get('image', {}).get('url', ''))
                            if title and target:
                                card = {'title': title, 'link': {'label': title, 'url': target}}
                                if image: card['image'] = image
                                service_cards.append(card)
                        for child in node.values(): gather(child)
                    elif isinstance(node, list):
                        for child in node: gather(child)
                gather(elementor)
            except ValueError:
                unresolved['elementor:home'] += 1
            if service_cards:
                blocks.append({'type': 'cards', 'heading': 'Tornei e competizioni', 'items': service_cards})
            blocks.append({'type': 'games_list', 'heading': "L'archivio delle partite", 'limit': 6})
            if history: blocks.append({'type': 'text', 'heading': 'Cenni storici', 'body': history})
            return blocks
        embedded = re.findall(r'data-media-url=["\']([^"\']+)["\']', post['post_content'] or '', re.I)
        if embedded:
            refs = [doc_by_file.get(media_url(url)) for url in embedded]
            refs = [ref for ref in refs if ref]
            if refs: blocks.append({'type': 'documents', 'heading': clean(post['post_title']), 'documents': refs})
        if pid == options.get('page_for_posts') or post['post_name'] == 'blog':
            blocks.append({'type': 'news_list', 'heading': 'Notizie', 'limit': 100})
        if post['post_name'] in ('tutti-i-tornei', 'tornei-a-variazione-elo', 'grand-prix', 'tornei-promozionali', 'tornei-a-squadre'):
            category = {'tornei-a-variazione-elo': 'elo', 'grand-prix': 'grand-prix', 'tornei-promozionali': 'promozionali', 'tornei-a-squadre': 'squadre'}.get(post['post_name'], 'all')
            blocks.append({'type': 'tournament_list', 'heading': clean(post['post_title']), 'category': category, 'limit': 100})
        if post['post_name'] == 'partite':
            blocks.append({'type': 'games_list', 'heading': 'Partite', 'limit': 100})
        if post['post_name'] == 'galleria':
            try:
                nodes = json.loads(meta[pid].get('_elementor_data') or '[]')
                images = []
                def visit(node):
                    if isinstance(node, dict):
                        if node.get('widgetType') == 'cz_gallery':
                            for item in node.get('settings', {}).get('images', []):
                                image = media_url(item.get('url', ''))
                                if image:
                                    images.append({'image': image, 'alt': clean(attachments.get(str(item.get('id')), {}).get('post_title')) or 'Fotografia del circolo'})
                        for child in node.values(): visit(child)
                    elif isinstance(node, list):
                        for child in node: visit(child)
                visit(nodes)
                if images: blocks.append({'type': 'gallery', 'heading': 'Galleria', 'images': images})
            except (ValueError, TypeError):
                unresolved['elementor:galleria'] += 1
        return blocks

    # Taxonomy and category references.
    categories = {}
    for tx in tax.values():
        if tx['taxonomy'] != 'category':
            continue
        term = terms[tx['term_id']]
        if term['slug'] == 'uncategorized':
            continue
        filename = slug(term['slug'])
        categories[tx['term_taxonomy_id']] = 'content/categories/' + filename + '.yaml'
        write('categories', filename, {'title': clean(term['name']), 'description': clean(tx.get('description'))})

    # Public legal documents and linked PDFs receive their own editable records.
    doc_by_file = {}
    for post in attachments.values():
        rel = meta[post['ID']].get('_wp_attached_file')
        if not rel or Path(rel).suffix.lower() not in DOC_EXT:
            continue
        # A document is imported when an article/page/table links it, or if its
        # public WordPress parent is a published page/post.
        url = attachment(post['ID'])
        if not url:
            continue
        name = slug(Path(rel).stem) or 'documento'
        name = f'{name}-{post["ID"]}'
        doc_by_file[url] = 'content/documents/' + name + '.yaml'
        title = clean(post['post_title']) or Path(rel).stem
        lower = title.lower() + ' ' + rel.lower()
        kind = next((k for k in ('bando', 'classifica', 'statuto', 'verbale', 'delibera', 'safeguarding') if k in lower), 'altro')
        write('documents', name, {'title': title, 'status': 'published', 'file': url, 'kind': kind, 'description': markdown(post.get('post_content')), 'legacy': legacy(post, post.get('guid'))})

    # PGN from linked attachment or inline Gutenberg block.
    game_by_id = {}
    for post in posts.values():
        if post['post_type'] != 'portfolio' or post['post_status'] != 'publish':
            continue
        block_match = re.search(r'<!-- wp:rpb-chessboard/[^ ]+ (\{.*?\}) /-->', post['post_content'], re.S)
        block = None
        if block_match:
            try: block = json.loads(block_match.group(1))
            except ValueError: pass
        if block is None:
            match = re.search(r'<!-- wp:rpb[^ ]+ (\{.*?\}) /-->', post['post_content'], re.S)
            if match:
                try: block = json.loads(match.group(1))
                except ValueError: pass
        if block is None:
            unresolved['game:block:' + post['ID']] += 1
            continue
        pgn_file = attachment(block.get('attachmentId')) if block.get('attachmentId') else ''
        pgn_text = block.get('pgn', '')
        if not pgn_file and not pgn_text:
            unresolved['game:pgn:' + post['ID']] += 1
            continue
        pgn = pgn_text or (PUBLIC / pgn_file.removeprefix('/wp-content/uploads/')).read_text(encoding='utf-8-sig', errors='replace')
        headers = dict(re.findall(r'^\[(\w+)\s+"([^"]*)"\]', pgn, re.M))
        record = {'title': clean(post['post_title']), 'status': 'published', 'date': post['post_date'][:10],
                  'white': headers.get('White', ''), 'black': headers.get('Black', ''),
                  'event': headers.get('Event', ''), 'orientation': 'black' if block.get('flipped') else 'white',
                  'legacy': legacy(post, ORIGIN + '/partite/' + post['post_name'] + '/')}
        if headers.get('Result') in {'1-0', '0-1', '1/2-1/2', '*'}:
            record['result'] = headers['Result']
        if pgn_file: record['pgn_file'] = pgn_file
        else: record['pgn_text'] = pgn_text
        game_seo = seo(post)
        if game_seo: record['seo'] = game_seo
        write('games', post['post_name'], record)
        game_by_id[post['ID']] = 'content/games/' + post['post_name'] + '.yaml'

    # Original TablePress rows: title, date label, type, bando and classifica.
    tournament_files = []
    category_by_table = {'2698': 'elo', '2711': 'grand-prix', '2717': 'squadre', '2722': 'promozionali'}
    for table_id, category in category_by_table.items():
        table = posts[table_id]
        data = json.loads(table['post_content'])
        headers = [clean(x).lower() for x in data[0]]
        for index, row in enumerate(data[1:], 1):
            cells = dict(zip(headers, row))
            title = clean(cells.get('torneo'))
            name = slug(title) or f'torneo-{table_id}-{index}'
            name += f'-{table_id}-{index}'
            date_label = clean(cells.get('data'))
            record = {'title': title, 'status': 'published', 'category': category, 'date_label': date_label,
                      'legacy': {'wordpress_id': int(table_id), 'url': ORIGIN + '/' + {'elo':'tornei-a-variazione-elo','grand-prix':'grand-prix','squadre':'tornei-a-squadre','promozionali':'tornei-promozionali'}[category] + '/'}}
            d = re.fullmatch(r'(\d{1,2})/(\d{1,2})/(\d{4})', date_label)
            if d:
                try: record['start'] = dt.date(int(d[3]), int(d[2]), int(d[1])).isoformat()
                except ValueError: pass
            docs, links = [], []
            for label, kind in (('bandi', 'bando'), ('classifiche', 'classifica')):
                content = cells.get(label, '')
                for href, anchor in re.findall(r'<a\b[^>]*?href\s*=\s*["\']?([^\s"\'>]+)[^>]*>(.*?)</a>', content, re.I | re.S):
                    href = media_url(href.rstrip('\\'))
                    if href in doc_by_file:
                        docs.append(doc_by_file[href])
                    elif href:
                        links.append({'label': f'{kind.title()}: {clean(re.sub(r"<[^>]+>", "", anchor))}', 'url': href})
            if docs: record['documents'] = list(dict.fromkeys(docs))
            if links: record['links'] = links
            write('tournaments', name, record)
            tournament_files.append(name)

    # Published articles, categories and WordPress SEO metadata.
    for post in posts.values():
        if post['post_type'] != 'post' or post['post_status'] != 'publish':
            continue
        image = attachment(meta[post['ID']].get('_thumbnail_id')) if meta[post['ID']].get('_thumbnail_id') else ''
        body = markdown(post['post_content'])
        record = {'title': clean(post['post_title']), 'status': 'published', 'date': post['post_date'][:10],
                  'body': body, 'excerpt': clean(post['post_excerpt']) or re.sub(r'[#*\[\]()!]', '', body)[:240].strip()}
        if image: record['cover'] = {'image': image, 'alt': clean(post['post_title'])}
        refs = [categories[t['term_taxonomy_id']] for t in relations[post['ID']] if t['term_taxonomy_id'] in categories]
        if refs: record['categories'] = refs
        seo_data = seo(post)
        if seo_data: record['seo'] = seo_data
        record['legacy'] = legacy(post)
        write('news', post['post_name'], record)

    # Ordinary pages, including the two empty legal pages, which remain drafts.
    for post in posts.values():
        if post['post_type'] != 'page' or post['post_status'] != 'publish' or post['post_name'] in SKIP_PAGES:
            continue
        name = post['post_name']
        if name in RESERVED_PAGES:
            unresolved['reserved-page:' + name] += 1
            continue
        blocks = sections(post)
        record = {'title': clean(post['post_title']), 'status': 'published' if blocks else 'draft', 'sections': blocks,
                  'legacy': legacy(post)}
        seo_data = seo(post)
        if seo_data: record['seo'] = seo_data
        write('pages', name, record)

    home = posts[options['page_on_front']]
    home_data = {'title': clean(home['post_title']), 'status': 'published', 'sections': sections(home)}
    home_seo = seo(home)
    if home_seo: home_data['seo'] = home_seo
    write('settings', 'home', home_data)

    # WP primary menu is taxonomy term 262. Skip other demo/login menus.
    nav_items = [p for p in posts.values() if p['post_type'] == 'nav_menu_item' and p['post_status'] == 'publish'
                 and any(t['term_id'] == '262' for t in relations[p['ID']])]
    nav_items.sort(key=lambda p: int(p['menu_order']))
    by_id = {}
    for item in nav_items:
        info = meta[item['ID']]
        target = info.get('_menu_item_url', '')
        objid = info.get('_menu_item_object_id')
        if info.get('_menu_item_type') != 'custom' and objid in posts:
            target = ORIGIN + '/' + posts[objid]['post_name'] + '/'
        target = media_url(target)
        if target == '#': target = '/chi-siamo/' if slug(item['post_title']) == 'struttura' else '/'
        if target.startswith('/partite/slug/'):
            target = '/partite/'
        title = clean(item['post_title']) or clean(posts.get(objid, {}).get('post_title'))
        if title and target: by_id[item['ID']] = {'label': title, 'url': target}
    menu = []
    for item in nav_items:
        entry = by_id.get(item['ID'])
        if not entry: continue
        parent = meta[item['ID']].get('_menu_item_menu_item_parent', '0')
        if parent in by_id:
            by_id[parent].setdefault('children', []).append(entry)
        else: menu.append(entry)
    footer = posts.get('1587')
    footer_text = markdown(footer['post_content']) if footer else ''
    footer_heading = footer_text.split('### Sede Operativa', 1)[0].strip()
    footer_links = [{'label': email, 'url': 'mailto:' + email}
                    for email in dict.fromkeys(re.findall(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}', footer_text))]
    write('settings', 'navigation', {'menu': menu, 'footer': footer_heading, 'footer_links': footer_links})

    club = {'name': clean(options.get('blogname')), 'hours': [], 'social': []}
    contact = posts.get('17')
    if contact:
        plain = markdown(contact['post_content'])
        email = re.search(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}', plain)
        if email: club['email'] = email.group(0)
    club['address'] = 'Sede operativa: Via Maria Teresa Reato 45, 45030 San Martino di Venezze\nSede amministrativa: Piazza XX Settembre 3, 45100 Rovigo'
    club['map_url'] = 'https://www.google.com/maps/search/?api=1&query=Piazza+XX+Settembre+3%2C+Rovigo'
    club['image'] = media_url(ORIGIN + '/wp-content/uploads/2024/09/logo_def_idle.png')
    hours_page = next((p for p in posts.values() if p['post_type'] == 'page' and p['post_name'] == 'orari-del-circolo' and p['post_status'] == 'publish'), None)
    if hours_page:
        hours_body = markdown(hours_page['post_content'])
        by_day = collections.OrderedDict()
        for line in hours_body.splitlines():
            if line.startswith('- **') and ' - ' in line:
                day, detail = line.removeprefix('- **').replace('**', '').split(' - ', 1)
                by_day.setdefault(day, []).append(detail.strip())
        club['hours'] = [{'day': day, 'hours': '; '.join(details)} for day, details in by_day.items()]
        if 'Si ricorda' in hours_body:
            club['hours_notice'] = ('Si ricorda' + hours_body.split('Si ricorda', 1)[1].replace('**', '')).replace('CHIUSOIN', 'CHIUSO IN')
    write('settings', 'club', club)
    write('settings', 'appearance', {'primary_color': '#111111', 'accent_color': '#FF7C0A'})
    redirects = [
        {'from': '/partite/slug/partite-dei-nostri-giovani/', 'to': '/partite/'},
        {'from': '/partite/slug/archivio-partite/', 'to': '/partite/'},
        {'from': '/category/il-club/', 'to': '/categoria/il-club/'},
        {'from': '/category/notizie-dal-mondo/', 'to': '/categoria/notizie-dal-mondo/'},
        {'from': '/category/tornei/', 'to': '/categoria/tornei/'},
        {'from': '/category/uncategorized/', 'to': '/blog/'},
    ]
    write('settings', 'site', {'name': clean(options.get('blogname')), 'description': clean(meta[home['ID']].get('_yoast_wpseo_metadesc')) or clean(options.get('blogdescription')),
                              'url': ORIGIN, 'language': 'it', 'timezone': 'Europe/Rome', 'redirects': redirects})

    report = {'records': dict(counts), 'media_copied': len(copied), 'media_bytes': sum((PUBLIC / x).stat().st_size for x in copied),
              'unresolved': dict(unresolved), 'files': files}
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    try: main()
    except Exception as error:
        print(f'Import failed: {error}', file=sys.stderr)
        raise
