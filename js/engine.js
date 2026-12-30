const Engine = {
    worker: null, isReady: false, isThinking: false, pendingTimer: null, mode: "idle", requestId: 0, lastScoreCp: 0,
    onBestMoveCallback: null, onEvalCallback: null, onPuzzleCallback: null,
    levelConfig:
       {200: {skill: 0, depth: 1, moveTime: 120, blunderChance: 0.45},
        400: {skill: 1, depth: 2, moveTime: 180, blunderChance: 0.30},
        600: {skill: 3, depth: 3, moveTime: 250, blunderChance: 0.18},
        800: {skill: 5, depth: 4, moveTime: 350, blunderChance: 0.08},
        1000: {skill: 7, depth: 6, moveTime: 450, blunderChance: 0.00}},

    init()
       {try
           {this.worker = new Worker("js/stockfish.js");
            this.worker.onmessage = (e) => this.handleMessage(e.data);
            this.worker.onerror = (err) => console.error("Error Stockfish:", err);
            this.send("uci");}
        catch (err) {console.error("No se pudo iniciar Stockfish:", err);}},

    send(cmd) {if (this.worker) {this.worker.postMessage(cmd);}},

    getHumanDelayMs(remainingTimeSec)
       {const roll = Math.random();
        let delayMs = roll < 0.02 ? 5000 + Math.random() * 5000 : (roll < 0.15 ? 3000 + Math.random() * 2000 : 1000 + Math.random() * 2000);
        if (remainingTimeSec > 0) {delayMs = Math.min(delayMs, Math.max(400, (remainingTimeSec - 1) * 1000));}
        return Math.round(delayMs);},

    handleMessage(line)
       {if (typeof line !== "string") {return;}
        if (line === "uciok") {this.isReady = true;this.send("isready");return;}
        if (line.startsWith("info ") && line.includes(" score "))
           {const cpMatch = line.match(/score cp (-?\d+)/);
            const mateMatch = line.match(/score mate (-?\d+)/);
            if (cpMatch) {this.lastScoreCp = Number(cpMatch[1]);}
            else if (mateMatch) {const m = Number(mateMatch[1]);this.lastScoreCp = m > 0 ? (10000 - m * 10) : (-10000 - m * 10);}
            return;}
        if (line.startsWith("bestmove"))
           {const moveStr = line.split(" ")[1];
            if (this.mode === "play" && this.onBestMoveCallback && moveStr && moveStr !== "(none)")
               {const cb = this.onBestMoveCallback;this.onBestMoveCallback = null;this.mode = "idle";cb(moveStr);}
            else if (this.mode === "eval" && this.onEvalCallback)
               {const cb = this.onEvalCallback;this.onEvalCallback = null;this.mode = "idle";cb(this.lastScoreCp);}
            else if (this.mode === "puzzle" && this.onPuzzleCallback)
               {const cb = this.onPuzzleCallback;this.onPuzzleCallback = null;this.mode = "idle";cb(this.lastScoreCp, moveStr);}}},

    requestMove(fen, level, remainingTimeSec, callback)
       {const cfg = this.levelConfig[level] || this.levelConfig[600];
        const totalDelay = this.getHumanDelayMs(remainingTimeSec);
        const startTime = Date.now();
        this.isThinking = true;this.onEvalCallback = null;this.onPuzzleCallback = null;this.requestId += 1;
        const finishWithDelay = (moveStr) =>
           {const waitLeft = Math.max(0, totalDelay - (Date.now() - startTime));
            this.pendingTimer = setTimeout(() => {this.pendingTimer = null;this.isThinking = false;callback(moveStr);}, waitLeft);};
        if (!this.worker || !this.isReady || Math.random() < cfg.blunderChance)
           {const randomMove = this.getRandomLegalMove();
            if (randomMove) {finishWithDelay(randomMove);return;}}
        this.mode = "play";
        this.onBestMoveCallback = (bestMove) => finishWithDelay(bestMove);
        this.send("stop");this.send(`setoption name Skill Level value ${cfg.skill}`);this.send(`position fen ${fen}`);this.send(`go depth ${cfg.depth} movetime ${cfg.moveTime}`);},

    evaluatePosition(fen, turnColor, callback)
       {if (!this.worker || !this.isReady || this.isThinking) {return;}
        this.mode = "eval";this.lastScoreCp = 0;
        this.onEvalCallback = (rawCp) => callback(turnColor === "w" ? rawCp : -rawCp);
        this.send("stop");this.send("setoption name Skill Level value 20");this.send(`position fen ${fen}`);this.send("go depth 6 movetime 160");},

    evalSinglePosition(fen, reqId, depth, moveTime, callback)
       {if (!this.worker || !this.isReady || this.isThinking || reqId !== this.requestId) {callback(null);return;}
        this.mode = "puzzle";this.lastScoreCp = 0;
        this.onPuzzleCallback = (rawCp) => {if (reqId !== this.requestId) {callback(null);return;}callback(rawCp);};
        this.send("stop");this.send("setoption name Skill Level value 20");this.send(`position fen ${fen}`);this.send(`go depth ${depth} movetime ${moveTime}`);},

    analyzePuzzleCandidates(fen, callback)
       {if (!this.worker || !this.isReady || this.isThinking) {callback(null);return;}
        const tempChess = new Chess();
        if (!tempChess.load(fen)) {callback(null);return;}
        const legalMoves = tempChess.moves({verbose: true});
        if (!legalMoves.length || legalMoves.length > 28) {callback(null);return;}
        this.requestId += 1;
        const reqId = this.requestId;
        const results = new Array();
        let idx = 0;
        const evalNext = () =>
           {if (reqId !== this.requestId) {callback(null);return;}
            if (idx >= legalMoves.length) {callback(results);return;}
            const mv = legalMoves.at(idx++);
            const sim = new Chess(fen);
            sim.move(mv);
            if (sim.in_checkmate()) {results.push({san: mv.san, uci: mv.from + mv.to + (mv.promotion || ""), moverCp: 10000, isMate: true});evalNext();return;}
            if (sim.in_draw() || sim.in_stalemate()) {results.push({san: mv.san, uci: mv.from + mv.to + (mv.promotion || ""), moverCp: 0, isMate: false});evalNext();return;}
            this.evalSinglePosition(sim.fen(), reqId, 8, 110, (oppCp) =>
               {if (oppCp === null) {callback(null);return;}
                results.push({san: mv.san, uci: mv.from + mv.to + (mv.promotion || ""), moverCp: -oppCp, isMate: -oppCp >= 9500});
                evalNext();});};
        evalNext();},

    cancelPuzzleAnalysis() {if (this.mode === "puzzle") {this.requestId += 1;this.mode = "idle";this.onPuzzleCallback = null;this.send("stop");}},

    getRandomLegalMove()
       {const moves = Game.chess.moves({verbose: true});
        if (!moves.length) {return null;}
        const pick = moves[Math.floor(Math.random() * moves.length)];
        return pick.from + pick.to + (pick.promotion || "");},

    stop()
       {if (this.pendingTimer) {clearTimeout(this.pendingTimer);this.pendingTimer = null;}
        this.isThinking = false;this.requestId += 1;this.mode = "idle";this.onBestMoveCallback = null;this.onEvalCallback = null;this.onPuzzleCallback = null;this.send("stop");}};
