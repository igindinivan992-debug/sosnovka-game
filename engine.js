const gameState = {
    heroName: "", hp: 100, sanity: 100, threatLevel: 1,
    stats: { str: 0, agi: 0, per: 0, cha: 0 },
    inventory: [], flags: {}
};

const statNames = { str: "Сила", agi: "Ловкость", per: "Внимательность", cha: "Харизма" };

let soundEnabled = true, currentBgm = null, currentBgmSrc = "";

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

window.onload = () => renderHeroes();

function handleImgError(img) {
    img.style.display = "none";
    if (img.parentElement) img.parentElement.classList.add("missing");
}

function showScreen(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
}

function selectChapter(num) {
    if (num === 1) { playSfx("click.mp3"); showScreen("screen-heroes"); }
}

function renderHeroes() {
    const list = document.getElementById("heroes-list");
    list.innerHTML = "";
    HEROES.forEach(h => {
        const card = document.createElement("div");
        card.className = "hero-card";
        card.onclick = () => { playSfx("click.mp3"); startGame(h); };
        card.innerHTML = `<div class="hero-avatar-slot"><img src="${h.avatar}" onerror="this.style.display='none';this.parentElement.innerText='🧑'"></div><div class="hero-info"><h3>${h.name}</h3><p>${h.desc}</p><div class="hero-bonuses">${h.bonusText}</div></div>`;
        list.appendChild(card);
    });
}

function startGame(h) {
    Object.assign(gameState, { heroName: h.name, hp: 100, sanity: 100, threatLevel: 1, stats: { ...h.stats }, inventory: [], flags: {} });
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

function loadNode(id) {
    const node = STORY[id];
    if (!node) return addSystemMessage("⚠️ Сцена '" + id + "' не найдена.");

    if (node.threatLevel) { gameState.threatLevel = node.threatLevel; addSystemMessage(`👁️ Уровень угрозы Теней: ${node.threatLevel}/4`); }
    if (node.hp) { gameState.hp += node.hp; addSystemMessage(node.hp > 0 ? `❤️ Здоровье +${node.hp}` : `💔 Здоровье ${node.hp}`); }
    if (node.sanity) { gameState.sanity += node.sanity; addSystemMessage(node.sanity > 0 ? `🧠 Рассудок +${node.sanity}` : `🌀 Рассудок ${node.sanity}`); }
    if (node.setFlag) Object.assign(gameState.flags, node.setFlag);
    if (node.giveItem) { gameState.inventory.push({ ...node.giveItem }); addSystemMessage(`🎒 Найден предмет: ${node.giveItem.name}`); }

    updateHUD();

    if (gameState.hp <= 0) {
        addMasterMessage("Мастер", null, "Твои силы иссякли. Темнота поглощает Сосновку...\n\n[ИГРА ОКОНЧЕНА]");
        document.getElementById("choices-panel").innerHTML = `<button class="choice-btn" onclick="showScreen('screen-chapters')">🔄 В главное меню</button>`;
        return;
    }

    if (node.bgm) playBgm(node.bgm);
    if (node.sfx) playSfx(node.sfx);
    if (node.image) addSceneImage(node.image);
    const txt = typeof node.text === "function" ? node.text(gameState) : node.text;
    addMasterMessage(node.speaker || "Рассказчик", node.avatar || null, txt);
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
            btn.onclick = () => { playSfx("click.mp3"); openDiceModal(c); };
        } else {
            btn.innerText = c.text;
            btn.onclick = () => { playSfx("click.mp3"); addPlayerMessage(c.text); loadNode(c.next); };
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
