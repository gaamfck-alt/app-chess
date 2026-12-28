const Game = {
    chess: new Chess(),
    reset() {this.chess.reset();},
    getBoard() {return this.chess.board();},
    getTurn() {return this.chess.turn();},
    getLegalMoves(square) {return this.chess.moves({square: square, verbose: true});},
    isPromotionMove(from, to) {
        const piece = this.chess.get(from);
        if (!piece || piece.type !== "p") {return false;}
        return (piece.color === "w" && to[1] === "8") || (piece.color === "b" && to[1] === "1");
    },
    makeMove(from, to, promotion = "q") {return this.chess.move({from: from, to: to, promotion: promotion});},
    isGameOver() {return this.chess.game_over();},
    inCheck() {return this.chess.in_check();},
    getKingInCheckSquare() {
        if (!this.inCheck()) {return null;}
        const turn = this.getTurn();
        const board = this.getBoard();
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const cell = board[r][c];
                if (cell && cell.type === "k" && cell.color === turn) {return cell.square;}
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
