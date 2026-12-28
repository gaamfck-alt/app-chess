const Storage = {
    KEYS: {
        PROFILE: "appchess_profile_v1",
        ACTIVE_GAME: "appchess_active_game_v1",
        ACADEMY: "appchess_academy_v1"
    },
    getDefaultProfile() {
        return {username: "Jugador", avatar: "", played: 0, wins: 0, losses: 0, draws: 0};
    },
    getProfile() {
        try {
            const raw = localStorage.getItem(this.KEYS.PROFILE);
            const parsed = raw ? JSON.parse(raw) : null;
            return parsed && typeof parsed === "object"
                ? {...this.getDefaultProfile(), ...parsed}
                : this.getDefaultProfile();
        } catch (e) {return this.getDefaultProfile();}
    },
    saveProfile(profile) {
        try {localStorage.setItem(this.KEYS.PROFILE, JSON.stringify(profile));} catch (e) {}
    },
    updateUsername(name) {
        const profile = this.getProfile();
        profile.username = name.trim().slice(0, 20) || "Jugador";
        this.saveProfile(profile);
        return profile;
    },
    updateAvatar(dataUrl) {
        const profile = this.getProfile();
        profile.avatar = dataUrl || "";
        this.saveProfile(profile);
        return profile;
    },
    recordResult(outcome) {
        const profile = this.getProfile();
        profile.played += 1;
        if (outcome === "win") {profile.wins += 1;}
        else if (outcome === "loss") {profile.losses += 1;}
        else if (outcome === "draw") {profile.draws += 1;}
        this.saveProfile(profile);
        return profile;
    },
    saveActiveGame(data) {
        try {localStorage.setItem(this.KEYS.ACTIVE_GAME, JSON.stringify(data));} catch (e) {}
    },
    getActiveGame() {
        try {
            const raw = localStorage.getItem(this.KEYS.ACTIVE_GAME);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {return null;}
    },
    clearActiveGame() {
        try {localStorage.removeItem(this.KEYS.ACTIVE_GAME);} catch (e) {}
    },
    getAcademyProgress() {
        try {
            const raw = localStorage.getItem(this.KEYS.ACADEMY);
            const parsed = raw ? JSON.parse(raw) : null;
            if (!parsed || typeof parsed !== "object") {return {completed: {}, attempts: 0};}
            return {
                completed: parsed.completed && typeof parsed.completed === "object" ? parsed.completed : {},
                attempts: Number.isFinite(parsed.attempts) ? parsed.attempts : 0
            };
        } catch (e) {return {completed: {}, attempts: 0};}
    },
    markLessonCompleted(lessonId) {
        const data = this.getAcademyProgress();
        data.completed[lessonId] = true;
        try {localStorage.setItem(this.KEYS.ACADEMY, JSON.stringify(data));} catch (e) {}
        return data;
    },
    recordAcademyAttempt() {
        const data = this.getAcademyProgress();
        data.attempts = (data.attempts || 0) + 1;
        try {localStorage.setItem(this.KEYS.ACADEMY, JSON.stringify(data));} catch (e) {}
    },
    resetAcademyProgress() {
        try {localStorage.removeItem(this.KEYS.ACADEMY);} catch (e) {}
    }
};
