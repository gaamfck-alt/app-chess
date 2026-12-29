
const Academy = {
    chess: new Chess(),
    lessons: ACADEMY_LESSONS,
    currentIndex: 0,
    stepIndex: 0,
    activeCategory: "Todas",
    selectedSquare: null,
    legalMoves: new Array(),
    solvedCurrent: false,
    busy: false,
    dragState: null,
    init() {
        const resetBtn = document.getElementById("academy-reset-progress");
        const retryBtn = document.getElementById("academy-retry-btn");
        const nextBtn = document.getElementById("academy-next-btn");
        const hintBtn = document.getElementById("academy-hint-btn");
        const boardEl = document.getElementById("academy-board");
        if (boardEl) {boardEl.addEventListener("dragstart", (e) => e.preventDefault());}
        if (resetBtn) {resetBtn.addEventListener("click", () => {Storage.resetAcademyProgress();this.renderList();this.loadLesson(0);});}
        if (retryBtn) {retryBtn.addEventListener("click", () => this.loadLesson(this.currentIndex));}
        if (nextBtn) {nextBtn.addEventListener("click", () => this.loadLesson((this.currentIndex + 1) % this.lessons.length));}
        if (hintBtn) {hintBtn.addEventListener("click", () => this.showHint());}
        document.querySelectorAll("#academy-filters .filter-chip").forEach(chip => {
            chip.addEventListener("click", () => {
                document.querySelectorAll("#academy-filters .filter-chip").forEach(c => c.classList.remove("active"));
                chip.classList.add("active");
                this.activeCategory = chip.dataset.cat;
                this.renderList();
            });
        });
        this.bindDragEvents();
        this.renderList();
        this.loadLesson(0);
    },
    renderList() {
        const listEl = document.getElementById("academy-lesson-list");
        const progEl = document.getElementById("academy-progress-text");
        if (!listEl) {return;}
        const progress = Storage.getAcademyProgress();
        const doneCount = this.lessons.filter(l => progress.completed && progress.completed.hasOwnProperty(l.id)).length;
        if (progEl) {progEl.textContent = `${doneCount} / ${this.lessons.length} completadas`;}
        listEl.innerHTML = "";
        let lastCat = "";
        this.lessons.forEach((lesson, idx) => {
            if (this.activeCategory !== "Todas" && lesson.category !== this.activeCategory) {return;}
            if (lesson.category !== lastCat) {
                lastCat = lesson.category;
                const catHeader = document.createElement("div");
                catHeader.className = "academy-cat-title";
                catHeader.textContent = lastCat;
                listEl.appendChild(catHeader);
            }
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "academy-item";
            if (idx === this.currentIndex) {btn.classList.add("active");}
            const isDone = Boolean(progress.completed && progress.completed.hasOwnProperty(lesson.id));
            if (isDone) {btn.classList.add("completed");}
            btn.innerHTML = `<span class="lesson-status">${isDone ? "✓" : (idx + 1)}</span><span class="lesson-title">${lesson.title}</span>`;
            btn.addEventListener("click", () => this.loadLesson(idx));
            listEl.appendChild(btn);
        });
    },
    loadLesson(index) {
        this.currentIndex = index;
        this.stepIndex = 0;
        const lesson = this.lessons.at(index);
        if (!lesson) {return;}
        this.chess.load(lesson.fen);
        this.selectedSquare = null;
        this.legalMoves = new Array();
        this.solvedCurrent = false;
        this.busy = false;
        document.getElementById("academy-badge").textContent = `${lesson.category} · ${lesson.level}`;
        document.getElementById("academy-title").textContent = lesson.title;
        document.getElementById("academy-concept").textContent = lesson.concept;
        document.getElementById("academy-goal").textContent = `Objetivo: ${lesson.goal}`;
        const fb = document.getElementById("academy-feedback");
        fb.className = "academy-feedback neutral";
        fb.textContent = "Arrastra o haz clic en la pieza para jugar.";
        this.renderList();
        this.renderBoard();
    },
    showHint() {
        const lesson = this.lessons.at(this.currentIndex);
        if (!lesson) {return;}
        const fb = document.getElementById("academy-feedback");
        fb.className = "academy-feedback hint";
        fb.textContent = `Pista: ${lesson.hint}`;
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
        const boardEl = document.getElementById("academy-board");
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
            const sqEl = el ? el.closest("#academy-board .square") : null;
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
        const boardEl = document.getElementById("academy-board");
        const src = boardEl ? boardEl.querySelector(`.square[data-square="${ds.from}"] .piece-glyph`) : null;
        if (src) {src.classList.remove("dragging-source");}
        if (!ds.moved) {return;}
        this.ignoreNextClick = true;
        setTimeout(() => {this.ignoreNextClick = false;}, 50);
        const el = document.elementFromPoint(x, y);
        const sqEl = el ? el.closest("#academy-board .square") : null;
        const toSq = sqEl ? sqEl.dataset.square : null;
        if (toSq && toSq !== ds.from && this.legalMoves.some(m => m.to === toSq)) {
            this.selectedSquare = null;
            this.legalMoves = new Array();
            this.tryLessonMove(ds.from, toSq);
        }
    },
    handleSquareClick(square) {
        if (this.ignoreNextClick || this.solvedCurrent || this.busy) {return;}
        const targetMove = this.legalMoves.find(m => m.to === square);
        if (targetMove && this.selectedSquare) {
            const from = this.selectedSquare;
            this.selectedSquare = null;
            this.legalMoves = new Array();
            this.tryLessonMove(from, square);
            return;
        }
        const piece = this.chess.get(square);
        if (piece && piece.color === this.chess.turn()) {
            if (this.selectedSquare === square) {this.selectedSquare = null;this.legalMoves = new Array();}
            else {this.selectedSquare = square;this.legalMoves = this.chess.moves({square: square, verbose: true});}
        } else {this.selectedSquare = null;this.legalMoves = new Array();}
        this.renderBoard();
    },
    tryLessonMove(from, to) {
        const lesson = this.lessons.at(this.currentIndex);
        const step = lesson.steps.at(this.stepIndex);
        const move = this.chess.move({from: from, to: to, promotion: "q"});
        if (!move) {this.renderBoard();return;}
        Storage.recordAcademyAttempt();
        this.renderBoard();
        const fb = document.getElementById("academy-feedback");
        if (step && step.player.includes(move.san)) {
            if (step.reply) {
                this.busy = true;
                fb.className = "academy-feedback hint";
                fb.textContent = `✓ Buena jugada (${move.san}). El rival responde...`;
                setTimeout(() => {
                    this.chess.move(step.reply);
                    this.stepIndex += 1;
                    this.busy = false;
                    fb.className = "academy-feedback neutral";
                    fb.textContent = "Ahora ejecuta el remate final.";
                    this.renderBoard();
                }, 550);
            } else {
                this.solvedCurrent = true;
                Storage.markLessonCompleted(lesson.id);
                fb.className = "academy-feedback success";
                fb.textContent = `✓ ¡Correcto! (${move.san}) — ${lesson.explanation}`;
                this.renderList();
            }
        } else {
            this.busy = true;
            fb.className = "academy-feedback error";
            fb.textContent = `✗ Jugaste ${move.san}, pero no es la continuación correcta. Reintentando...`;
            setTimeout(() => {
                this.busy = false;
                this.loadLesson(this.currentIndex);
            }, 900);
        }
    },
    renderBoard() {
        const boardEl = document.getElementById("academy-board");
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