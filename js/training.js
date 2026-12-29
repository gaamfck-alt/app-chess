const Training = {
    chess: new Chess(),
    puzzles: TRAINING_PUZZLES,
    currentPuzzle: null,
    stepIndex: 0,
    filterMode: "progressive",
    filterTopic: "Todos",
    selectedSquare: null,
    legalMoves: new Array(),
    solvedCurrent: false,
    failedCurrent: false,
    busy: false,
    dragState: null,
    ignoreNextClick: false,
    init() {
        const boardEl = document.getElementById("training-board");
        if (boardEl) {boardEl.addEventListener("dragstart", (e) => e.preventDefault());}
        const levelSel = document.getElementById("training-level-filter");
        const topicSel = document.getElementById("training-topic-filter");
        const hintBtn = document.getElementById("training-hint-btn");
        const nextBtn = document.getElementById("training-next-btn");
        const resetBtn = document.getElementById("training-reset-btn");
        const weakBtn = document.getElementById("training-practice-weak");
        if (levelSel) {levelSel.addEventListener("change", () => {this.filterMode = levelSel.value;this.loadNextPuzzle();});}
        if (topicSel) {topicSel.addEventListener("change", () => {this.filterTopic = topicSel.value;this.loadNextPuzzle();});}
        if (hintBtn) {hintBtn.addEventListener("click", () => this.showHint());}
        if (nextBtn) {nextBtn.addEventListener("click", () => this.loadNextPuzzle());}
        if (resetBtn) {resetBtn.addEventListener("click", () => {Storage.resetTrainingProgress();this.filterTopic = "Todos";if (topicSel) {topicSel.value = "Todos";}this.renderStats();this.loadNextPuzzle();});}
        if (weakBtn) {weakBtn.addEventListener("click", () => this.practiceWeakTopic());}
        this.bindDragEvents();
        this.renderStats();
        this.loadNextPuzzle();
    },
    pickNextPuzzle() {
        const prog = Storage.getTrainingProgress();
        const recent = prog.recentIds || new Array();
        const queue = prog.retryQueue || new Array();
        let pool = this.puzzles.filter(p => {
            if (this.filterTopic !== "Todos" && p.topic !== this.filterTopic) {return false;}
            if (this.filterMode !== "progressive" && String(p.level) !== this.filterMode) {return false;}
            return true;
        });
        if (!pool.length) {pool = this.puzzles;}
        const dueRetryId = queue.find(id => !recent.slice(-2).includes(id) && pool.some(p => p.id === id));
        if (dueRetryId) {return pool.find(p => p.id === dueRetryId);}
        const unsolved = pool.filter(p => !prog.solved || !prog.solved.hasOwnProperty(p.id));
        const candidates = unsolved.length ? unsolved : pool;
        const nonRecent = candidates.filter(p => !recent.slice(-2).includes(p.id));
        const finalPool = nonRecent.length ? nonRecent : candidates;
        if (this.filterMode === "progressive") {
            finalPool.sort((a, b) => a.level - b.level);
            return finalPool.at(0);
        }
        return finalPool.at(Math.floor(Math.random() * finalPool.length));
    },
    loadNextPuzzle() {
        const puzzle = this.pickNextPuzzle();
        if (!puzzle) {return;}
        this.currentPuzzle = puzzle;
        this.stepIndex = 0;
        this.selectedSquare = null;
        this.legalMoves = new Array();
        this.solvedCurrent = false;
        this.failedCurrent = false;
        this.busy = false;
        this.chess.load(puzzle.fen);
        const prog = Storage.getTrainingProgress();
        const isRetry = (prog.retryQueue || new Array()).includes(puzzle.id);
        const levelNames = {1: "Nivel 1 · Básico", 2: "Nivel 2 · Intermedio", 3: "Nivel 3 · Avanzado"};
        document.getElementById("training-badge").textContent = `${puzzle.topic} · ${levelNames[puzzle.level] || "Nivel 1"}${isRetry ? " · Repaso de error" : ""}`;
        document.getElementById("training-title").textContent = puzzle.title;
        document.getElementById("training-goal").textContent = `Objetivo: ${puzzle.goal}`;
        const fb = document.getElementById("training-feedback");
        fb.className = "academy-feedback neutral";
        fb.textContent = "Arrastra o haz clic en la pieza para resolver el ejercicio.";
        this.renderStats();
        this.renderBoard();
    },
    showHint() {
        if (!this.currentPuzzle) {return;}
        const fb = document.getElementById("training-feedback");
        fb.className = "academy-feedback hint";
        fb.textContent = `Pista: ${this.currentPuzzle.hint}`;
    },
    practiceWeakTopic() {
        const weak = this.getWeakestTopic();
        if (!weak) {return;}
        this.filterTopic = weak.topic;
        this.filterMode = "progressive";
        const topicSel = document.getElementById("training-topic-filter");
        const levelSel = document.getElementById("training-level-filter");
        if (topicSel) {topicSel.value = weak.topic;}
        if (levelSel) {levelSel.value = "progressive";}
        this.loadNextPuzzle();
    },
    getWeakestTopic() {
        const prog = Storage.getTrainingProgress();
        const byTopic = prog.byTopic || {};
        let weakest = null;
        Object.keys(byTopic).forEach(topic => {
            const st = byTopic[topic];
            if (st && st.attempts >= 3) {
                const rate = st.hits / st.attempts;
                if (!weakest || rate < weakest.rate) {weakest = {topic: topic, rate: rate, attempts: st.attempts};}
            }
        });
        return weakest;
    },
    recordOutcome(isHit) {
        const puzzle = this.currentPuzzle;
        if (!puzzle) {return;}
        const prog = Storage.getTrainingProgress();
        prog.attempts = (prog.attempts || 0) + 1;
        if (!prog.byTopic[puzzle.topic]) {prog.byTopic[puzzle.topic] = {attempts: 0, hits: 0};}
        prog.byTopic[puzzle.topic].attempts += 1;
        prog.recentIds = (prog.recentIds || new Array()).filter(id => id !== puzzle.id);
        prog.recentIds.push(puzzle.id);
        if (prog.recentIds.length > 6) {prog.recentIds = prog.recentIds.slice(-6);}
        prog.retryQueue = prog.retryQueue || new Array();
        if (isHit) {
            prog.hits = (prog.hits || 0) + 1;
            prog.byTopic[puzzle.topic].hits += 1;
            prog.streak = (prog.streak || 0) + 1;
            if (prog.streak > (prog.bestStreak || 0)) {prog.bestStreak = prog.streak;}
            prog.solved[puzzle.id] = true;
            prog.retryQueue = prog.retryQueue.filter(id => id !== puzzle.id);
        } else {
            prog.streak = 0;
                        this.justFailedStreak = true;
            if (!prog.retryQueue.includes(puzzle.id)) {prog.retryQueue.push(puzzle.id);}
        }
        Storage.saveTrainingProgress(prog);
        this.renderStats();
    },
    renderStats() {
        const prog = Storage.getTrainingProgress();
        const acc = prog.attempts > 0 ? `${Math.round((prog.hits / prog.attempts) * 100)}%` : "--%";
        const solvedCount = Object.keys(prog.solved || {}).length;
        const streakEl = document.getElementById("tr-stat-streak");
        const bestEl = document.getElementById("tr-stat-best");
        const accEl = document.getElementById("tr-stat-acc");
        const solvedEl = document.getElementById("tr-stat-solved");
        const queueEl = document.getElementById("tr-queue-count");
                this.updateFlameVisual(prog.streak || 0);
        if (streakEl) {streakEl.textContent = prog.streak || 0;}
        if (bestEl) {bestEl.textContent = prog.bestStreak || 0;}
        if (accEl) {accEl.textContent = acc;}
        if (solvedEl) {solvedEl.textContent = `${solvedCount}/${this.puzzles.length}`;}
        if (queueEl) {queueEl.textContent = `${(prog.retryQueue || new Array()).length} en repaso`;}
        const topicListEl = document.getElementById("training-topic-stats");
        if (topicListEl) {
            const topics = new Array("Mate en 1", "Tenedores", "Clavadas", "Finales", "Mate en 2");
            topicListEl.innerHTML = topics.map(t => {
                const st = (prog.byTopic && prog.byTopic[t]) ? prog.byTopic[t] : {attempts: 0, hits: 0};
                const pct = st.attempts > 0 ? `${Math.round((st.hits / st.attempts) * 100)}%` : "--%";
                return `<div class="topic-stat-row"><span>${t}</span><span>${st.hits}/${st.attempts} (${pct})</span></div>`;
            }).join("");
        }
        const recTextEl = document.getElementById("training-rec-text");
        const weakBtn = document.getElementById("training-practice-weak");
        const weak = this.getWeakestTopic();
        if (recTextEl && weakBtn) {
            if (weak) {
                recTextEl.textContent = `Tema recomendado a reforzar: ${weak.topic} (${Math.round(weak.rate * 100)}% de acierto en ${weak.attempts} intentos).`;
                weakBtn.classList.remove("hidden");
            } else {
                const totalAtt = prog.attempts || 0;
                recTextEl.textContent = totalAtt < 3 ? `Completa al menos 3 intentos en un tema para activar recomendaciones.` : `Buen ritmo. Sigue practicando temas con al menos 3 intentos para detectar áreas de mejora.`;
                weakBtn.classList.add("hidden");
            }
        }
    },
        updateFlameVisual(streak) {
        const flame = document.getElementById("tr-streak-flame");
        if (!flame) {return;}
        if (streak <= 0) {
            if (this.justFailedStreak && !flame.classList.contains("hidden")) {
                this.justFailedStreak = false;
                flame.classList.add("extinguish");
                setTimeout(() => {flame.className = "streak-flame hidden";}, 450);
            } else {
                flame.className = "streak-flame hidden";
            }
            return;
        }
        this.justFailedStreak = false;
                const tier = streak >= 25 ? "tier-5" : (streak >= 15 ? "tier-4" : (streak >= 10 ? "tier-3" : (streak >= 5 ? "tier-2" : "tier-1")));
        flame.className = `streak-flame ${tier}`;
    },

    coordsToSquare(row, col) {return "abcdefgh".charAt(col) + (8 - row);},
    getKingCheckSquare() {
        if (!this.chess.in_check()) {return null;}
        const turn = this.chess.turn();
        const b = this.chess.board();
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const cell = b.at(r).at(c);
                if (cell && cell.type === "k" && cell.color === turn) {return "abcdefgh".charAt(c) + (8 - r);}
            }
        }
        return null;
    },
    bindDragEvents() {
        document.addEventListener("mousemove", (e) => this.updateDrag(e.clientX, e.clientY));
        document.addEventListener("mouseup", (e) => this.endDrag(e.clientX, e.clientY));
        document.addEventListener("touchmove", (e) => {
            if (!this.dragState) {return;}
            const t = e.touches.item(0);
if (t) {e.preventDefault();this.updateDrag(t.clientX, t.clientY);}
}, {passive: false});
document.addEventListener("touchend", (e) => {
if (!this.dragState) {return;}
const t = e.changedTouches.item(0);
if (t) {this.endDrag(t.clientX, t.clientY);}
});
},
startDrag(square, x, y) {
if (this.solvedCurrent || this.busy) {return;}
const piece = this.chess.get(square);
if (!piece || piece.color !== this.chess.turn()) {return;}
if (this.selectedSquare !== square) {
this.selectedSquare = square;
this.legalMoves = this.chess.moves({square: square, verbose: true});
this.renderBoard();
}
this.dragState = {from: square, color: piece.color, type: piece.type, startX: x, startY: y, moved: false, ghost: null, lastOver: null};
},
updateDrag(x, y) {
const ds = this.dragState;
if (!ds) {return;}
const boardEl = document.getElementById("training-board");
if (!ds.moved && Math.hypot(x - ds.startX, y - ds.startY) > 4) {
ds.moved = true;
ds.ghost = Board.createGhost(ds.color, ds.type, x, y);
const src = boardEl ? boardEl.querySelector(`.square[data-square="${ds.from}"] .piece-glyph`) : null;
if (src) {src.classList.add("dragging-source");}
}
if (ds.ghost) {
ds.ghost.style.left = `${x}px`;
ds.ghost.style.top = `${y}px`;
const el = document.elementFromPoint(x, y);
const sqEl = el ? el.closest("#training-board .square") : null;
if (ds.lastOver !== sqEl) {
if (ds.lastOver) {ds.lastOver.classList.remove("drag-over");}
ds.lastOver = sqEl;
if (sqEl) {sqEl.classList.add("drag-over");}
}
}
},
endDrag(x, y) {
const ds = this.dragState;
if (!ds) {return;}
this.dragState = null;
if (ds.ghost && ds.ghost.parentNode) {ds.ghost.parentNode.removeChild(ds.ghost);}
if (ds.lastOver) {ds.lastOver.classList.remove("drag-over");}
const boardEl = document.getElementById("training-board");
const src = boardEl ? boardEl.querySelector(`.square[data-square="${ds.from}"] .piece-glyph`) : null;
if (src) {src.classList.remove("dragging-source");}
if (!ds.moved) {return;}
this.ignoreNextClick = true;
setTimeout(() => {this.ignoreNextClick = false;}, 50);
const el = document.elementFromPoint(x, y);
const sqEl = el ? el.closest("#training-board .square") : null;
const toSq = sqEl ? sqEl.dataset.square : null;
if (toSq && toSq !== ds.from && this.legalMoves.some(m => m.to === toSq)) {
this.selectedSquare = null;
this.legalMoves = new Array();
this.tryMove(ds.from, toSq);
}
},
handleSquareClick(square) {
if (this.ignoreNextClick || this.solvedCurrent || this.busy) {return;}
const targetMove = this.legalMoves.find(m => m.to === square);
if (targetMove && this.selectedSquare) {
const from = this.selectedSquare;
this.selectedSquare = null;
this.legalMoves = new Array();
this.tryMove(from, square);
return;
}
const piece = this.chess.get(square);
if (piece && piece.color === this.chess.turn()) {
if (this.selectedSquare === square) {this.selectedSquare = null;this.legalMoves = new Array();}
else {this.selectedSquare = square;this.legalMoves = this.chess.moves({square: square, verbose: true});}
} else {this.selectedSquare = null;this.legalMoves = new Array();}
this.renderBoard();
},
tryMove(from, to) {
const puzzle = this.currentPuzzle;
const step = puzzle ? puzzle.steps.at(this.stepIndex) : null;
const move = this.chess.move({from: from, to: to, promotion: "q"});
if (!move) {this.renderBoard();return;}
this.renderBoard();
const fb = document.getElementById("training-feedback");
if (step && step.player.includes(move.san)) {
if (step.reply) {
this.busy = true;
fb.className = "academy-feedback hint";
fb.textContent = `✓ Bien (${move.san}). El rival responde...`;
setTimeout(() => {
this.chess.move(step.reply);
this.stepIndex += 1;
this.busy = false;
fb.className = "academy-feedback neutral";
fb.textContent = "Completa la secuencia ganadora.";
this.renderBoard();
}, 520);
} else {
this.solvedCurrent = true;
if (!this.failedCurrent) {this.recordOutcome(true);}
fb.className = "academy-feedback success";
fb.textContent = `✓ ¡Resuelto! (${move.san}) — ${puzzle.explanation}`;
}
} else {
this.busy = true;
if (!this.failedCurrent) {this.failedCurrent = true;this.recordOutcome(false);}
fb.className = "academy-feedback error";
fb.textContent = `✗ ${move.san} no es la mejor jugada. Este ejercicio volverá más adelante en tu cola de repaso.`;
setTimeout(() => {
this.stepIndex = 0;
this.chess.load(puzzle.fen);
this.busy = false;
this.renderBoard();
}, 950);
}
},
renderBoard() {
const boardEl = document.getElementById("training-board");
if (!boardEl) {return;}
const frag = document.createDocumentFragment();
const boardState = this.chess.board();
const checkSq = this.getKingCheckSquare();
const hist = this.chess.history({verbose: true});
const lastMove = hist.length ? hist.at(-1) : null;
for (let row = 0; row < 8; row++) {
for (let col = 0; col < 8; col++) {
const isLight = (row + col) % 2 === 0;
const squareName = this.coordsToSquare(row, col);
const sqEl = document.createElement("div");
sqEl.dataset.square = squareName;
sqEl.classList.add("square", isLight ? "light" : "dark");
if (lastMove && (squareName === lastMove.from || squareName === lastMove.to)) {
sqEl.classList.add(isLight ? "last-move-light" : "last-move-dark");
}
if (squareName === this.selectedSquare) {sqEl.classList.add("selected");}
if (squareName === checkSq) {sqEl.classList.add("in-check");}
const legal = this.legalMoves.find(m => m.to === squareName);
if (legal) {sqEl.classList.add(legal.captured || legal.flags.includes("e") ? "legal-capture" : "legal-move");}
if (col === 0) {
const rSpan = document.createElement("span");
rSpan.className = "coord-rank";
rSpan.textContent = 8 - row;
sqEl.appendChild(rSpan);
}
if (row === 7) {
const fSpan = document.createElement("span");
fSpan.className = "coord-file";
fSpan.textContent = "abcdefgh".charAt(col);
sqEl.appendChild(fSpan);
}
const cell = boardState.at(row).at(col);
if (cell) {
const pSpan = document.createElement("span");
pSpan.className = `piece-glyph ${cell.color === "b" ? "black-piece" : "white-piece"}`;
pSpan.textContent = Board.pieceSymbols[cell.color][cell.type];
sqEl.appendChild(pSpan);
}
sqEl.addEventListener("mousedown", (e) => {if (e.button === 0) {e.preventDefault();this.startDrag(squareName, e.clientX, e.clientY);}});
sqEl.addEventListener("touchstart", (e) => {const t = e.touches.item(0);if (t) {this.startDrag(squareName, t.clientX, t.clientY);}}, {passive: true});
sqEl.addEventListener("click", () => this.handleSquareClick(squareName));
frag.appendChild(sqEl);
}
}
boardEl.innerHTML = "";
boardEl.appendChild(frag);
}
};