const App = {
    statusEl: document.getElementById("game-status"),
    modeSelect: document.getElementById("mode-select"),
    levelSelect: document.getElementById("level-select"),
    colorSelect: document.getElementById("color-select"),
    timeSelect: document.getElementById("time-select"),
    resetBtn: document.getElementById("reset-btn"),
    promoModal: document.getElementById("promotion-modal"),
    promoOptions: document.getElementById("promotion-options"),
    topClockBar: document.getElementById("top-clock-bar"),
    bottomClockBar: document.getElementById("bottom-clock-bar"),
    topLabelEl: document.getElementById("top-player-label"),
    bottomLabelEl: document.getElementById("bottom-player-label"),
    topClockEl: document.getElementById("top-clock"),
    bottomClockEl: document.getElementById("bottom-clock"),
    pendingPromotion: null,
    mode: "ai",
    level: 600,
    playerColor: "w",
    baseTimeSec: 0,
    clocks: {w: 0, b: 0},
    clockInterval: null,
    timeOutWinner: null,
    init() {
        Engine.init();
        Board.init((from, to) => this.processMoveAttempt(from, to));
        this.modeSelect.addEventListener("change", () => this.onSettingsChange());
        this.levelSelect.addEventListener("change", () => {this.level = Number(this.levelSelect.value);});
        this.colorSelect.addEventListener("change", () => this.onSettingsChange());
        this.timeSelect.addEventListener("change", () => this.onSettingsChange());
        this.resetBtn.addEventListener("click", () => this.resetGame());
        this.resetGame();
        console.log("App Chess V0.1: Reloj y demora realista de IA listos");
    },
    syncControls() {
        this.mode = this.modeSelect.value;
        this.level = Number(this.levelSelect.value);
        this.playerColor = this.colorSelect.value;
        this.baseTimeSec = Number(this.timeSelect.value);
        const isAi = this.mode === "ai";
        this.levelSelect.disabled = !isAi;
        this.colorSelect.disabled = !isAi;
        const flip = isAi && this.playerColor === "b";
        Board.setFlipped(flip);
        this.topLabelEl.textContent = flip ? (isAi ? "Blancas (Tú)" : "Blancas") : (isAi ? `Negras (Stockfish ${this.level})` : "Negras");
        this.bottomLabelEl.textContent = flip ? `Negras (Stockfish ${this.level})` : (isAi ? "Blancas (Tú)" : "Blancas");
    },
    onSettingsChange() {
        this.resetGame();
    },
    formatTime(sec) {
        if (this.baseTimeSec === 0) {return "∞";}
        const s = Math.max(0, Math.ceil(sec));
        const hrs = Math.floor(s / 3600);
        const mins = Math.floor((s % 3600) / 60);
        const secs = s % 60;
        const pad = (n) => String(n).padStart(2, "0");
        if (hrs > 0) {return `${hrs}:${pad(mins)}:${pad(secs)}`;}
        return `${pad(mins)}:${pad(secs)}`;
    },
    renderClocks() {
        const flip = Board.flipped;
        const topColor = flip ? "w" : "b";
        const bottomColor = flip ? "b" : "w";
        this.topClockEl.textContent = this.formatTime(this.clocks[topColor]);
        this.bottomClockEl.textContent = this.formatTime(this.clocks[bottomColor]);
        const turn = Game.getTurn();
        const active = this.baseTimeSec > 0 && !Game.isGameOver() && !this.timeOutWinner;
        this.topClockBar.classList.toggle("active-clock", active && turn === topColor);
        this.bottomClockBar.classList.toggle("active-clock", active && turn === bottomColor);
        this.topClockBar.classList.toggle("low-time", this.baseTimeSec > 0 && this.clocks[topColor] <= 10);
        this.bottomClockBar.classList.toggle("low-time", this.baseTimeSec > 0 && this.clocks[bottomColor] <= 10);
    },
    startClock() {
        this.stopClock();
        if (this.baseTimeSec === 0) {return;}
        this.clockInterval = setInterval(() => {
            if (Game.isGameOver() || this.timeOutWinner) {
                this.stopClock();
                return;
            }
            const turn = Game.getTurn();
            this.clocks[turn] = Math.max(0, this.clocks[turn] - 0.1);
            this.renderClocks();
            if (this.clocks[turn] <= 0) {
                this.handleTimeOut(turn);
            }
        }, 100);
    },
    stopClock() {
        if (this.clockInterval) {
            clearInterval(this.clockInterval);
            this.clockInterval = null;
        }
    },
    handleTimeOut(loserColor) {
        this.stopClock();
        Engine.stop();
        Board.setLocked(true);
        this.promoModal.classList.add("hidden");
        this.timeOutWinner = loserColor === "w" ? "negras" : "blancas";
        this.statusEl.textContent = `Tiempo agotado. Ganan ${this.timeOutWinner}`;
        this.renderClocks();
    },
    processMoveAttempt(from, to) {
        if (this.timeOutWinner) {return;}
        if (this.mode === "ai" && Game.getTurn() !== this.playerColor) {return;}
        if (Game.isPromotionMove(from, to)) {
            this.showPromotionModal(from, to);
            return;
        }
        this.executeMove(from, to, "q");
    },
    executeMove(from, to, promotion) {
        const move = Game.makeMove(from, to, promotion);
        if (!move) {return;}
        Board.render();
        this.renderClocks();
        this.updateStatus();
        if (Game.isGameOver()) {
            this.stopClock();
            return;
        }
        this.checkAiTurn();
    },
    checkAiTurn() {
        if (this.mode !== "ai" || Game.isGameOver() || this.timeOutWinner) {return;}
        if (Game.getTurn() === this.playerColor) {
            Board.setLocked(false);
            return;
        }
        Board.setLocked(true);
        this.statusEl.textContent = `Stockfish (${this.level}) pensando...`;
        const aiColor = Game.getTurn();
        const aiRemaining = this.baseTimeSec > 0 ? this.clocks[aiColor] : 0;
        Engine.requestMove(Game.chess.fen(), this.level, aiRemaining, (bestMove) => {
            if (this.timeOutWinner) {return;}
            const from = bestMove.slice(0, 2);
            const to = bestMove.slice(2, 4);
            const promo = bestMove.length > 4 ? bestMove[4] : "q";
            Game.makeMove(from, to, promo);
            Board.setLocked(false);
            Board.render();
            this.renderClocks();
            this.updateStatus();
            if (Game.isGameOver()) {this.stopClock();}
        });
    },
    showPromotionModal(from, to) {
        this.pendingPromotion = {from, to};
        const turn = Game.getTurn();
        const pieces = ["q", "r", "b", "n"];
        this.promoOptions.innerHTML = "";
        pieces.forEach(type => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "promo-btn";
            btn.textContent = Board.pieceSymbols[turn][type];
            btn.addEventListener("click", () => this.completePromotion(type));
            this.promoOptions.appendChild(btn);
        });
        this.promoModal.classList.remove("hidden");
    },
    completePromotion(pieceType) {
        if (!this.pendingPromotion) {return;}
        const {from, to} = this.pendingPromotion;
        this.pendingPromotion = null;
        this.promoModal.classList.add("hidden");
        this.executeMove(from, to, pieceType);
    },
    updateStatus() {
        if (this.timeOutWinner) {return;}
        this.statusEl.textContent = Game.getStatusText();
    },
    resetGame() {
        this.stopClock();
        Engine.stop();
        Game.reset();
        this.timeOutWinner = null;
        Board.clearSelection();
        Board.setLocked(false);
        this.promoModal.classList.add("hidden");
        this.pendingPromotion = null;
        this.syncControls();
        this.clocks = {w: this.baseTimeSec, b: this.baseTimeSec};
        Board.render();
        this.renderClocks();
        this.updateStatus();
        this.startClock();
        this.checkAiTurn();
    }
};

App.init();
