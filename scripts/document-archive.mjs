// Index editorially published documents, never every file present in storage.
const visible = record => record?.status === 'published' && record.seo?.noindex !== true;
const collator = new Intl.Collator('it', { sensitivity: 'base', numeric: true });

export function collectDocumentArchive(context) {
  const origin = new URL(context.settings.site.url).origin;
  const extensions = new Set(context.documentExtensions || ['pdf','doc','docx','odt','xls','xlsx','csv','txt']);
  const entries = new Map();
  const add = (item, source) => {
    if (!item || typeof item.file !== 'string') return;
    let url, decoded;
    try {
      url = new URL(item.file, origin);
      decoded = decodeURIComponent(url.pathname).normalize('NFC');
    } catch { return; }
    if (url.origin !== origin || url.search || url.hash || /[\\\x00-\x1f]/.test(decoded)) return;
    if (!decoded.startsWith('/media/documents/') && !decoded.startsWith('/wp-content/uploads/')) return;
    // Reject traversal before URL normalization could conceal it.
    try { if (decodeURIComponent(item.file).split(/[\\/]/).some(part => part === '..' || part === '.')) return; } catch { return; }
    const filename = decoded.split('/').at(-1);
    const extension = filename.split('.').at(-1).toLowerCase();
    if (!extensions.has(extension)) return;
    const title = String(item.title || item.label || '').trim();
    const existing = entries.get(decoded);
    const sourceLink = source?._url ? {title:source.title, url:source._url} : null;
    if (existing) {
      if (!existing.hasTitle && title) { existing.title = title; existing.hasTitle = true; }
      if (sourceLink && !existing.sources.some(link => link.url === sourceLink.url)) existing.sources.push(sourceLink);
      return;
    }
    entries.set(decoded, {file:url.pathname, url:url.href, filename, extension:extension.toUpperCase(), title:title || filename, hasTitle:Boolean(title), kind:item.kind || 'documento', sources:sourceLink ? [sourceLink] : []});
  };
  const addReference = (reference, source) => {
    const item = context.records.get(reference);
    if (visible(item)) add(item, source);
  };
  const fromContent = source => {
    if (!visible(source)) return;
    if (!source.hide_previous_documents) for (const ref of source.documents || []) addReference(ref, source);
    for (const item of source.attachments || []) add(item, source);
    for (const pdf of source.inline_pdfs || []) {
      if (pdf.file) add(pdf, source);
      else if (pdf.document) addReference(pdf.document, source);
    }
    for (const block of source.sections || []) {
      if (block.type === 'file_list' || block.type === 'documents') {
        for (const item of block.files || []) add(item, source);
        if (!block.hide_previous_documents) for (const ref of block.documents || []) addReference(ref, source);
      }
    }
  };
  // Collection titles take precedence over labels on attachments of the same file.
  for (const item of context.collections.documents || []) if (visible(item)) add(item);
  for (const name of ['pages','news','tournaments','courses','games']) for (const item of context.collections[name] || []) fromContent(item);
  fromContent(context.settings.home);
  return [...entries.values()].sort((a,b) => collator.compare(a.title,b.title) || collator.compare(a.filename,b.filename));
}
