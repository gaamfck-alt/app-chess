const Academy = {
    chess: new Chess(),
    lessons: ACADEMY_LESSONS,
    currentIndex: 0,
    selectedSquare: null,
    legalMoves: new Array(),
    solvedCurrent: false,
    init() {
        const resetBtn = document.getElementById("academy-reset-progress");
        const retryBtn = document.getElementById("academy-retry-btn");
        const nextBtn = document.getElementById("academy-next-btn");
        const hintBtn = document.getElementById("academy-hint-btn");
        if (resetBtn) {resetBtn.addEventListener("click", () => {Storage.resetAcademyProgress();this.renderList();this.loadLesson(0);});}
        if (retryBtn) {retryBtn.addEventListener("click", () => this.loadLesson(this.currentIndex));}
        if (nextBtn) {nextBtn.addEventListener("click", () => this.loadLesson((this.currentIndex + 1) % this.lessons.length));}
        if (hintBtn) {hintBtn.addEventListener("click", () => this.showHint());}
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
        const lesson = this.lessons.at(index);
        if (!lesson) {return;}
        this.chess.load(lesson.fen);
        this.selectedSquare = null;
        this.legalMoves = new Array();
        this.solvedCurrent = false;
        document.getElementById("academy-badge").textContent = `${lesson.category} · ${lesson.level}`;
        document.getElementById("academy-title").textContent = lesson.title;
        document.getElementById("academy-concept").textContent = lesson.concept;
        document.getElementById("academy-goal").textContent = `Objetivo: ${lesson.goal}`;
        const fb = document.getElementById("academy-feedback");
        fb.className = "academy-feedback neutral";
        fb.textContent = "Selecciona la pieza y realiza tu jugada en el tablero.";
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
    coordsToSquare(row, col) {
        return "abcdefgh".charAt(col) + (8 - row);
    },
    handleSquareClick(square) {
        if (this.solvedCurrent) {return;}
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
            if (this.selectedSquare === square) {
                this.selectedSquare = null;
                this.legalMoves = new Array();
            } else {
                this.selectedSquare = square;
                this.legalMoves = this.chess.moves({square: square, verbose: true});
            }
        } else {
            this.selectedSquare = null;
            this.legalMoves = new Array();
        }
        this.renderBoard();
    },
    tryLessonMove(from, to) {
        const lesson = this.lessons.at(this.currentIndex);
        const move = this.chess.move({from: from, to: to, promotion: "q"});
        if (!move) {this.renderBoard();return;}
        Storage.recordAcademyAttempt();
        this.renderBoard();
        const fb = document.getElementById("academy-feedback");
        const isCorrect = lesson.solutions.includes(move.san);
        if (isCorrect) {
            this.solvedCurrent = true;
            Storage.markLessonCompleted(lesson.id);
            fb.className = "academy-feedback success";
            fb.textContent = `✓ ¡Correcto! (${move.san}) — ${lesson.explanation}`;
            this.renderList();
        } else {
            fb.className = "academy-feedback error";
            fb.textContent = `✗ Jugaste ${move.san}, pero no cumple el objetivo. Pulsa "Reintentar" o pide una pista.`;
            setTimeout(() => {
                if (!this.solvedCurrent) {
                    this.chess.load(lesson.fen);
                    this.renderBoard();
                }
            }, 900);
        }
    },
    renderBoard() {
        const boardEl = document.getElementById("academy-board");
        if (!boardEl) {return;}
        boardEl.innerHTML = "";
        const boardState = this.chess.board();
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const isLight = (row + col) % 2 === 0;
                const squareName = this.coordsToSquare(row, col);
                const sqEl = document.createElement("div");
                sqEl.classList.add("square", isLight ? "light" : "dark");
                if (squareName === this.selectedSquare) {sqEl.classList.add("selected");}
                const legal = this.legalMoves.find(m => m.to === squareName);
                if (legal) {sqEl.classList.add(legal.captured ? "legal-capture" : "legal-move");}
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
                sqEl.addEventListener("click", () => this.handleSquareClick(squareName));
                boardEl.appendChild(sqEl);
            }
        }
    }
};
