const PuzzleGenerator = {
    recentFens: new Array(), counter: 0, files: "abcdefgh", pieceValues: {p: 1, n: 3, b: 3, r: 5, q: 9, k: 0},
    sq(col, row) {return this.files.charAt(col) + String(row + 1);},
    randInt(min, max) {return Math.floor(Math.random() * (max - min + 1)) + min;},
    pick(arr) {return arr.at(Math.floor(Math.random() * arr.length));},

    buildFenFromMap(pieceMap, turn = "w")
       {const rows = new Array();
        for (let r = 7; r >= 0; r--)
           {let line = ""; let empty = 0;
            for (let c = 0; c < 8; c++)
               {const p = pieceMap[this.sq(c, r)];
                if (!p) {empty += 1;}
                else {if (empty > 0) {line += String(empty);empty = 0;} line += p;}}
            if (empty > 0) {line += String(empty);}
            rows.push(line);}
        return `${rows.join("/")} ${turn} - - 0 1`;},

    isStructurallyValid(fen)
       {const c = new Chess();
        if (!c.load(fen) || c.game_over()) {return false;}
        const board = c.board(); let wk = null; let bk = null;
        for (let r = 0; r < 8; r++)
           {for (let f = 0; f < 8; f++)
               {const cell = board.at(r).at(f);
                if (cell && cell.type === "k") {if (cell.color === "w") {wk = {r, f};} else {bk = {r, f};}}}}
        if (!wk || !bk || Math.max(Math.abs(wk.r - bk.r), Math.abs(wk.f - bk.f)) < 2) {return false;}
        const parts = fen.split(" "); parts[1] = c.turn() === "w" ? "b" : "w";
        const testOpp = new Chess();
        return !(testOpp.load(parts.join(" ")) && testOpp.in_check());},

    getMaterialBalance(fen)
       {const b = new Chess(fen).board(); let diff = 0;
        for (let r = 0; r < 8; r++)
           {for (let f = 0; f < 8; f++)
               {const cell = b.at(r).at(f);
                if (cell) {diff += (cell.color === "w" ? 1 : -1) * this.pieceValues[cell.type];}}}
        return diff;},

    buildBackRankMate()
       {const kingCol = this.pick(new Array(1, 2, 5, 6));
        const rookCol = this.pick(new Array(0, 1, 2, 3, 4, 5, 6, 7).filter(c => Math.abs(c - kingCol) >= 2));
        const map = {};
        map[this.sq(kingCol, 7)] = "k"; map[this.sq(kingCol, 6)] = "p";
        if (kingCol > 0) {map[this.sq(kingCol - 1, 6)] = "p";}
        if (kingCol < 7) {map[this.sq(kingCol + 1, 6)] = "p";}
        map[this.sq(rookCol, 0)] = "R"; map[this.sq(kingCol, 0)] = "K";
        return {topic: "Mate en 1", level: 1, title: "Mate del pasillo", goal: "Da jaque mate en 1 jugada aprovechando la última fila.", fen: this.buildFenFromMap(map, "w"), hint: "Lleva tu torre hasta la octava fila.", explanation: "¡Jaque mate! El rey negro queda atrapado detrás de sus propios peones.", checkMatch: (mv) => mv.san.endsWith("#")};},

    buildQueenKingMate()
       {const kingCol = this.randInt(1, 6);
        const queenCol = this.pick(new Array(0, 1, 6, 7).filter(c => Math.abs(c - kingCol) >= 2));
        const map = {};
        map[this.sq(kingCol, 7)] = "k"; map[this.sq(kingCol, 5)] = "K"; map[this.sq(queenCol, 6)] = "Q";
        return {topic: "Mate en 1", level: 1, title: "Mate de dama y rey", goal: "Remata con jaque mate en 1 jugada.", fen: this.buildFenFromMap(map, "w"), hint: "Acerca tu dama frente al rey rival apoyada por tu propio rey.", explanation: "¡Jaque mate! La dama da mate protegida por su rey.", checkMatch: (mv) => mv.san.endsWith("#")};},

    buildKnightFork()
       {const fc = this.pick(new Array(2, 3, 4, 5)); const fr = this.pick(new Array(5, 6));
        const targets = new Array({dc: -2, dr: 1}, {dc: 2, dr: 1}, {dc: -1, dr: 2}, {dc: 1, dr: 2}, {dc: -2, dr: -1}, {dc: 2, dr: -1});
        const validT = targets.filter(t => fc + t.dc >= 0 && fc + t.dc <= 7 && fr + t.dr >= 2 && fr + t.dr <= 7);
        if (validT.length < 2) {return null;}
        const t1 = validT.at(0); const t2 = validT.at(-1);
        const st = new Array({dc: -1, dr: -2}, {dc: 1, dr: -2}, {dc: -2, dr: -1}, {dc: 2, dr: -1}).find(s => fc + s.dc >= 0 && fc + s.dc <= 7 && fr + s.dr >= 1 && fr + s.dr <= 5);
        if (!st) {return null;}
        const map = {};
        map[this.sq(fc + t1.dc, fr + t1.dr)] = "k"; map[this.sq(fc + t2.dc, fr + t2.dr)] = this.pick(new Array("r", "q"));
        map[this.sq(fc + st.dc, fr + st.dr)] = "N"; map[this.sq(this.pick(new Array(0, 7)), 0)] = "K";
        return {topic: "Tenedores", level: 1, title: "Tenedor de caballo", goal: "Aplica un doble ataque con tu caballo para ganar material.", fen: this.buildFenFromMap(map, "w"), hint: `Busca un salto de caballo hacia ${this.sq(fc, fr)} que ataque rey y pieza a la vez.`, explanation: "¡Golpe táctico! Tu caballo ataca simultáneamente al rey y a la pieza mayor.", checkMatch: (mv) => mv.san.startsWith("N") && mv.san.includes("+")};},

    buildBishopPin()
       {const pat = this.pick(new Array({k: "e8", p: "d7", bFrom: "d1", bTo: "Ba4", wk: "e1", piece: "r"}, {k: "e8", p: "f7", bFrom: "f1", bTo: "Bh5", wk: "e1", piece: "r"}, {k: "d8", p: "e7", bFrom: "e1", bTo: "Bh4", wk: "d1", piece: "n"}, {k: "f8", p: "e7", bFrom: "e1", bTo: "Bb4", wk: "f1", piece: "r"}, {k: "g8", p: "f7", bFrom: "f1", bTo: "Bc4", wk: "g1", piece: "n"}));
        const map = {}; map[pat.k] = "k"; map[pat.p] = pat.piece; map[pat.bFrom] = "B"; map[pat.wk] = "K";
        return {topic: "Clavadas", level: 2, title: "Clavada absoluta de alfil", goal: "Clava la pieza negra contra su rey usando tu alfil.", fen: this.buildFenFromMap(map, "w"), hint: "Alinea tu alfil en la misma diagonal que el rey y su pieza defensora.", explanation: "¡Excelente! La pieza negra queda clavada frente a su rey y no puede moverse.", checkMatch: (mv) => mv.san === pat.bTo};},

    buildEndgamePromotion()
       {const pawnCol = this.pick(new Array(0, 1, 2, 5, 6, 7)); const kingCol = pawnCol <= 3 ? 6 : 1;
        const map = {}; map[this.sq(pawnCol, 6)] = "P"; map[this.sq(kingCol, 6)] = "k"; map[this.sq(pawnCol <= 3 ? 2 : 5, 3)] = "K";
        return {topic: "Finales", level: 2, title: "Coronación en el final", goal: "Corona tu peón pasado antes de que el rey rival llegue.", fen: this.buildFenFromMap(map, "w"), hint: "Promociona tu peón en la octava fila.", explanation: "¡Bien jugado! El rey negro está demasiado lejos para frenar la coronación.", checkMatch: (mv) => mv.san.includes("=Q") || mv.san.includes("=R")};},

    buildDiscoveredCheck()
       {const pat = this.pick(new Array({k: "e8", bFrom: "e5", q: "b8", r: "e1", wk: "g1", sol: "Bxb8+"}, {k: "d8", bFrom: "d5", q: "g8", r: "d1", wk: "g1", sol: "Bxg8+"}, {k: "e8", bFrom: "e4", q: "a8", r: "e1", wk: "g1", sol: "Bxa8+"}, {k: "c8", bFrom: "c5", q: "f8", r: "c1", wk: "g1", sol: "Bxf8+"}));
        const map = {}; map[pat.k] = "k"; map[pat.bFrom] = "B"; map[pat.q] = "q"; map[pat.r] = "R"; map[pat.wk] = "K";
        return {topic: "Descubiertas", level: 3, title: "Jaque descubierto", goal: "Retira tu alfil descubriendo jaque con la torre y ataca la dama rival.", fen: this.buildFenFromMap(map, "w"), hint: "Mueve el alfil hacia una casilla que amenace directamente a la dama negra.", explanation: "¡Gran táctica! La torre da jaque descubierto mientras tu alfil captura la dama en la siguiente jugada.", checkMatch: (mv) => mv.san.startsWith("B") && mv.san.includes("+")};},

    createCandidate(topicFilter, levelFilter)
       {const builders = new Array({topic: "Mate en 1", level: 1, fn: () => this.buildBackRankMate()}, {topic: "Mate en 1", level: 1, fn: () => this.buildQueenKingMate()}, {topic: "Tenedores", level: 1, fn: () => this.buildKnightFork()}, {topic: "Clavadas", level: 2, fn: () => this.buildBishopPin()}, {topic: "Finales", level: 2, fn: () => this.buildEndgamePromotion()}, {topic: "Descubiertas", level: 3, fn: () => this.buildDiscoveredCheck()});
        const filtered = builders.filter(b => (!topicFilter || topicFilter === "Todos" || b.topic === topicFilter) && (!levelFilter || levelFilter === "progressive" || String(b.level) === String(levelFilter)));
        return this.pick(filtered.length ? filtered : builders).fn();},

    getFallbackPuzzle(topicFilter)
       {const list = typeof TRAINING_PUZZLES !== "undefined" ? TRAINING_PUZZLES : new Array();
        const match = list.filter(p => !topicFilter || topicFilter === "Todos" || p.topic === topicFilter);
        const base = this.pick(match.length ? match : list); this.counter += 1;
        return {...base, id: `inf-fb-${this.counter}`, isInfinite: true};},

    generateValidatedPuzzle(topicFilter, levelFilter, callback)
       {let attempts = 0;
        const tryNext = () =>
           {if (attempts >= 14) {callback(this.getFallbackPuzzle(topicFilter));return;}
            attempts += 1;
            const cand = this.createCandidate(topicFilter, levelFilter);
            if (!cand || !cand.fen || this.recentFens.includes(cand.fen) || !this.isStructurallyValid(cand.fen)) {tryNext();return;}
            if (cand.topic !== "Mate en 1" && cand.topic !== "Finales" && Math.abs(this.getMaterialBalance(cand.fen)) > 2) {tryNext();return;}
            Engine.analyzePuzzleCandidates(cand.fen, (results) =>
               {if (!results || !results.length) {callback(this.getFallbackPuzzle(topicFilter));return;}
                results.sort((a, b) => b.moverCp - a.moverCp);
                const best = results.at(0);
                if (!best || (!best.isMate && best.moverCp < 350)) {tryNext();return;}
                const validMoves = results.filter(r => best.isMate ? (r.isMate && cand.checkMatch(r)) : (r.moverCp >= 350 && (best.moverCp - r.moverCp) <= 85 && cand.checkMatch(r)));
                if (!validMoves.length || validMoves.length > 4) {tryNext();return;}
                this.recentFens.push(cand.fen);
                if (this.recentFens.length > 25) {this.recentFens.shift();}
                this.counter += 1;
                callback({id: `inf-${Date.now()}-${this.counter}`, topic: cand.topic, level: cand.level, title: `${cand.title} (∞)`, goal: cand.goal, fen: cand.fen, steps: 
                new Array({player: validMoves.map(v => v.san)}), hint: cand.hint, explanation: cand.explanation, isInfinite: true});});};tryNext();}};