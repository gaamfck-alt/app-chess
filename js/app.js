const App = {
    el: {
        navPlay: document.getElementById("nav-play-btn"),
        navAcademy: document.getElementById("nav-academy-btn"),
        navTraining: document.getElementById("nav-training-btn"),
        viewPlay: document.getElementById("view-play"),
        viewAcademy: document.getElementById("view-academy"),
        viewTraining: document.getElementById("view-training"),
        discoveryTip: document.getElementById("discovery-tip"),
        discoveryBtn: document.getElementById("discovery-open-academy"),
        status: document.getElementById("game-status"),
        mode: document.getElementById("mode-select"),
        level: document.getElementById("level-select"),
        color: document.getElementById("color-select"),
        time: document.getElementById("time-select"),
        reset: document.getElementById("reset-btn"),
        promoModal: document.getElementById("promotion-modal"),
        promoOptions: document.getElementById("promotion-options"),
        topBar: document.getElementById("top-clock-bar"),
        bottomBar: document.getElementById("bottom-clock-bar"),
        topAvatar: document.getElementById("top-avatar-box"),
        bottomAvatar: document.getElementById("bottom-avatar-box"),
        topLabel: document.getElementById("top-player-label"),
        bottomLabel: document.getElementById("bottom-player-label"),
        topCap: document.getElementById("top-captured"),
        bottomCap: document.getElementById("bottom-captured"),
        topClock: document.getElementById("top-clock"),
        bottomClock: document.getElementById("bottom-clock"),
        evalTrack: document.querySelector(".eval-bar-track"),
        evalFill: document.getElementById("eval-bar-fill"),
        evalScore: document.getElementById("eval-score-label"),
        evalTopAcc: document.getElementById("eval-top-acc"),
        evalBotAcc: document.getElementById("eval-bottom-acc"),
        avatarInput: document.getElementById("avatar-input"),
        avatarImg: document.getElementById("profile-avatar-img"),
        avatarPlace: document.getElementById("profile-avatar-placeholder"),
        userInput: document.getElementById("username-input"),
        saveName: document.getElementById("save-name-btn"),
        played: document.getElementById("stat-played"),
        wins: document.getElementById("stat-wins"),
        losses: document.getElementById("stat-losses"),
        draws: document.getElementById("stat-draws"),
        history: document.getElementById("move-history"),
        moveCount: document.getElementById("move-count")
    },
    pendingPromotion: null,
    mode: "ai",
    level: 600,
    playerColor: "w",
    baseTimeSec: 0,
    clocks: {w: 0, b: 0},
    clockInterval: null,
    timeOutWinner: null,
    resultRecorded: false,
    prevEvalWhiteCp: 20,
    accScores: {w: new Array(), b: new Array()},
    init() {
        Engine.init();
        Board.init((from, to) => this.processMoveAttempt(from, to));
        Academy.init();
        Training.init();
        this.el.navPlay.addEventListener("click", () => this.switchView("play"));
        this.el.navAcademy.addEventListener("click", () => this.switchView("academy"));
        this.el.navTraining.addEventListener("click", () => this.switchView("training"));
        this.el.discoveryBtn.addEventListener("click", () => this.switchView("academy"));
        this.el.mode.addEventListener("change", () => this.resetGame());
        this.el.level.addEventListener("change", () => {this.level = Number(this.el.level.value);this.syncControls();this.persistGame();});
        this.el.color.addEventListener("change", () => this.resetGame());
        this.el.time.addEventListener("change", () => this.resetGame());
        this.el.reset.addEventListener("click", () => this.resetGame());
        this.el.saveName.addEventListener("click", () => {Storage.updateUsername(this.el.userInput.value);this.renderProfile();});
        this.el.avatarInput.addEventListener("change", (e) => this.handleAvatarUpload(e));
        this.renderProfile();
        if (!this.restoreSavedGame()) {this.resetGame();}
        console.log("App Chess V0.2.5: Entrenamiento Mejorado listo");
    },
    switchView(viewName) {
        this.el.viewPlay.classList.toggle("hidden", viewName !== "play");
        this.el.viewAcademy.classList.toggle("hidden", viewName !== "academy");
        this.el.viewTraining.classList.toggle("hidden", viewName !== "training");
        this.el.navPlay.classList.toggle("active", viewName === "play");
        this.el.navAcademy.classList.toggle("active", viewName === "academy");
        this.el.navTraining.classList.toggle("active", viewName === "training");
        if (viewName !== "play") {this.el.discoveryTip.classList.add("hidden");}
        if (viewName === "academy") {Academy.renderList();}
        if (viewName === "training") {Training.renderStats();}
    },
    handleAvatarUpload(e) {
        const file = e.target.files && e.target.files.item(0);
        if (!file) {return;}
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = 96;canvas.height = 96;
                const ctx = canvas.getContext("2d");
                const minSide = Math.min(img.width, img.height);
                ctx.drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, 96, 96);
                Storage.updateAvatar(canvas.toDataURL("image/jpeg", 0.82));
                this.renderProfile();
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    },
    renderProfile() {
        const p = Storage.getProfile();
        this.el.userInput.value = p.username;
        this.el.played.textContent = p.played;
        this.el.wins.textContent = p.wins;
        this.el.losses.textContent = p.losses;
        this.el.draws.textContent = p.draws;
        if (p.avatar) {
            this.el.avatarImg.src = p.avatar;
            this.el.avatarImg.classList.remove("hidden");
            this.el.avatarPlace.classList.add("hidden");
        } else {
            this.el.avatarImg.classList.add("hidden");
            this.el.avatarPlace.classList.remove("hidden");
        }
        this.syncControls();
    },
    syncControls() {
        this.mode = this.el.mode.value;
        this.level = Number(this.el.level.value);
        this.playerColor = this.el.color.value;
        this.baseTimeSec = Number(this.el.time.value);
        const isAi = this.mode === "ai";
        this.el.level.disabled = !isAi;
        this.el.color.disabled = !isAi;
        const flip = isAi && this.playerColor === "b";
        Board.setFlipped(flip);
        this.el.evalTrack.classList.toggle("flipped-bar", flip);
        const p = Storage.getProfile();
        const ai = `Stockfish (${this.level})`;
        this.el.topLabel.textContent = flip ? (isAi ? `${p.username} (Blancas)` : "Blancas") : (isAi ? ai : "Negras");
        this.el.bottomLabel.textContent = flip ? ai : (isAi ? `${p.username} (Blancas)` : "Blancas");
        const userHtml = p.avatar ? `<img src="${p.avatar}" alt="Avatar">` : "♙";
        this.el.topAvatar.innerHTML = flip && isAi ? userHtml : (isAi ? "🤖" : "♟");
        this.el.bottomAvatar.innerHTML = !flip && isAi ? userHtml : (isAi ? "🤖" : "♙");
        this.renderPrecisionUI();
    },
    cpToWinPercent(cp) {
        const clamped = Math.max(-1000, Math.min(1000, cp));
        return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
    },
    updateEvalAfterMove(moverColor, onDone) {
        const fen = Game.chess.fen();
        const turn = Game.getTurn();
        if (!Engine.worker || !Engine.isReady) {if (onDone) {onDone();}return;}
        Engine.evaluatePosition(fen, turn, (whiteCp) => {
            const winBefore = this.cpToWinPercent(this.prevEvalWhiteCp);
            const winAfter = this.cpToWinPercent(whiteCp);
            const drop = moverColor === "w" ? Math.max(0, winBefore - winAfter) : Math.max(0, winAfter - winBefore);
            const moveAcc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
            if (moverColor === "w") {this.accScores.w.push(moveAcc);} else {this.accScores.b.push(moveAcc);}
            this.prevEvalWhiteCp = whiteCp;
            this.renderPrecisionUI();
            this.persistGame();
            if (onDone) {onDone();}
        });
    },
    renderPrecisionUI() {
        const whitePct = this.cpToWinPercent(this.prevEvalWhiteCp);
        this.el.evalFill.style.height = `${Math.round(whitePct)}%`;
        const absPawns = Math.abs(this.prevEvalWhiteCp) / 100;
        this.el.evalScore.textContent = Math.abs(this.prevEvalWhiteCp) >= 9000 ? "M" : absPawns.toFixed(1);
        const avg = (arr) => arr.length ? `${Math.round(arr.reduce((a, b) => a + b, 0) / arr.length)}%` : "--%";
        const flip = Board.flipped;
        this.el.evalTopAcc.textContent = flip ? avg(this.accScores.w) : avg(this.accScores.b);
        this.el.evalBotAcc.textContent = flip ? avg(this.accScores.b) : avg(this.accScores.w);
    },
    formatTime(sec) {
        if (this.baseTimeSec === 0) {return "∞";}
        const s = Math.max(0, Math.ceil(sec));
        const hrs = Math.floor(s / 3600);
        const mins = Math.floor((s % 3600) / 60);
        const secs = s % 60;
        const pad = (n) => String(n).padStart(2, "0");
        return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
    },
    renderClocks() {
        const flip = Board.flipped;
        const topC = flip ? "w" : "b";
        const botC = flip ? "b" : "w";
        this.el.topClock.textContent = this.formatTime(topC === "w" ? this.clocks.w : this.clocks.b);
this.el.bottomClock.textContent = this.formatTime(botC === "w" ? this.clocks.w : this.clocks.b);
const turn = Game.getTurn();
const active = this.baseTimeSec > 0 && !Game.isGameOver() && !this.timeOutWinner;
this.el.topBar.classList.toggle("active-clock", active && turn === topC);
this.el.bottomBar.classList.toggle("active-clock", active && turn === botC);
this.el.topBar.classList.toggle("low-time", this.baseTimeSec > 0 && (topC === "w" ? this.clocks.w : this.clocks.b) <= 10);
this.el.bottomBar.classList.toggle("low-time", this.baseTimeSec > 0 && (botC === "w" ? this.clocks.w : this.clocks.b) <= 10);
},
renderCapturedAndHistory() {
        const mat = Game.getCapturedAndMaterial();
        const flip = Board.flipped;
        const buildCap = (list, enemy, diff) => list.map(t => Board.pieceSymbols[enemy][t]).join("") + (diff > 0 ? `<span class="material-adv">+${diff}</span>` : "");
        this.el.topCap.innerHTML = flip ? buildCap(mat.w, "b", mat.diffW) : buildCap(mat.b, "w", mat.diffB);
        this.el.bottomCap.innerHTML = flip ? buildCap(mat.b, "w", mat.diffB) : buildCap(mat.w, "b", mat.diffW);
        const hist = Game.getHistory();
        this.el.moveCount.textContent = `${hist.length} ${hist.length === 1 ? "jugada" : "jugadas"}`;
        if (!hist.length) {this.el.history.innerHTML = `<div class="empty-history">Sin movimientos aún</div>`;return;}
        let html = "";
        for (let i = 0; i < hist.length; i += 2) {
            const wSan = hist.at(i) ? hist.at(i).san : "";
            const bSan = hist.at(i + 1) ? hist.at(i + 1).san : "";
            html += `<div class="move-row"><span class="move-num">${Math.floor(i / 2) + 1}.</span><span class="move-san">${wSan}</span><span class="move-san">${bSan}</span></div>`;
        }
        this.el.history.innerHTML = html;
        this.el.history.scrollTop = this.el.history.scrollHeight;
    },
    startClock() {
        this.stopClock();
        if (this.baseTimeSec === 0) {return;}
        this.clockInterval = setInterval(() => {
            if (Game.isGameOver() || this.timeOutWinner) {this.stopClock();return;}
            const turn = Game.getTurn();
            if (turn === "w") {this.clocks.w = Math.max(0, this.clocks.w - 0.1);} else {this.clocks.b = Math.max(0, this.clocks.b - 0.1);}
            this.renderClocks();
            if ((turn === "w" ? this.clocks.w : this.clocks.b) <= 0) {this.handleTimeOut(turn);}
        }, 100);
    },
    stopClock() {if (this.clockInterval) {clearInterval(this.clockInterval);this.clockInterval = null;}},
    handleTimeOut(loser) {
        this.stopClock();Engine.stop();Board.setLocked(true);this.el.promoModal.classList.add("hidden");
        this.timeOutWinner = loser === "w" ? "negras" : "blancas";
        this.el.status.textContent = `Tiempo agotado. Ganan ${this.timeOutWinner}`;
        this.renderClocks();
        this.finalizeGameResult(loser === "w" ? "b" : "w");
    },
    finalizeGameResult(winner) {
        if (this.resultRecorded) {return;}
        this.resultRecorded = true;Storage.clearActiveGame();
        if (this.mode !== "ai") {return;}
        const p = Storage.recordResult(!winner ? "draw" : (winner === this.playerColor ? "win" : "loss"));
        this.renderProfile();
        const acad = Storage.getAcademyProgress();
        const done = Object.keys(acad.completed || {}).length;
        if (p.played >= 1 && done < Academy.lessons.length) {
            this.el.discoveryTip.classList.remove("hidden");
        }
    },
    checkGameEnd() {
        if (!Game.isGameOver()) {return false;}
        this.stopClock();
        this.finalizeGameResult(Game.chess.in_checkmate() ? (Game.getTurn() === "w" ? "b" : "w") : null);
        return true;
    },
    persistGame() {
        if (Game.isGameOver() || this.timeOutWinner) {Storage.clearActiveGame();return;}
        Storage.saveActiveGame({pgn: Game.getPgn(), mode: this.mode, level: this.level, playerColor: this.playerColor, baseTimeSec: this.baseTimeSec, clocks: this.clocks, prevEvalWhiteCp: this.prevEvalWhiteCp, accScores: this.accScores});
    },
    restoreSavedGame() {
        const s = Storage.getActiveGame();
        if (!s || !s.pgn || !Game.loadPgn(s.pgn)) {return false;}
        this.el.mode.value = s.mode || "ai";
        this.el.level.value = String(s.level || 600);
        this.el.color.value = s.playerColor || "w";
        this.el.time.value = String(s.baseTimeSec || 0);
        this.prevEvalWhiteCp = s.prevEvalWhiteCp ?? 20;
        this.accScores = s.accScores || {w: new Array(), b: new Array()};
        this.syncControls();
        this.clocks = s.clocks || {w: this.baseTimeSec, b: this.baseTimeSec};
        Board.render();this.renderClocks();this.renderCapturedAndHistory();this.renderPrecisionUI();this.updateStatus();this.startClock();this.checkAiTurn();
        return true;
    },
    processMoveAttempt(from, to) {
        if (this.timeOutWinner || (this.mode === "ai" && Game.getTurn() !== this.playerColor)) {return;}
        if (Game.isPromotionMove(from, to)) {this.showPromotionModal(from, to);return;}
        this.executeMove(from, to, "q");
    },
    executeMove(from, to, promo) {
        const mover = Game.getTurn();
        if (!Game.makeMove(from, to, promo)) {return;}
        Board.render();this.renderClocks();this.renderCapturedAndHistory();this.updateStatus();
        if (this.checkGameEnd()) {return;}
        this.persistGame();
        if (this.mode === "ai") {
            Board.setLocked(true);
            this.el.status.textContent = `Stockfish (${this.level}) pensando...`;
            this.updateEvalAfterMove(mover, () => this.checkAiTurn());
        } else {this.updateEvalAfterMove(mover);}
    },
    checkAiTurn() {
        if (this.mode !== "ai" || Game.isGameOver() || this.timeOutWinner) {return;}
        if (Game.getTurn() === this.playerColor) {Board.setLocked(false);return;}
        Board.setLocked(true);
        this.el.status.textContent = `Stockfish (${this.level}) pensando...`;
        const aiColor = Game.getTurn();
        const rem = this.baseTimeSec > 0 ? (aiColor === "w" ? this.clocks.w : this.clocks.b) : 0;
        Engine.requestMove(Game.chess.fen(), this.level, rem, (m) => {
            if (this.timeOutWinner) {return;}
            Game.makeMove(m.slice(0, 2), m.slice(2, 4), m.length > 4 ? m.charAt(4) : "q");
            Board.setLocked(false);Board.render();this.renderClocks();this.renderCapturedAndHistory();this.updateStatus();
            if (!this.checkGameEnd()) {this.updateEvalAfterMove(aiColor);}
        });
    },
    showPromotionModal(from, to) {
        this.pendingPromotion = {from, to};
        const turn = Game.getTurn();
        this.el.promoOptions.innerHTML = "";
        new Array("q", "r", "b", "n").forEach(t => {
            const btn = document.createElement("button");
            btn.type = "button";btn.className = "promo-btn";btn.textContent = Board.pieceSymbols[turn][t];
            btn.addEventListener("click", () => {const p = this.pendingPromotion;this.pendingPromotion = null;this.el.promoModal.classList.add("hidden");if (p) {this.executeMove(p.from, p.to, t);}});
            this.el.promoOptions.appendChild(btn);
        });
        this.el.promoModal.classList.remove("hidden");
    },
    updateStatus() {if (!this.timeOutWinner) {this.el.status.textContent = Game.getStatusText();}},
    resetGame() {
        this.stopClock();Engine.stop();Game.reset();Storage.clearActiveGame();
        this.timeOutWinner = null;this.resultRecorded = false;this.prevEvalWhiteCp = 20;this.accScores = {w: new Array(), b: new Array()};
        this.el.discoveryTip.classList.add("hidden");
        Board.clearSelection();Board.setLocked(false);this.el.promoModal.classList.add("hidden");this.pendingPromotion = null;
        this.syncControls();this.clocks = {w: this.baseTimeSec, b: this.baseTimeSec};
        Board.render();this.renderClocks();this.renderCapturedAndHistory();this.renderPrecisionUI();this.updateStatus();this.startClock();this.checkAiTurn();
    }
};
App.init();