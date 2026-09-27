import { Chessboard, COLOR } from '/assets/cm-chessboard/Chessboard.js';

for (const viewer of document.querySelectorAll('.game-viewer')) {
  const bytes = Uint8Array.from(atob(viewer.dataset.games), character => character.charCodeAt(0));
  const games = JSON.parse(new TextDecoder().decode(bytes));
  let game = 0;
  let ply = 0;
  let orientation = viewer.dataset.orientation || 'white';
  const boardElement = viewer.querySelector('.game-board');
  const chessboard = new Chessboard(boardElement, {
    position: games[0].positions[0],
    orientation: orientation === 'black' ? COLOR.black : COLOR.white,
    assetsUrl: '/assets/cm-chessboard/',
    style: { animationDuration: 0 }
  });
  const move = viewer.querySelector('.game-move');
  const comment = viewer.querySelector('.game-comment');
  const notation = viewer.querySelector('.game-notation');
  const fullscreen = viewer.querySelector('.game-fullscreen');
  fullscreen.hidden = !viewer.requestFullscreen || !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === viewer) await document.exitFullscreen();
      else await viewer.requestFullscreen();
    } catch { /* Keep the inline viewer available if the browser rejects fullscreen. */ }
  });
  document.addEventListener('fullscreenchange', () => {
    const expanded = document.fullscreenElement === viewer;
    fullscreen.textContent = expanded ? 'Esci da schermo intero' : 'Schermo intero';
    fullscreen.setAttribute('aria-label', expanded ? 'Esci dalla partita a schermo intero' : 'Apri la partita a schermo intero');
    fullscreen.setAttribute('aria-pressed', String(expanded));
    if (!document.fullscreenElement) fullscreen.focus();
  });
  function draw() {
    const active = games[game];
    chessboard.setPosition(active.positions[ply]);
    boardElement.querySelector('svg')?.setAttribute('aria-label',
      ply ? `Scacchiera dopo la mossa ${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'} ${active.moves[ply - 1]}` : 'Scacchiera nella posizione iniziale');
    move.textContent = ply ? `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'} ${active.moves[ply - 1]}` : 'Posizione iniziale';
    comment.textContent = active.comments.find(item => item.fen === active.positions[ply])?.comment || '';
    comment.hidden = !comment.textContent;
    notation.replaceChildren();
    active.moves.forEach((san, index) => {
      if (index % 2 === 0) {
        const number = document.createElement('span');
        number.className = 'move-number';
        number.textContent = `${Math.floor(index / 2) + 1}.`;
        notation.append(number);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = san;
      if (index + 1 === ply) button.className = 'current';
      button.addEventListener('click', () => { ply = index + 1; draw(); });
      notation.append(button);
    });
  }
  viewer.querySelector('.game-selector')?.addEventListener('change', event => { game = Number(event.target.value); ply = 0; draw(); });
  viewer.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => {
    const action = button.dataset.step;
    if (action === 'first') ply = 0;
    if (action === 'back') ply = Math.max(0, ply - 1);
    if (action === 'next') ply = Math.min(games[game].moves.length, ply + 1);
    if (action === 'last') ply = games[game].moves.length;
    if (action === 'flip') {
      orientation = orientation === 'white' ? 'black' : 'white';
      chessboard.setOrientation(orientation === 'black' ? COLOR.black : COLOR.white);
    }
    draw();
  }));
  viewer.tabIndex = 0;
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); ply = Math.min(games[game].moves.length, ply + 1); draw(); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); ply = Math.max(0, ply - 1); draw(); }
  });
  draw();
}
