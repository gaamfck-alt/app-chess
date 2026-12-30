const Training = {
    chess: new Chess(), puzzles: TRAINING_PUZZLES, currentPuzzle: null, stepIndex: 0,
    sourceMode: "catalog", filterMode: "progressive", filterTopic: "Todos", timerMode: "none",
    timerConfig: {none: {label: "Sin reloj", sec: 0}, "20": {label: "Fácil (20s)", sec: 20}, "10": {label: "Medio (10s)", sec: 10}, "6": {label: "Difícil (6s)", sec: 6}, "4": {label: "Extremo (4s)", sec: 4}, "2.5": {label: "Gran Maestro (2.5s)", sec: 2.5}},
    deadlineMs: 0, remainingMs: 0, timerRunning: false, timerRaf: null,
    selectedSquare: null, legalMoves: new Array(), solvedCurrent: false, failedCurrent: false, busy: false, dragState: null,

    init()
       {const boardEl = document.getElementById("training-board");
        if (boardEl) {boardEl.addEventListener("dragstart", (e) => e.preventDefault());}
        const sourceSel = document.getElementById("training-source-filter");
        const timerSel = document.getElementById("training-timer-filter");
        const levelSel = document.getElementById("training-level-filter");
        const topicSel = document.getElementById("training-topic-filter");
        const hintBtn = document.getElementById("training-hint-btn");
        const nextBtn = document.getElementById("training-next-btn");
        const resetBtn = document.getElementById("training-reset-btn");
        const weakBtn = document.getElementById("training-practice-weak");
        const histBtn = document.getElementById("training-history-toggle");
        if (sourceSel) {sourceSel.addEventListener("change", () => {this.sourceMode = sourceSel.value;this.loadNextPuzzle();});}
        if (timerSel) {timerSel.addEventListener("change", () => {this.timerMode = timerSel.value;this.loadNextPuzzle();});}
        if (levelSel) {levelSel.addEventListener("change", () => {this.filterMode = levelSel.value;this.loadNextPuzzle();});}
        if (topicSel) {topicSel.addEventListener("change", () => {this.filterTopic = topicSel.value;this.loadNextPuzzle();});}
        if (hintBtn) {hintBtn.addEventListener("click", () => this.showHint());}
        if (nextBtn) {nextBtn.addEventListener("click", () => this.loadNextPuzzle());}
        if (resetBtn) {resetBtn.addEventListener("click", () => {this.stopClock();Storage.resetTrainingProgress();this.filterTopic = "Todos";if (topicSel) {topicSel.value = "Todos";}this.renderStats();this.loadNextPuzzle();const panel = document.getElementById("training-history-panel");if (panel && !panel.classList.contains("hidden")) {this.renderHistoryPanel();}});}
        if (weakBtn) {weakBtn.addEventListener("click", () => this.practiceWeakTopic());}
        if (histBtn) {histBtn.addEventListener("click", () => this.toggleHistoryPanel());}
        document.addEventListener("visibilitychange", () => {if (!document.hidden && this.timerRunning) {this.tickClock();}});
        this.bindDragEvents();
        this.renderStats();
        this.renderHistoryPanel();
        this.loadNextPuzzle();},
    toggleHistoryPanel()
       {const panel = document.getElementById("training-history-panel");
        const btn = document.getElementById("training-history-toggle");
        if (!panel) {return;}
        const opening = panel.classList.contains("hidden");
        panel.classList.toggle("hidden", !opening);
        if (btn) {btn.textContent = opening ? "Ocultar historial" : "Ver historial";}
        if (opening) {this.renderHistoryPanel();}},

    startClock()
       {this.stopClock();
        const cfg = this.timerConfig[this.timerMode] || this.timerConfig.none;
        const box = document.getElementById("training-timer-bar-box");
        const txt = document.getElementById("training-timer-text");
        const fill = document.getElementById("training-timer-fill");
        if (cfg.sec <= 0)
           {if (box) {box.classList.add("hidden");}
            if (txt) {txt.textContent = "∞";}
            return;}
        if (box) {box.classList.remove("hidden");}
        if (fill) {fill.style.width = "100%";}
        this.remainingMs = cfg.sec * 1000;
        this.deadlineMs = performance.now() + this.remainingMs;
        this.timerRunning = true;
        this.tickClock();},

    pauseClock()
       {if (!this.timerRunning) {return;}
        this.remainingMs = Math.max(0, this.deadlineMs - performance.now());
        this.timerRunning = false;
        if (this.timerRaf) {cancelAnimationFrame(this.timerRaf);this.timerRaf = null;}},

    resumeClock()
       {const cfg = this.timerConfig[this.timerMode] || this.timerConfig.none;
        if (cfg.sec <= 0 || this.solvedCurrent || this.failedCurrent || this.remainingMs <= 0) {return;}
        this.deadlineMs = performance.now() + this.remainingMs;
        this.timerRunning = true;
        this.tickClock();},

    stopClock()
       {this.timerRunning = false;
        if (this.timerRaf) {cancelAnimationFrame(this.timerRaf);this.timerRaf = null;}},

    tickClock()
       {if (!this.timerRunning) {return;}
        const cfg = this.timerConfig[this.timerMode] || this.timerConfig.none;
        const left = Math.max(0, this.deadlineMs - performance.now());
        this.remainingMs = left;
        const txt = document.getElementById("training-timer-text");
        const fill = document.getElementById("training-timer-fill");
        if (txt) {txt.textContent = `${(left / 1000).toFixed(1)}s`;}
        if (fill && cfg.sec > 0) {fill.style.width = `${Math.round((left / (cfg.sec * 1000)) * 100)}%`;}
        if (left <= 0) {this.handleTimeout();return;}
        this.timerRaf = requestAnimationFrame(() => this.tickClock());},

    handleTimeout()
       {this.stopClock();
        if (this.solvedCurrent || this.failedCurrent || !this.currentPuzzle) {return;}
        this.failedCurrent = true;
        this.busy = true;
        this.recordOutcome(false, "Tiempo agotado");
        const fb = document.getElementById("training-feedback");
        if (fb) {fb.className = "academy-feedback error";fb.textContent = "⏱ Tiempo agotado. Racha reiniciada; cargando siguiente reto...";}
        setTimeout(() => {this.busy = false;this.loadNextPuzzle();}, 1100);},

    pickCatalogPuzzle()
       {const prog = Storage.getTrainingProgress();
        const recent = prog.recentIds || new Array();
        const queue = prog.retryQueue || new Array();
        let pool = this.puzzles.filter(p => (this.filterTopic === "Todos" || p.topic === this.filterTopic) && (this.filterMode === "progressive" || String(p.level) === this.filterMode));
        if (!pool.length) {pool = this.puzzles;}
        const dueRetryId = queue.find(id => !recent.slice(-2).includes(id) && pool.some(p => p.id === id));
        if (dueRetryId) {return pool.find(p => p.id === dueRetryId);}
        const unsolved = pool.filter(p => !prog.solved || !prog.solved.hasOwnProperty(p.id));
        const candidates = unsolved.length ? unsolved : pool;
        const nonRecent = candidates.filter(p => !recent.slice(-2).includes(p.id));
        const finalPool = nonRecent.length ? nonRecent : candidates;
        if (this.filterMode === "progressive") {finalPool.sort((a, b) => a.level - b.level);return finalPool.at(0);}
        return finalPool.at(Math.floor(Math.random() * finalPool.length));},

    presentPuzzle(puzzle)
       {if (!puzzle) {return;}
        this.currentPuzzle = puzzle;
        this.stepIndex = 0;this.selectedSquare = null;this.legalMoves = new Array();
        this.solvedCurrent = false;this.failedCurrent = false;this.busy = false;
        this.chess.load(puzzle.fen);
        const prog = Storage.getTrainingProgress();
        const isRetry = !puzzle.isInfinite && (prog.retryQueue || new Array()).includes(puzzle.id);
        const levelNames = {1: "Nivel 1 · Básico", 2: "Nivel 2 · Intermedio", 3: "Nivel 3 · Avanzado"};
        document.getElementById("training-badge").textContent = `${puzzle.topic} · ${levelNames[puzzle.level] || "Nivel 1"}${isRetry ? " · Repaso" : ""}`;
        document.getElementById("training-title").textContent = puzzle.title;
        document.getElementById("training-goal").textContent = `Objetivo: ${puzzle.goal}`;
        const fb = document.getElementById("training-feedback");
        fb.className = "academy-feedback neutral";
        fb.textContent = "Arrastra o haz clic en la pieza para resolver el reto.";
        this.renderStats();
        this.renderBoard();
        this.startClock();},

    loadNextPuzzle()
       {this.stopClock();
        Engine.cancelPuzzleAnalysis();
        if (this.sourceMode === "infinite")
           {this.busy = true;
            const fb = document.getElementById("training-feedback");
            if (fb) {fb.className = "academy-feedback hint";fb.textContent = "Generando y validando reto táctico con Stockfish...";}
            PuzzleGenerator.generateValidatedPuzzle(this.filterTopic, this.filterMode, (puzzle) => this.presentPuzzle(puzzle));
            return;}
        this.presentPuzzle(this.pickCatalogPuzzle());},

    loadSpecificFailedPuzzle(item)
       {if (!item || !item.fen) {return;}
        this.presentPuzzle({id: item.id || `retry-${Date.now()}`, topic: item.topic, level: item.level || 1, title: `${item.title} (Repaso)`, goal: item.goal || "Encuentra la jugada ganadora.", fen: item.fen, steps: new Array({player: item.solutions || new Array()}), hint: item.hint || "Analiza las amenazas directas.", explanation: item.explanation || "¡Bien resuelto en el repaso!"});},

    showHint()
       {if (!this.currentPuzzle) {return;}
        const fb = document.getElementById("training-feedback");
        fb.className = "academy-feedback hint";
        fb.textContent = `Pista: ${this.currentPuzzle.hint}`;},

    practiceWeakTopic()
       {const weak = this.getWeakestTopic();
        if (!weak) {return;}
        this.filterTopic = weak.topic;this.filterMode = "progressive";
        const topicSel = document.getElementById("training-topic-filter");
        const levelSel = document.getElementById("training-level-filter");
        if (topicSel) {topicSel.value = weak.topic;}
        if (levelSel) {levelSel.value = "progressive";}
        this.loadNextPuzzle();},
getWeakestTopic()
{const prog = Storage.getTrainingProgress();
const byTopic = prog.byTopic || {};
let weakest = null;
Object.keys(byTopic).forEach(topic =>
{const st = byTopic[topic];
if (st && st.attempts >= 3 && (st.hits / st.attempts) < 0.85)
{const rate = st.hits / st.attempts;
if (!weakest || rate < weakest.rate) {weakest = {topic, rate, attempts: st.attempts};}}});
return weakest;},
recordOutcome(isHit, reason = "")
{const puzzle = this.currentPuzzle;
if (!puzzle) {return;}
const prog = Storage.getTrainingProgress();
prog.attempts = (prog.attempts || 0) + 1;
prog.attemptLog = Array.isArray(prog.attemptLog) ? prog.attemptLog : new Array();
prog.attemptLog.unshift({
id: puzzle.id,
title: puzzle.title,
topic: puzzle.topic,
level: puzzle.level,
result: isHit ? "success" : "failed",
reason: isHit ? "Resuelto" : (reason || "Jugada incorrecta"),
timerMode: this.timerMode,
date: new Date().toISOString()
});
prog.attemptLog = prog.attemptLog.slice(0, 30);
if (!prog.byTopic[puzzle.topic]) {prog.byTopic[puzzle.topic] = {attempts: 0, hits: 0};}
prog.byTopic[puzzle.topic].attempts += 1;
prog.byDifficulty = prog.byDifficulty || {};
if (!prog.byDifficulty[this.timerMode]) {prog.byDifficulty[this.timerMode] = {attempts: 0, hits: 0};}
prog.byDifficulty[this.timerMode].attempts += 1;
prog.recentIds = (prog.recentIds || new Array()).filter(id => id !== puzzle.id);
prog.recentIds.push(puzzle.id);
if (prog.recentIds.length > 6) {prog.recentIds = prog.recentIds.slice(-6);}
prog.retryQueue = prog.retryQueue || new Array();
if (isHit)
{prog.hits = (prog.hits || 0) + 1;
prog.byTopic[puzzle.topic].hits += 1;
prog.byDifficulty[this.timerMode].hits += 1;
prog.streak = (prog.streak || 0) + 1;
if (prog.streak > (prog.bestStreak || 0)) {prog.bestStreak = prog.streak;}
if (puzzle.isInfinite) {prog.infiniteSolved = (prog.infiniteSolved || 0) + 1;}
else {prog.solved[puzzle.id] = true;}
prog.retryQueue = prog.retryQueue.filter(id => id !== puzzle.id);}
else
{if ((prog.streak || 0) > 0)
{prog.bestStreaks = prog.bestStreaks || new Array();
prog.bestStreaks.push({streak: prog.streak, date: new Date().toLocaleDateString()});
prog.bestStreaks.sort((a, b) => b.streak - a.streak);
prog.bestStreaks = prog.bestStreaks.slice(0, 5);}
prog.streak = 0;
this.justFailedStreak = true;
if (!puzzle.isInfinite && !prog.retryQueue.includes(puzzle.id)) {prog.retryQueue.push(puzzle.id);}
prog.failedLog = prog.failedLog || new Array();
const firstStep = puzzle.steps && puzzle.steps.at(0);
prog.failedLog.unshift({id: puzzle.id, title: puzzle.title, topic: puzzle.topic, level: puzzle.level, fen: puzzle.fen, goal: puzzle.goal, hint: puzzle.hint, explanation: puzzle.explanation, solutions: firstStep ? firstStep.player : new Array(), reason: reason || "Jugada incorrecta"});
prog.failedLog = prog.failedLog.slice(0, 10);}
Storage.saveTrainingProgress(prog);
this.renderStats();
const panel = document.getElementById("training-history-panel");
if (panel && !panel.classList.contains("hidden")) {this.renderHistoryPanel();}},
renderStats()
{const prog = Storage.getTrainingProgress();
const acc = prog.attempts > 0 ? `${Math.round((prog.hits / prog.attempts) * 100)}%` : "--%";
const totalSolved = Object.keys(prog.solved || {}).length + (prog.infiniteSolved || 0);
const streakEl = document.getElementById("tr-stat-streak");
const bestEl = document.getElementById("tr-stat-best");
const accEl = document.getElementById("tr-stat-acc");
const solvedEl = document.getElementById("tr-stat-solved");
const attemptsEl = document.getElementById("tr-total-attempts");
const hitsEl = document.getElementById("tr-total-correct");
const queueEl = document.getElementById("tr-queue-count");
if (streakEl) {streakEl.textContent = prog.streak || 0;}
this.updateFlameVisual(prog.streak || 0);
if (bestEl) {bestEl.textContent = prog.bestStreak || 0;}
if (accEl) {accEl.textContent = acc;}
if (solvedEl) {solvedEl.textContent = totalSolved;}
if (attemptsEl) {attemptsEl.textContent = prog.attempts || 0;}
if (hitsEl) {hitsEl.textContent = prog.hits || 0;}
if (queueEl) {queueEl.textContent = `${(prog.retryQueue || new Array()).length} en repaso`;}
const topicListEl = document.getElementById("training-topic-stats");
if (topicListEl)
{const topics = new Array("Mate en 1", "Tenedores", "Clavadas", "Finales", "Mate en 2", "Descubiertas");
topicListEl.innerHTML = topics.map(t =>
{const st = (prog.byTopic && prog.byTopic[t]) ? prog.byTopic[t] : {attempts: 0, hits: 0};
const pct = st.attempts > 0 ? `${Math.round((st.hits / st.attempts) * 100)}%` : "--%";
return `<div class="topic-stat-row"><span>${t}</span><span>${st.hits}/${st.attempts} (${pct})</span></div>`;}).join("");}
const recTextEl = document.getElementById("training-rec-text");
const weakBtn = document.getElementById("training-practice-weak");
const weak = this.getWeakestTopic();
if (recTextEl && weakBtn)
{if (weak) {recTextEl.textContent = `Tema a reforzar: ${weak.topic} (${Math.round(weak.rate * 100)}% en ${weak.attempts} intentos).`;weakBtn.classList.remove("hidden");}
else {recTextEl.textContent = (prog.attempts || 0) < 3 ? "Completa al menos 3 intentos en un tema para activar recomendaciones." : "Buen ritmo. Sigue practicando temas para calibrar recomendaciones.";weakBtn.classList.add("hidden");}}},
renderHistoryPanel()
{const box = document.getElementById("training-history-content");
if (!box) {return;}
const prog = Storage.getTrainingProgress();
const topStreaks = (prog.bestStreaks || new Array()).slice();
if ((prog.streak || 0) > 0) {topStreaks.push({streak: prog.streak, date: "Actual"});}
topStreaks.sort((a, b) => b.streak - a.streak);
const streaksHtml = topStreaks.length ? topStreaks.slice(0, 5).map((s, i) => `<div class="topic-stat-row"><span>#${i + 1} Racha de ${s.streak}</span><span>${s.date}</span></div>`).join("") : `<div class="empty-hist-mini">Aún sin rachas registradas</div>`;
const diffHtml = Object.keys(this.timerConfig).map(k =>
{const st = (prog.byDifficulty && prog.byDifficulty[k]) ? prog.byDifficulty[k] : {attempts: 0, hits: 0};
const pct = st.attempts > 0 ? `${Math.round((st.hits / st.attempts) * 100)}%` : "--%";
return `<div class="topic-stat-row"><span>${this.timerConfig[k].label}</span><span>${st.hits}/${st.attempts} (${pct})</span></div>`;}).join("");
const strong = new Array(); const weakTopics = new Array();
Object.keys(prog.byTopic || {}).forEach(t =>
{const st = prog.byTopic[t];
if (st && st.attempts >= 3)
{const r = st.hits / st.attempts;
if (r >= 0.8) {strong.push(`${t} (${Math.round(r * 100)}%)`);}
else if (r < 0.75) {weakTopics.push(`${t} (${Math.round(r * 100)}%)`);}}});
const failed = prog.failedLog || new Array();
const failedHtml = failed.length ? failed.map((f, idx) => `<div class="failed-item-row"><div><strong>${f.title}</strong><small>${f.topic} · ${f.reason}</small></div><button class="btn-small" data-fail-idx="${idx}" type="button">Practicar</button></div>`).join("") : `<div class="empty-hist-mini">Sin fallos recientes</div>`;
box.innerHTML = `<div class="hist-block"><h4>Mejores rachas</h4>${streaksHtml}</div><div class="hist-block"><h4>Rendimiento por dificultad</h4>${diffHtml}</div><div class="hist-block"><h4>Balance por temas</h4><p class="rec-text"><strong>Fuertes:</strong> ${strong.length ? strong.join(", ") : "Mín. 3 intentos"}</p><p class="rec-text"><strong>Débiles:</strong> ${weakTopics.length ? weakTopics.join(", ") : "Ninguno detectado"}</p></div><div class="hist-block"><h4>Últimos fallados</h4>${failedHtml}</div>`;
const attemptBlock = document.createElement("div");
attemptBlock.className = "hist-block personal-history";
const attemptHeading = document.createElement("h4");
attemptHeading.textContent = "Historial personal de retos";
attemptBlock.appendChild(attemptHeading);
const attempts = Array.isArray(prog.attemptLog) ? prog.attemptLog : new Array();
if (!attempts.length) {
const empty = document.createElement("p");
empty.className = "empty-hist-mini";
empty.textContent = "Tus retos resueltos y fallidos aparecerán aquí.";
attemptBlock.appendChild(empty);
} else {
const attemptList = document.createElement("div");
attemptList.className = "personal-history-list";
attempts.forEach((attempt) => {
const row = document.createElement("article");
row.className = `personal-history-item ${attempt.result === "success" ? "is-success" : "is-failed"}`;
const details = document.createElement("div");
details.className = "personal-history-details";
const title = document.createElement("strong");
title.textContent = attempt.title || "Reto";
const meta = document.createElement("small");
const levelName = {1: "Nivel 1", 2: "Nivel 2", 3: "Nivel 3"}[attempt.level] || "Nivel";
const timerName = this.timerConfig[attempt.timerMode] ? this.timerConfig[attempt.timerMode].label : "Sin reloj";
const timestamp = new Date(attempt.date);
const dateLabel = Number.isNaN(timestamp.getTime()) ? "" : timestamp.toLocaleString();
meta.textContent = [attempt.topic, levelName, timerName, dateLabel].filter(Boolean).join(" · ");
details.append(title, meta);
const result = document.createElement("span");
result.className = "personal-history-result";
result.textContent = attempt.result === "success" ? "Resuelto" : (attempt.reason || "Fallido");
row.append(details, result);
attemptList.appendChild(row);
});
attemptBlock.appendChild(attemptList);
}
box.appendChild(attemptBlock);
box.querySelectorAll("[data-fail-idx]").forEach(btn =>
{btn.addEventListener("click", () => {const item = failed.at(Number(btn.dataset.failIdx));this.loadSpecificFailedPuzzle(item);});});},
    updateFlameVisual(streak)
       {const flame = document.getElementById("tr-streak-flame");
        if (!flame) {return;}
        if (streak <= 0)
           {if (this.justFailedStreak && !flame.classList.contains("hidden"))
               {this.justFailedStreak = false;
                flame.classList.remove("ignite");
                flame.classList.add("extinguish");
                setTimeout(() => {flame.setAttribute("class", "streak-flame hidden");}, 480);}
            else {flame.setAttribute("class", "streak-flame hidden");}
            return;}
        this.justFailedStreak = false;
        const wasHidden = flame.classList.contains("hidden");
        const tier = streak >= 25 ? "tier-5" : (streak >= 15 ? "tier-4" : (streak >= 10 ? "tier-3" : (streak >= 5 ? "tier-2" : "tier-1")));
        flame.setAttribute("class", `streak-flame ${tier}${wasHidden ? " ignite" : ""}`);},
coordsToSquare(row, col) {return "abcdefgh".charAt(col) + (8 - row);},
getKingCheckSquare()
{if (!this.chess.in_check()) {return null;}
const turn = this.chess.turn();
const b = this.chess.board();
for (let r = 0; r < 8; r++)
{for (let c = 0; c < 8; c++)
{const cell = b.at(r).at(c);
if (cell && cell.type === "k" && cell.color === turn) {return "abcdefgh".charAt(c) + (8 - r);}}}
return null;},
bindDragEvents()
{document.addEventListener("mousemove", (e) => this.updateDrag(e.clientX, e.clientY));
document.addEventListener("mouseup", (e) => this.endDrag(e.clientX, e.clientY));
document.addEventListener("touchmove", (e) => {if (!this.dragState) {return;} const t = e.touches.item(0); if (t) {e.preventDefault();this.updateDrag(t.clientX, t.clientY);}}, {passive: false});
document.addEventListener("touchend", (e) => {if (!this.dragState) {return;} const t = e.changedTouches.item(0); if (t) {this.endDrag(t.clientX, t.clientY);}});},
startDrag(square, x, y)
{if (this.solvedCurrent || this.busy) {return;}
const piece = this.chess.get(square);
if (!piece || piece.color !== this.chess.turn()) {return;}
if (this.selectedSquare !== square) {this.selectedSquare = square;this.legalMoves = this.chess.moves({square, verbose: true});this.renderBoard();}
this.dragState = {from: square, color: piece.color, type: piece.type, startX: x, startY: y, moved: false, ghost: null, lastOver: null};},
updateDrag(x, y)
{const ds = this.dragState;
if (!ds) {return;}
const boardEl = document.getElementById("training-board");
if (!ds.moved && Math.hypot(x - ds.startX, y - ds.startY) > 4)
{ds.moved = true;ds.ghost = Board.createGhost(ds.color, ds.type, x, y);
const src = boardEl ? boardEl.querySelector(`.square[data-square="${ds.from}"] .piece-glyph`) : null;
if (src) {src.classList.add("dragging-source");}}
if (ds.ghost)
{ds.ghost.style.left = `${x}px`;ds.ghost.style.top = `${y}px`;
const el = document.elementFromPoint(x, y);
const sqEl = el ? el.closest("#training-board .square") : null;
if (ds.lastOver !== sqEl) {if (ds.lastOver) {ds.lastOver.classList.remove("drag-over");} ds.lastOver = sqEl; if (sqEl) {sqEl.classList.add("drag-over");}}}},
endDrag(x, y)
{const ds = this.dragState;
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
if (toSq && toSq !== ds.from && this.legalMoves.some(m => m.to === toSq)) {this.selectedSquare = null;this.legalMoves = new Array();this.tryMove(ds.from, toSq);}},
handleSquareClick(square)
{if (this.ignoreNextClick || this.solvedCurrent || this.busy) {return;}
const targetMove = this.legalMoves.find(m => m.to === square);
if (targetMove && this.selectedSquare) {const from = this.selectedSquare;this.selectedSquare = null;this.legalMoves = new Array();this.tryMove(from, square);return;}
const piece = this.chess.get(square);
if (piece && piece.color === this.chess.turn())
{if (this.selectedSquare === square) {this.selectedSquare = null;this.legalMoves = new Array();}
else {this.selectedSquare = square;this.legalMoves = this.chess.moves({square, verbose: true});}}
else {this.selectedSquare = null;this.legalMoves = new Array();}
this.renderBoard();},
tryMove(from, to)
{if (this.timerRunning) {this.tickClock();if (this.failedCurrent) {return;}}
const puzzle = this.currentPuzzle;
const step = puzzle ? puzzle.steps.at(this.stepIndex) : null;
const move = this.chess.move({from, to, promotion: "q"});
if (!move) {this.renderBoard();return;}
this.renderBoard();
const fb = document.getElementById("training-feedback");
if (step && step.player.includes(move.san))
{if (step.reply)
{this.busy = true;this.pauseClock();
fb.className = "academy-feedback hint";
fb.textContent = `✓ Bien (${move.san}). El rival responde...`;
setTimeout(() =>
{this.chess.move(step.reply);this.stepIndex += 1;this.busy = false;
fb.className = "academy-feedback neutral";
fb.textContent = "Completa la secuencia ganadora.";
this.renderBoard();this.resumeClock();}, 520);}
else
{this.stopClock();this.solvedCurrent = true;
if (!this.failedCurrent) {this.recordOutcome(true);}
fb.className = "academy-feedback success";
fb.textContent = `✓ ¡Resuelto! (${move.san}) — ${puzzle.explanation}`;}}
else
{this.stopClock();this.busy = true;
if (!this.failedCurrent) {this.failedCurrent = true;this.recordOutcome(false, `Jugaste ${move.san}`);}
fb.className = "academy-feedback error";
fb.textContent = `✗ ${move.san} no es la mejor jugada. Se registró en tu historial de repaso.`;
setTimeout(() => {this.stepIndex = 0;this.chess.load(puzzle.fen);this.busy = false;this.failedCurrent = false;this.renderBoard();this.startClock();}, 950);}},
renderBoard()
{const boardEl = document.getElementById("training-board");
if (!boardEl) {return;}
const frag = document.createDocumentFragment();
const boardState = this.chess.board();
const checkSq = this.getKingCheckSquare();
const hist = this.chess.history({verbose: true});
const lastMove = hist.length ? hist.at(-1) : null;
for (let row = 0; row < 8; row++)
{for (let col = 0; col < 8; col++)
{const isLight = (row + col) % 2 === 0;
const squareName = this.coordsToSquare(row, col);
const sqEl = document.createElement("div");
sqEl.dataset.square = squareName;
sqEl.classList.add("square", isLight ? "light" : "dark");
if (lastMove && (squareName === lastMove.from || squareName === lastMove.to)) {sqEl.classList.add(isLight ? "last-move-light" : "last-move-dark");}
if (squareName === this.selectedSquare) {sqEl.classList.add("selected");}
if (squareName === checkSq) {sqEl.classList.add("in-check");}
const legal = this.legalMoves.find(m => m.to === squareName);
if (legal) {sqEl.classList.add(legal.captured || legal.flags.includes("e") ? "legal-capture" : "legal-move");}
if (col === 0) {const rSpan = document.createElement("span");rSpan.className = "coord-rank";rSpan.textContent = 8 - row;sqEl.appendChild(rSpan);}
if (row === 7) {const fSpan = document.createElement("span");fSpan.className = "coord-file";fSpan.textContent = "abcdefgh".charAt(col);sqEl.appendChild(fSpan);}
const cell = boardState.at(row).at(col);
if (cell) {const pSpan = document.createElement("span");pSpan.className = `piece-glyph ${cell.color === "b" ? "black-piece" : "white-piece"}`;pSpan.textContent = Board.pieceSymbols[cell.color][cell.type];sqEl.appendChild(pSpan);}
sqEl.addEventListener("mousedown", (e) => {if (e.button === 0) {e.preventDefault();this.startDrag(squareName, e.clientX, e.clientY);}});
sqEl.addEventListener("touchstart", (e) => {const t = e.touches.item(0);if (t) {this.startDrag(squareName, t.clientX, t.clientY);}}, {passive: true});
sqEl.addEventListener("click", () => this.handleSquareClick(squareName));
frag.appendChild(sqEl);}}
boardEl.innerHTML = "";
boardEl.appendChild(frag);}};