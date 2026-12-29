const Board = {
    element: document.getElementById("chessboard"),
    selectedSquare: null,
    legalMoves: new Array(),
    flipped: false,
    locked: false,
    onMoveCallback: null,
    lastAnimatedKey: "",
    dragState: null,
    pieceSymbols: {
        w: {k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙"},
        b: {k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟"}
    },
    init(onMoveCallback) {
        this.onMoveCallback = onMoveCallback;
        this.element.addEventListener("dragstart", (e) => e.preventDefault());
        this.bindDragEvents();
        this.render();
    },
    setFlipped(isFlipped) {this.flipped = isFlipped;this.render();},
    setLocked(isLocked) {this.locked = isLocked;},
    clearSelection() {this.selectedSquare = null;this.legalMoves = new Array();},
    coordsToSquare(row, col) {return "abcdefgh".charAt(col) + (8 - row);},
    squareToVisualGrid(square, flipped) {
        const col = "abcdefgh".indexOf(square.charAt(0));
        const row = 8 - Number(square.charAt(1));
        return {r: flipped ? 7 - row : row, c: flipped ? 7 - col : col};
    },
    animatePieceSlide(boardEl, lastMove, flipped, skip) {
        if (!boardEl || !lastMove || skip) {return;}
        const targetSq = boardEl.querySelector(`.square[data-square="${lastMove.to}"]`);
        const glyph = targetSq ? targetSq.querySelector(".piece-glyph") : null;
        if (!glyph) {return;}
        const fromPos = this.squareToVisualGrid(lastMove.from, flipped);
        const toPos = this.squareToVisualGrid(lastMove.to, flipped);
        const dx = (fromPos.c - toPos.c) * 100;
        const dy = (fromPos.r - toPos.r) * 100;
        glyph.style.transition = "none";
        glyph.style.transform = `translate(${dx}%, ${dy}%)`;
        glyph.getBoundingClientRect();
        glyph.style.transition = "transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)";
        glyph.style.transform = "translate(0%, 0%)";
    },
    createGhost(color, type, x, y) {
        const ghost = document.createElement("div");
        ghost.className = `drag-ghost ${color === "b" ? "black-piece" : "white-piece"}`;
        ghost.textContent = this.pieceSymbols[color][type];
        ghost.style.left = `${x}px`;
        ghost.style.top = `${y}px`;
        document.body.appendChild(ghost);
        return ghost;
    },
    updateDragPosition(x, y) {
        const ds = this.dragState;
        if (!ds) {return;}
        if (!ds.moved && Math.hypot(x - ds.startX, y - ds.startY) > 4) {
            ds.moved = true;
            ds.ghost = this.createGhost(ds.color, ds.type, x, y);
            const srcGlyph = this.element.querySelector(`.square[data-square="${ds.from}"] .piece-glyph`);
            if (srcGlyph) {srcGlyph.classList.add("dragging-source");}
        }
        if (ds.ghost) {
            ds.ghost.style.left = `${x}px`;
            ds.ghost.style.top = `${y}px`;
            const el = document.elementFromPoint(x, y);
            const sqEl = el ? el.closest("#chessboard .square") : null;
            if (ds.lastOver !== sqEl) {
                if (ds.lastOver) {ds.lastOver.classList.remove("drag-over");}
                ds.lastOver = sqEl;
                if (sqEl) {sqEl.classList.add("drag-over");}
            }
        }
    },
    finishDrag(x, y) {
        const ds = this.dragState;
        if (!ds) {return;}
        this.dragState = null;
        if (ds.ghost && ds.ghost.parentNode) {ds.ghost.parentNode.removeChild(ds.ghost);}
        if (ds.lastOver) {ds.lastOver.classList.remove("drag-over");}
        const srcGlyph = this.element.querySelector(`.square[data-square="${ds.from}"] .piece-glyph`);
        if (srcGlyph) {srcGlyph.classList.remove("dragging-source");}
        if (!ds.moved) {return;}
        this.ignoreNextClick = true;
        setTimeout(() => {this.ignoreNextClick = false;}, 50);
        const el = document.elementFromPoint(x, y);
        const sqEl = el ? el.closest("#chessboard .square") : null;
        const toSq = sqEl ? sqEl.dataset.square : null;
        if (toSq && toSq !== ds.from && this.legalMoves.some(m => m.to === toSq)) {
            this.clearSelection();
            this.skipNextSlide = true;
            if (this.onMoveCallback) {this.onMoveCallback(ds.from, toSq);}
        }
    },
    bindDragEvents() {
        document.addEventListener("mousemove", (e) => this.updateDragPosition(e.clientX, e.clientY));
        document.addEventListener("mouseup", (e) => this.finishDrag(e.clientX, e.clientY));
        document.addEventListener("touchmove", (e) => {
            if (!this.dragState) {return;}
            const t = e.touches.item(0);
            if (t) {e.preventDefault();this.updateDragPosition(t.clientX, t.clientY);}
        }, {passive: false});
        document.addEventListener("touchend", (e) => {
            if (!this.dragState) {return;}
            const t = e.changedTouches.item(0);
            if (t) {this.finishDrag(t.clientX, t.clientY);}
        });
    },
    onSquarePress(square, x, y) {
        if (this.locked || Game.isGameOver()) {return;}
        const piece = Game.chess.get(square);
        if (!piece || piece.color !== Game.getTurn()) {return;}
        if (this.selectedSquare !== square) {
            this.selectedSquare = square;
            this.legalMoves = Game.getLegalMoves(square);
            this.render();
        }
        this.dragState = {from: square, color: piece.color, type: piece.type, startX: x, startY: y, moved: false, ghost: null, lastOver: null};
    },
    handleSquareClick(square) {
        if (this.ignoreNextClick || this.locked || Game.isGameOver()) {return;}
        const targetMove = this.legalMoves.find(m => m.to === square);
        if (targetMove && this.selectedSquare) {
            const from = this.selectedSquare;
            this.clearSelection();
            if (this.onMoveCallback) {this.onMoveCallback(from, square);}
            return;
        }
        const piece = Game.chess.get(square);
        if (piece && piece.color === Game.getTurn()) {
            if (this.selectedSquare === square) {this.clearSelection();}
            else {this.selectedSquare = square;this.legalMoves = Game.getLegalMoves(square);}
        } else {this.clearSelection();}
        this.render();
    },
    render() {
        const frag = document.createDocumentFragment();
        const boardState = Game.getBoard();
        const checkSquare = Game.getKingInCheckSquare();
        const lastMove = Game.getLastMove();
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const row = this.flipped ? 7 - r : r;
                const col = this.flipped ? 7 - c : c;
                const isLight = (row + col) % 2 === 0;
                const squareName = this.coordsToSquare(row, col);
                const squareEl = document.createElement("div");
                squareEl.dataset.square = squareName;
                squareEl.classList.add("square", isLight ? "light" : "dark");
                if (lastMove && (squareName === lastMove.from || squareName === lastMove.to)) {
                    squareEl.classList.add(isLight ? "last-move-light" : "last-move-dark");
                }
                if (squareName === this.selectedSquare) {squareEl.classList.add("selected");}
                if (squareName === checkSquare) {squareEl.classList.add("in-check");}
                const legalMove = this.legalMoves.find(m => m.to === squareName);
                if (legalMove) {squareEl.classList.add(legalMove.captured || legalMove.flags.includes("e") ? "legal-capture" : "legal-move");}
                if (c === 0) {
                    const rankSpan = document.createElement("span");
                    rankSpan.className = "coord-rank";
                    rankSpan.textContent = 8 - row;
                    squareEl.appendChild(rankSpan);
                }
                if (r === 7) {
                    const fileSpan = document.createElement("span");
                    fileSpan.className = "coord-file";
                    fileSpan.textContent = "abcdefgh".charAt(col);
                    squareEl.appendChild(fileSpan);
                }
                const cell = boardState.at(row).at(col);
                if (cell) {
                    const pieceSpan = document.createElement("span");
                    pieceSpan.className = `piece-glyph ${cell.color === "b" ? "black-piece" : "white-piece"}`;
                    pieceSpan.textContent = this.pieceSymbols[cell.color][cell.type];
                    squareEl.appendChild(pieceSpan);
                }
                squareEl.addEventListener("mousedown", (e) => {if (e.button === 0) {e.preventDefault();this.onSquarePress(squareName, e.clientX, e.clientY);}});
                squareEl.addEventListener("touchstart", (e) => {const t = e.touches.item(0);if (t) {this.onSquarePress(squareName, t.clientX, t.clientY);}}, {passive: true});
                squareEl.addEventListener("click", () => this.handleSquareClick(squareName));
                frag.appendChild(squareEl);
            }
        }
        this.element.innerHTML = "";
        this.element.appendChild(frag);
        const moveKey = lastMove ? `${Game.getHistory().length}_${lastMove.from}_${lastMove.to}` : "";
        if (moveKey && moveKey !== this.lastAnimatedKey) {
            this.lastAnimatedKey = moveKey;
            const skip = Boolean(this.skipNextSlide);
            this.skipNextSlide = false;
            this.animatePieceSlide(this.element, lastMove, this.flipped, skip);
        }
    }
};