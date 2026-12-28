const Engine = {
    worker: null,
    isReady: false,
    isThinking: false,
    pendingTimer: null,
    onBestMoveCallback: null,
    levelConfig: {
        200: {skill: 0, depth: 1, moveTime: 120, blunderChance: 0.45},
        400: {skill: 1, depth: 2, moveTime: 180, blunderChance: 0.30},
        600: {skill: 3, depth: 3, moveTime: 250, blunderChance: 0.18},
        800: {skill: 5, depth: 4, moveTime: 350, blunderChance: 0.08},
        1000: {skill: 7, depth: 6, moveTime: 450, blunderChance: 0.00}
    },
    init() {
        try {
            this.worker = new Worker("js/stockfish.js");
            this.worker.onmessage = (e) => this.handleMessage(e.data);
            this.worker.onerror = (err) => console.error("Error en Worker Stockfish:", err);
            this.send("uci");
        } catch (err) {
            console.error("No se pudo iniciar Stockfish:", err);
        }
    },
    send(cmd) {
        if (this.worker) {this.worker.postMessage(cmd);}
    },
    getHumanDelayMs(remainingTimeSec) {
        const roll = Math.random();
        let delayMs;
        if (roll < 0.02) {delayMs = 5000 + Math.random() * 5000;}
        else if (roll < 0.15) {delayMs = 3000 + Math.random() * 2000;}
        else {delayMs = 1000 + Math.random() * 2000;}
        if (remainingTimeSec > 0) {
            const maxAllowedMs = Math.max(400, (remainingTimeSec - 1) * 1000);
            delayMs = Math.min(delayMs, maxAllowedMs);
        }
        return Math.round(delayMs);
    },
    handleMessage(line) {
        if (typeof line !== "string") {return;}
        if (line === "uciok") {
            this.isReady = true;
            this.send("isready");
        } else if (line.startsWith("bestmove")) {
            const parts = line.split(" ");
            const moveStr = parts[1];
            if (this.onBestMoveCallback && moveStr && moveStr !== "(none)") {
                const cb = this.onBestMoveCallback;
                this.onBestMoveCallback = null;
                cb(moveStr);
            }
        }
    },
    requestMove(fen, level, remainingTimeSec, callback) {
        const cfg = this.levelConfig[level] || this.levelConfig[600];
        const totalDelay = this.getHumanDelayMs(remainingTimeSec);
        const startTime = Date.now();
        this.isThinking = true;
        const finishWithDelay = (moveStr) => {
            const elapsed = Date.now() - startTime;
            const waitLeft = Math.max(0, totalDelay - elapsed);
            this.pendingTimer = setTimeout(() => {
                this.pendingTimer = null;
                this.isThinking = false;
                callback(moveStr);
            }, waitLeft);
        };
        if (!this.worker || !this.isReady || Math.random() < cfg.blunderChance) {
            const randomMove = this.getRandomLegalMove();
            if (randomMove) {
                finishWithDelay(randomMove);
                return;
            }
        }
        this.onBestMoveCallback = (bestMove) => finishWithDelay(bestMove);
        this.send("stop");
        this.send(`setoption name Skill Level value ${cfg.skill}`);
        this.send(`position fen ${fen}`);
        this.send(`go depth ${cfg.depth} movetime ${cfg.moveTime}`);
    },
    getRandomLegalMove() {
        const moves = Game.chess.moves({verbose: true});
        if (!moves.length) {return null;}
        const pick = moves[Math.floor(Math.random() * moves.length)];
        return pick.from + pick.to + (pick.promotion || "");
    },
    stop() {
        if (this.pendingTimer) {
            clearTimeout(this.pendingTimer);
            this.pendingTimer = null;
        }
        this.isThinking = false;
        this.onBestMoveCallback = null;
        this.send("stop");
    }
};
