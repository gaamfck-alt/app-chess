const Board = {
    element: document.getElementById("chessboard"),
    selectedSquare: null,
    legalMoves: [],
    flipped: false,
    locked: false,
    onMoveCallback: null,
    pieceSymbols: {
        w: {k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙"},
        b: {k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟"}
    },
    init(onMoveCallback) {
        this.onMoveCallback = onMoveCallback;
        this.render();
    },
    setFlipped(isFlipped) {
        this.flipped = isFlipped;
        this.render();
    },
    setLocked(isLocked) {
        this.locked = isLocked;
    },
    clearSelection() {
        this.selectedSquare = null;
        this.legalMoves = [];
    },
    coordsToSquare(row, col) {
        const files = "abcdefgh";
        return files[col] + (8 - row);
    },
    handleSquareClick(square) {
        if (this.locked || Game.isGameOver()) {return;}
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
            else {
                this.selectedSquare = square;
                this.legalMoves = Game.getLegalMoves(square);
            }
        } else {this.clearSelection();}
        this.render();
    },
    render() {
        this.element.innerHTML = "";
        const boardState = Game.getBoard();
        const checkSquare = Game.getKingInCheckSquare();
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const row = this.flipped ? 7 - r : r;
                const col = this.flipped ? 7 - c : c;
                const squareName = this.coordsToSquare(row, col);
                const squareEl = document.createElement("div");
                squareEl.classList.add("square", (row + col) % 2 === 0 ? "light" : "dark");
                if (squareName === this.selectedSquare) {squareEl.classList.add("selected");}
                if (squareName === checkSquare) {squareEl.classList.add("in-check");}
                const legalMove = this.legalMoves.find(m => m.to === squareName);
                if (legalMove) {squareEl.classList.add(legalMove.captured || legalMove.flags.includes("e") ? "legal-capture" : "legal-move");}
                const cell = boardState[row][col];
                if (cell) {
                    squareEl.textContent = this.pieceSymbols[cell.color][cell.type];
                    squareEl.classList.add(cell.color === "b" ? "black-piece" : "white-piece");
                }
                squareEl.addEventListener("click", () => this.handleSquareClick(squareName));
                this.element.appendChild(squareEl);
            }
        }
    }
};
