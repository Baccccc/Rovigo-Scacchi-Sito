// Il editor di Pages CMS salva il testo sottolineato come ++testo++.
// Questa regola lo trasforma in <u>testo</u> invece di mostrare i segni «+».
const PLUS = 0x2b;

function tokenize(state, silent) {
  if (silent || state.src.charCodeAt(state.pos) !== PLUS) return false;
  const scan = state.scanDelims(state.pos, true);
  if (scan.length < 2) return false;
  for (let i = 0; i < Math.floor(scan.length / 2); i++) {
    const token = state.push('text', '', 0);
    token.content = '++';
    state.delimiters.push({ marker: PLUS, length: 0, jump: i * 2, token: state.tokens.length - 1, end: -1, open: scan.can_open, close: scan.can_close });
  }
  state.pos += scan.length;
  return true;
}

function pair(state, delimiters) {
  for (let i = delimiters.length - 1; i >= 0; i--) {
    const start = delimiters[i];
    if (start.marker !== PLUS || start.end === -1) continue;
    const end = delimiters[start.end];
    Object.assign(state.tokens[start.token], { type: 'u_open', tag: 'u', nesting: 1, markup: '++', content: '' });
    Object.assign(state.tokens[end.token], { type: 'u_close', tag: 'u', nesting: -1, markup: '++', content: '' });
  }
}

export default function underlinePlugin(md) {
  md.inline.ruler.before('emphasis', 'underline', tokenize);
  md.inline.ruler2.before('emphasis', 'underline', state => {
    pair(state, state.delimiters);
    for (const meta of state.tokens_meta || []) if (meta?.delimiters) pair(state, meta.delimiters);
  });
}
