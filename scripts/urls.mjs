// Indirizzi usati dal sito. I percorsi dei file caricati dal CMS possono contenere
// spazi e lettere accentate (es. /media/images/Stemma comune.jpg): vanno accettati
// e codificati, mai scartati in silenzio.
const encodeLocalPath = value => encodeURI(value.replace(/%(?![0-9a-f]{2})/gi, '%25')).replace(/%25([0-9a-f]{2})/gi, '%$1');

export function safeUrl(value) {
  const url = String(value ?? '').trim();
  if (!url || /[\u0000-\u001f<>"\\]/.test(url)) return '';
  if (/^\/(?!\/)/.test(url)) return encodeLocalPath(url);
  return /^(?:https:\/\/[^\s]+|mailto:[^\s]+|tel:[^\s]+|#[^\s]+)$/i.test(url) ? url : '';
}
