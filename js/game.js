const Game = {
    chess: new Chess(),
    pieceValues: {p: 1, n: 3, b: 3, r: 5, q: 9, k: 0},
    reset() {this.chess.reset();},
    loadPgn(pgn) {return this.chess.load_pgn(pgn);},
    getPgn() {return this.chess.pgn();},
    getBoard() {return this.chess.board();},
    getTurn() {return this.chess.turn();},
    getHistory() {return this.chess.history({verbose: true});},
    getLastMove() {
        const hist = this.getHistory();
        return hist.length ? hist.at(-1) : null;
    },
    getLegalMoves(square) {return this.chess.moves({square: square, verbose: true});},
    isPromotionMove(from, to) {
        const piece = this.chess.get(from);
        if (!piece || piece.type !== "p") {return false;}
        return (piece.color === "w" && to.charAt(1) === "8") || (piece.color === "b" && to.charAt(1) === "1");
    },
    makeMove(from, to, promotion = "q") {return this.chess.move({from: from, to: to, promotion: promotion});},
    isGameOver() {return this.chess.game_over();},
    inCheck() {return this.chess.in_check();},
    getCapturedAndMaterial() {
        const capturedByWhite = new Array();
        const capturedByBlack = new Array();
        let whiteScore = 0;
        let blackScore = 0;
        const board = this.getBoard();
        const initialCounts = {p: 8, n: 2, b: 2, r: 2, q: 1};
        const currentCounts = {w: {p: 0, n: 0, b: 0, r: 0, q: 0}, b: {p: 0, n: 0, b: 0, r: 0, q: 0}};
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const cell = board.at(r).at(c);
                if (cell && cell.type !== "k") {
                    currentCounts[cell.color][cell.type] += 1;
                    if (cell.color === "w") {whiteScore += this.pieceValues[cell.type];}
                    else {blackScore += this.pieceValues[cell.type];}
                }
            }
        }
        new Array("q", "r", "b", "n", "p").forEach(t => {
            const lostBlack = Math.max(0, initialCounts[t] - currentCounts.b[t]);
            const lostWhite = Math.max(0, initialCounts[t] - currentCounts.w[t]);
            for (let i = 0; i < lostBlack; i++) {capturedByWhite.push(t);}
            for (let i = 0; i < lostWhite; i++) {capturedByBlack.push(t);}
        });
        return {w: capturedByWhite, b: capturedByBlack, diffW: whiteScore - blackScore, diffB: blackScore - whiteScore};
    },
    getKingInCheckSquare() {
        if (!this.inCheck()) {return null;}
        const turn = this.getTurn();
        const board = this.getBoard();
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const cell = board.at(r).at(c);
                if (cell && cell.type === "k" && cell.color === turn) {
                    return "abcdefgh".charAt(c) + (8 - r);
                }
            }
        }
        return null;
    },
    getStatusText() {
        const turnLabel = this.getTurn() === "w" ? "blancas" : "negras";
        if (this.chess.in_checkmate()) {return `Jaque mate. Ganan ${this.getTurn() === "w" ? "negras" : "blancas"}`;}
        if (this.chess.in_stalemate()) {return "Tablas por rey ahogado";}
        if (this.chess.in_threefold_repetition()) {return "Tablas por triple repetición";}
        if (this.chess.insufficient_material()) {return "Tablas por material insuficiente";}
        if (this.chess.in_draw()) {return "Tablas";}
        if (this.inCheck()) {return `Turno de ${turnLabel} (Jaque)`;}
        return `Turno de ${turnLabel}`;
    }
};
