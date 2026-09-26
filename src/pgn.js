const symbols = { wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙', bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟' };
for (const viewer of document.querySelectorAll('.game-viewer')) {
  const bytes = Uint8Array.from(atob(viewer.dataset.games), character => character.charCodeAt(0));
  const games = JSON.parse(new TextDecoder().decode(bytes));
  let game = 0;
  let ply = 0;
  let orientation = viewer.dataset.orientation || 'white';
  const board = viewer.querySelector('.game-board');
  const move = viewer.querySelector('.game-move');
  const comment = viewer.querySelector('.game-comment');
  const notation = viewer.querySelector('.game-notation');
  function draw() {
    const active = games[game];
    const rows = active.positions[ply].split(' ')[0].split('/');
    const squares = [];
    rows.forEach((row, rankIndex) => {
      let file = 0;
      for (const char of row) {
        if (/\d/.test(char)) file += Number(char);
        else {
          const color = char === char.toUpperCase() ? 'w' : 'b';
          squares.push({ file, rank: 7 - rankIndex, piece: symbols[color + char.toLowerCase()] });
          file += 1;
        }
      }
    });
    board.replaceChildren();
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        const file = orientation === 'white' ? column : 7 - column;
        const rank = orientation === 'white' ? 7 - row : row;
        const square = document.createElement('span');
        square.className = `square ${(file + rank) % 2 ? 'light' : 'dark'}`;
        square.textContent = squares.find(item => item.file === file && item.rank === rank)?.piece || '';
        square.setAttribute('aria-label', `${'abcdefgh'[file]}${rank + 1} ${square.textContent || 'vuota'}`);
        board.append(square);
      }
    }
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
    if (action === 'flip') orientation = orientation === 'white' ? 'black' : 'white';
    draw();
  }));
  viewer.tabIndex = 0;
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); ply = Math.min(games[game].moves.length, ply + 1); draw(); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); ply = Math.max(0, ply - 1); draw(); }
  });
  draw();
}
