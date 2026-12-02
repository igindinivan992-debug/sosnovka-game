const SAVE_KEY = "sosnovka_save_v1";
const ENDINGS_KEY = "sosnovka_endings_v1";

const ALL_ENDINGS = [
    { id: "ending_gray_milk", title: "1. Парное молоко", hint: "Принять угощение тёти Зины у калитки." },
    { id: "ending_smile_lesson", title: "2. Урок улыбки", hint: "Попасться в платяном шкафу в доме тёти Зины." },
    { id: "ending_concrete_infected", title: "3. Часть улья", hint: "Спуститься ночью в погреб и поддаться зову бетона." },
    { id: "ending_post_office_trap", title: "4. Абонент недоступен", hint: "Попытаться вызвать милицию с сельской почты ночью." },
    { id: "ending_forest_lost", title: "5. Лесной сторож", hint: "Побежать в густой туман на голос отца Лены." },
    { id: "ending_radio_broadcast", title: "6. Прямой эфир", hint: "Забаррикадироваться в кинобудке клуба у старой рации." },
    { id: "ending_sweet_tea", title: "7. Сладкий чай", hint: "Поверить подменышу на кухне и выпить предложенный чай." },
    { id: "ending_stone_witness", title: "8. Каменный свидетель", hint: "Не суметь завести «УАЗик» в финальной осаде." },
    { id: "ending_hero_sacrifice", title: "9. Долг платежом красен", hint: "Подружиться с Рыбой и задержать толпу у ворот гаража." },
    { id: "ending_good_escape", title: "10. Прорыв на трассу (Лучший финал)", hint: "Раскрыть подмену и вырваться из Сосновки всем вместе." }
];

const gameState = {
    currentNode: "start",
    heroName: "", hp: 100, sanity: 100, threatLevel: 1,
    stats: { str: 0, agi: 0, per: 0, cha: 0 },
    inventory: [], flags: {}
};

const statNames = { str: "Сила", agi: "Ловкость", per: "Внимательность", cha: "Харизма" };
let soundEnabled = true, currentBgm = null, currentBgmSrc = "";

function buzz(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
}

function playSfx(file) {
    if (!soundEnabled || !file) return;
    const a = new Audio("sounds/" + file);
    a.volume = 0.7;
    a.play().catch(() => {});
}

function playBgm(file) {
    if (!file || currentBgmSrc === file) return;
    currentBgmSrc = file;
    if (currentBgm) { currentBgm.pause(); currentBgm = null; }
    if (!soundEnabled) return;
    currentBgm = new Audio("sounds/" + file);
    currentBgm.loop = true;
    currentBgm.volume = 0.35;
    currentBgm.play().catch(() => {});
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    document.getElementById("btn-sound").innerText = soundEnabled ? "🔊" : "🔇";
    if (!soundEnabled && currentBgm) currentBgm.pause();
    else if (soundEnabled && currentBgmSrc) { const s = currentBgmSrc; currentBgmSrc = ""; playBgm(s); }
}

// === АВТОСОХРАНЕНИЕ И КОНЦОВКИ ===
function saveGameProgress() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(gameState)); } catch (e) {}
}

function clearSavedGame() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    refreshMenuUI();
}

function getUnlockedEndings() {
    try { return JSON.parse(localStorage.getItem(ENDINGS_KEY) || "[]"); } catch (e) { return []; }
}

function unlockEnding(nodeId) {
    const found = ALL_ENDINGS.find(e => e.id === nodeId);
    if (!found) return;
    const list = getUnlockedEndings();
    if (!list.includes(nodeId)) {
        list.push(nodeId);
        try { localStorage.setItem(ENDINGS_KEY, JSON.stringify(list)); } catch (e) {}
        addSystemMessage(`🏆 Открыта концовка: «${found.title}»!`);
    }
}

function refreshMenuUI() {
    const unlocked = getUnlockedEndings();
    const countEl = document.getElementById("endings-count");
    if (countEl) countEl.innerText = `${unlocked.length} / ${ALL_ENDINGS.length}`;

    const btnCont = document.getElementById("btn-continue-game");
    const nameEl = document.getElementById("saved-hero-name");
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw && btnCont) {
            const data = JSON.parse(raw);
            if (data && data.currentNode && data.heroName) {
                nameEl.innerText = data.heroName;
                btnCont.classList.remove("hidden");
                return;
            }
        }
    } catch (e) {}
    if (btnCont) btnCont.classList.add("hidden");
}

function continueSavedGame() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        Object.assign(gameState, data);
        playSfx("click.mp3");
        buzz(25);
        document.getElementById("chat-feed").innerHTML = "";
        addSystemMessage("💾 Игра восстановлена с последнего шага");
        updateHUD();
        showScreen("screen-game");
        loadNode(gameState.currentNode, true);
    } catch (e) {}
}

function openEndingsModal() {
    playSfx("click.mp3");
    const unlocked = getUnlockedEndings();
    const listEl = document.getElementById("endings-list");
    listEl.innerHTML = ALL_ENDINGS.map(e => {
        const isOpen = unlocked.includes(e.id);
        return `<div class="ending-card ${isOpen ? "unlocked" : ""}">
            <div class="ending-card-title">${isOpen ? "✅ " + e.title : "🔒 Скрытая концовка"}</div>
            <div class="ending-card-desc">${isOpen ? e.hint : "Подсказка: " + e.hint}</div>
        </div>`;
    }).join("");
    toggleModal("modal-endings");
}

// === ИНИЦИАЛИЗАЦИЯ И КНОПКА "НАЗАД" НА ANDROID ===
window.onload = () => {
    renderHeroes();
    refreshMenuUI();
};

document.addEventListener("deviceready", () => {
    document.addEventListener("backbutton", (e) => {
        e.preventDefault();
        const openModals = document.querySelectorAll(".modal:not(.hidden)");
        if (openModals.length > 0) {
            openModals.forEach(m => { if (m.id !== "modal-dice") m.classList.add("hidden"); });
            return;
        }
        if (document.getElementById("screen-heroes").classList.contains("active")) {
            showScreen("screen-chapters");
            return;
        }
        if (document.getElementById("screen-game").classList.contains("active")) {
            confirmExitToMenu();
            return;
        }
        if (navigator.app && navigator.app.exitApp) navigator.app.exitApp();
    }, false);
}, false);

function confirmExitToMenu() {
    playSfx("click.mp3");
    if (confirm("Выйти в главное меню? Текущий прогресс автоматически сохранён.")) {
        if (currentBgm) { currentBgm.pause(); currentBgm = null; currentBgmSrc = ""; }
        showScreen("screen-chapters");
    }
}
function handleImgError(img) {
    img.style.display = "none";
    if (img.parentElement) img.parentElement.classList.add("missing");
}

function showScreen(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
    if (id === "screen-chapters") refreshMenuUI();
}

function selectChapter(num) {
    if (num === 1) {
        playSfx("click.mp3");
        buzz(20);
        showScreen("screen-heroes");
    }
}

function renderHeroes() {
    const list = document.getElementById("heroes-list");
    list.innerHTML = "";
    HEROES.forEach(h => {
        const card = document.createElement("div");
        card.className = "hero-card";
        card.onclick = () => { playSfx("click.mp3"); buzz(25); startGame(h); };
        card.innerHTML = `<div class="hero-avatar-slot"><img src="${h.avatar}" onerror="this.style.display='none';this.parentElement.innerText='🧑'"></div><div class="hero-info"><h3>${h.name}</h3><p>${h.desc}</p><div class="hero-bonuses">${h.bonusText}</div></div>`;
        list.appendChild(card);
    });
}

function startGame(h) {
    Object.assign(gameState, {
        currentNode: "start",
        heroName: h.name, hp: 100, sanity: 100, threatLevel: 1,
        stats: { ...h.stats }, inventory: [], flags: {}
    });
    document.getElementById("chat-feed").innerHTML = "";
    updateHUD();
    showScreen("screen-game");
    loadNode("start");
}

function updateHUD() {
    gameState.hp = Math.max(0, Math.min(100, gameState.hp));
    gameState.sanity = Math.max(0, Math.min(100, gameState.sanity));
    document.getElementById("stat-hp").innerText = gameState.hp;
    document.getElementById("stat-sanity").innerText = gameState.sanity;
    document.getElementById("stat-threat").innerText = gameState.threatLevel;
    document.getElementById("hero-title-modal").innerText = gameState.heroName;
    document.getElementById("val-str").innerText = "+" + gameState.stats.str;
    document.getElementById("val-agi").innerText = "+" + gameState.stats.agi;
    document.getElementById("val-per").innerText = "+" + gameState.stats.per;
    document.getElementById("val-cha").innerText = "+" + gameState.stats.cha;

    const inv = document.getElementById("inventory-list");
    inv.innerHTML = gameState.inventory.length === 0
        ? `<p class="empty-inv">В карманах пока пусто...</p>`
        : gameState.inventory.map(i => `<div class="inv-item"><span>🎒</span><div><strong>${i.name}</strong><br><small style="color:var(--accent)">+${i.bonus} (${statNames[i.stat]})</small></div></div>`).join("");
}

function loadNode(id, isRestoring = false) {
    const node = STORY[id];
    if (!node) return addSystemMessage("⚠️ Сцена '" + id + "' не найдена.");

    gameState.currentNode = id;

    if (!isRestoring) {
        if (node.threatLevel) { gameState.threatLevel = node.threatLevel; addSystemMessage(`👁️ Уровень угрозы Теней: ${node.threatLevel}/4`); }
        if (node.hp) {
            gameState.hp += node.hp;
            addSystemMessage(node.hp > 0 ? `❤️ Здоровье +${node.hp}` : `💔 Здоровье ${node.hp}`);
            if (node.hp < 0) buzz([120, 60, 180]);
        }
        if (node.sanity) {
            gameState.sanity += node.sanity;
            addSystemMessage(node.sanity > 0 ? `🧠 Рассудок +${node.sanity}` : `🌀 Рассудок ${node.sanity}`);
            if (node.sanity <= -10) buzz([100, 50, 200]);
        }
        if (node.setFlag) Object.assign(gameState.flags, node.setFlag);
        if (node.giveItem) {
            gameState.inventory.push({ ...node.giveItem });
            addSystemMessage(`🎒 Найден предмет: ${node.giveItem.name}`);
            buzz(40);
        }
    }

    updateHUD();

    if (gameState.hp <= 0) {
        buzz([300, 100, 300]);
        clearSavedGame();
        addMasterMessage("Мастер", null, "Твои силы иссякли. Темнота поглощает Сосновку...\n\n[ИГРА ОКОНЧЕНА]");
        document.getElementById("choices-panel").innerHTML = `<button class="choice-btn" onclick="showScreen('screen-chapters')">🔄 В главное меню</button>`;
        return;
    }

    if (node.bgm) playBgm(node.bgm);
    if (node.sfx) {
        playSfx(node.sfx);
        if (node.sfx === "scare.mp3") buzz([250, 80, 300]);
    }
    if (node.image) addSceneImage(node.image);

    const txt = typeof node.text === "function" ? node.text(gameState) : node.text;
    addMasterMessage(node.speaker || "Рассказчик", node.avatar || null, txt);

    unlockEnding(id);

    if (id.startsWith("ending_")) {
        clearSavedGame();
    } else {
        saveGameProgress();
    }

    renderChoices(node.choices || []);
}

function renderChoices(choices) {
    const panel = document.getElementById("choices-panel");
    panel.innerHTML = "";
    choices.forEach(c => {
        if (c.condition && !c.condition(gameState)) return;
        const btn = document.createElement("button");
        btn.className = "choice-btn";
        if (c.check) {
            btn.innerHTML = `<span class="choice-tag">[🎲 ${statNames[c.check.stat]} | Сл. ${c.check.diff}]</span> ${c.text}`;
            btn.onclick = () => { playSfx("click.mp3"); buzz(20); openDiceModal(c); };
        } else {
            btn.innerText = c.text;
            btn.onclick = () => {
                playSfx("click.mp3");
                buzz(20);
                if (c.next === "start") {
                    if (currentBgm) { currentBgm.pause(); currentBgm = null; currentBgmSrc = ""; }
                    showScreen("screen-chapters");
                } else {
                    addPlayerMessage(c.text);
                    loadNode(c.next);
                }
            };
        }
        panel.appendChild(btn);
    });
}

function openDiceModal(choice) {
    const check = choice.check;
    const modal = document.getElementById("modal-dice");
    const itemsBox = document.getElementById("dice-item-select");
    const diceBox = document.getElementById("dice-animation");
    const resText = document.getElementById("dice-result-text");
    const rollBtn = document.getElementById("btn-roll-confirm");
    const bonus = gameState.stats[check.stat] || 0;
    let selIdx = -1;

    document.getElementById("dice-title").innerText = `Проверка: ${statNames[check.stat]}`;
    document.getElementById("dice-desc").innerText = `Нужно выбить: ${check.diff} (Твой бонус: +${bonus})`;
    diceBox.innerText = "🎲"; resText.innerText = ""; rollBtn.disabled = false; itemsBox.innerHTML = "";

    const matches = gameState.inventory.map((item, idx) => ({ item, idx })).filter(e => e.item.stat === check.stat || e.item.stat === "any");
    if (matches.length > 0) {
        itemsBox.innerHTML = `<small style="color:var(--text-muted)">Выбери предмет (сломается после броска):</small>`;
        matches.forEach(e => {
            const opt = document.createElement("div");
            opt.className = "dice-item-option";
            opt.innerText = `🎒 ${e.item.name} (+${e.item.bonus})`;
            opt.onclick = () => {
                document.querySelectorAll(".dice-item-option").forEach(el => el.classList.remove("selected"));
                selIdx = selIdx === e.idx ? -1 : e.idx;
                if (selIdx !== -1) opt.classList.add("selected");
            };
            itemsBox.appendChild(opt);
        });
    }

    modal.classList.remove("hidden");
    rollBtn.onclick = () => {
        playSfx("dice.mp3");
        buzz([30, 40, 30, 40, 30]);
        rollBtn.disabled = true;
        let itemBonus = 0, usedName = "";
        if (selIdx !== -1) {
            itemBonus = gameState.inventory[selIdx].bonus;
            usedName = gameState.inventory[selIdx].name;
            gameState.inventory.splice(selIdx, 1);
            updateHUD();
        }
        let ticks = 0;
        const timer = setInterval(() => {
            diceBox.innerText = Math.floor(Math.random() * 20) + 1;
            if (++ticks > 10) {
                clearInterval(timer);
                const roll = Math.floor(Math.random() * 20) + 1;
                const total = roll + bonus + itemBonus;
                const ok = total >= check.diff;
                diceBox.innerText = roll;
                resText.style.color = ok ? "#81c784" : "#ff7b7b";
                resText.innerText = `${roll} + ${bonus}${itemBonus ? "+" + itemBonus : ""} = ${total} (${ok ? "УСПЕХ" : "ПРОВАЛ"})`;
                buzz(ok ? 50 : [150, 60, 150]);
                setTimeout(() => {
                    modal.classList.add("hidden");
                    addPlayerMessage(choice.text);
                    if (usedName) addSystemMessage(`💥 Использован: «${usedName}»`);
                    addSystemMessage(`🎲 Бросок: ${total} из ${check.diff} — ${ok ? "Успех" : "Провал"}`);
                    loadNode(ok ? check.success : check.fail);
                }, 1100);
            }
        }, 50);
    };
}

function addSceneImage(src) {
    const feed = document.getElementById("chat-feed");
    const div = document.createElement("div");
    div.className = "msg-scene-img";
    div.innerHTML = `<img src="${src}" onerror="this.parentElement.classList.add('missing');this.parentElement.innerText='🖼️ Слот для фото: ${src}'">`;
    feed.appendChild(div);
    feed.scrollTop = feed.scrollHeight;
}

function addMasterMessage(speaker, avatar, text) {
    const feed = document.getElementById("chat-feed");
    const row = document.createElement("div");
    row.className = "msg-row master";
    const av = avatar ? `<div class="msg-avatar"><img src="${avatar}" onerror="this.style.display='none';this.parentElement.innerText='👤'"></div>` : `<div class="msg-avatar">📖</div>`;
    row.innerHTML = `${av}<div class="msg-bubble"><span class="msg-speaker">${speaker}</span>${text}</div>`;
    feed.appendChild(row);
    feed.scrollTop = feed.scrollHeight;
}

function addPlayerMessage(text) {
    const feed = document.getElementById("chat-feed");
    const row = document.createElement("div");
row.className = "msg-row player";
row.innerHTML = `<div class="msg-bubble">${text}</div>`;
feed.appendChild(row);
feed.scrollTop = feed.scrollHeight;
}
function addSystemMessage(text) {
const feed = document.getElementById("chat-feed");
const div = document.createElement("div");
div.className = "msg-system";
div.innerText = text;
feed.appendChild(div);
feed.scrollTop = feed.scrollHeight;
}
function toggleModal(id) { document.getElementById(id).classList.toggle("hidden"); }
function closeModalOutside(e, id) { if (e.target.id === id) toggleModal(id); }