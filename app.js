/* ===== ÁUDIO ===== */
let audioCtx = null;
let soundOn = true;

function initAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}
function playTone(freq, type, duration, delay = 0, gainVal = 0.15) {
  if (!soundOn) return;
  initAudio();
  if (!audioCtx) return;
  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(gainVal, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration);
}
function sfxHit(streak, isSquare) {
  const base = 440 + Math.min(streak, 10) * 35;
  playTone(base, "triangle", 0.14, 0, 0.18);
  playTone(base * 1.25, "sine", 0.22, 0.08, 0.18);
  if (isSquare) playTone(base * 1.5, "triangle", 0.3, 0.16, 0.2);
}
function sfxWrong() {
  playTone(190, "sawtooth", 0.16, 0, 0.12);
  playTone(150, "sawtooth", 0.22, 0.12, 0.12);
}
function sfxTrophy() {
  [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => playTone(n, "triangle", 0.28, i * 0.11, 0.22));
}
function sfxKey() { playTone(520, "sine", 0.05, 0, 0.06); }

/* ===== CONFETES ===== */
function spawnConfetti(x, y, count = 24) {
  const colors = ["#f59e0b", "#06b6d4", "#ec4899", "#22c55e", "#8b5cf6", "#fde047"];
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "confetti";
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.background = colors[i % colors.length];
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5);
    const dist = 60 + Math.random() * 110;
    el.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    el.style.setProperty("--dy", `${Math.sin(angle) * dist - 30}px`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }
}

/* ===== TROFÉUS (iguais nos dois modos) ===== */
const TROPHIES = [
  { id: "c3", icon: "🥉", short: "Combo 3", title: "Medalha de Bronze!", desc: "Você acertou 3 seguidas sem errar!", check: s => s.streak >= 3 },
  { id: "c5", icon: "🥈", short: "Combo 5", title: "Medalha de Prata!", desc: "Sequência incrível de 5 acertos seguidos!", check: s => s.streak >= 5 },
  { id: "c10", icon: "🥇", short: "Combo 10", title: "Medalha de Ouro!", desc: "10 acertos seguidos! Você está imparável!", check: s => s.streak >= 10 },
  { id: "row", icon: "🎖️", short: "1 Linha", title: "Tabuada Completa!", desc: "Você fechou uma linha inteira da tabuada!", check: s => s.completedRows >= 1 },
  { id: "diag5", icon: "💎", short: "5 Quadrados", title: "Caçador de Quadrados!", desc: "5 quadrados perfeitos conquistados!", check: s => s.squaresDone >= 5 },
  { id: "diag10", icon: "👑", short: "Diagonal", title: "Rei dos Quadrados!", desc: "Todos os 10 quadrados perfeitos conquistados!", check: s => s.squaresDone >= 10 },
  { id: "master", icon: "🏆", short: "100 Casas", title: "Troféu Mestre Supremo!", desc: "Todas as 100 casas da tabuada foram vencidas!", check: s => s.done.length >= 100 }
];

/* ===== ESTADO ===== */
const KEY = "tabuadaSuperStar";
const novoEstado = () => ({
  stars: 0, streak: 0, done: [], unlocked: [], squaresDone: 0, completedRows: 0,
  guide: true, onlySquares: false, mode: "matrix", target: null, pendente: null
});
function carregar() {
  try { return Object.assign(novoEstado(), JSON.parse(localStorage.getItem(KEY) || "null") || {}); }
  catch { return novoEstado(); }
}
let state = carregar();
let target = { r: 6, c: 6 };
let input = "";
let erros = 0;           // erros na pergunta atual (quiz)
let filaTroféus = [];

const $ = id => document.getElementById(id);
const grid = $("grid");
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }

/* ===== RECOMPENSAS ===== */
function contarLinhas() {
  let n = 0;
  for (let r = 1; r <= 10; r++) {
    let ok = true;
    for (let c = 1; c <= 10; c++) if (!state.done.includes(`${r}x${c}`)) { ok = false; break; }
    if (ok) n++;
  }
  return n;
}
function checarRecompensas() {
  state.completedRows = contarLinhas();
  for (const t of TROPHIES) {
    if (!state.unlocked.includes(t.id) && t.check(state)) {
      state.unlocked.push(t.id);
      filaTroféus.push(t);
    }
  }
  save();
  mostrarProximoTroféu();
}
function mostrarProximoTroféu() {
  if ($("rewardModal").classList.contains("show") || !filaTroféus.length) return;
  const t = filaTroféus.shift();
  $("rewardIcon").textContent = t.icon;
  $("rewardTitle").textContent = t.title;
  $("rewardDesc").textContent = t.desc;
  $("rewardModal").classList.add("show");
  sfxTrophy();
  spawnConfetti(innerWidth / 2, innerHeight / 2, 45);
}

/* ===== LÓGICA COMUM AOS DOIS MODOS ===== */
function acertou(cx, cy) {
  const { r, c } = target;
  const key = `${r}x${c}`;
  const isSq = r === c;
  state.streak += 1;
  const gain = (isSq ? 20 : 10) + Math.floor(state.streak / 3) * 5;
  state.stars += gain;
  if (!state.done.includes(key)) {
    state.done.push(key);
    if (isSq) state.squaresDone += 1;
  }
  sfxHit(state.streak, isSq);
  spawnConfetti(cx, cy, isSq ? 30 : 16);
  const msg = `Boa! ${r} × ${c} = ${r * c} (+${gain} ⭐)`;
  checarRecompensas();
  proximaMissao(msg);
}

function errou() {
  state.streak = 0;
  erros += 1;
  sfxWrong();
  save();
}

function proximaMissao(msg) {
  const cand = [];
  for (let r = 1; r <= 10; r++) for (let c = 1; c <= 10; c++) {
    if (state.onlySquares && r !== c) continue;
    if (!state.done.includes(`${r}x${c}`)) cand.push({ r, c });
  }
  if (!cand.length) {
    for (let r = 1; r <= 10; r++) for (let c = 1; c <= 10; c++)
      if (!state.onlySquares || r === c) cand.push({ r, c });
  }
  let novo;
  do { novo = cand[Math.floor(Math.random() * cand.length)]; }
  while (cand.length > 1 && novo.r === target.r && novo.c === target.c);
  target = novo;
  state.target = target;   // fechar e reabrir o jogo não troca a conta
  save();
  $("answerBox").classList.remove("wrong", "right");
  input = "";
  erros = 0;
  render();
  $("questHint").textContent = msg || dicaPadrao();
}
function retomar(t) {
  target = state.target = t;
  input = "";
  erros = 0;
  save();
  render();
  $("questHint").textContent = dicaPadrao();
}
const dicaPadrao = () => state.mode === "quiz"
  ? "Digite o resultado e toque em ✔"
  : `Toque no cruzamento da linha ${target.r} com a coluna ${target.c}`;

/* ===== MATRIZ ===== */
function montarTabela() {
  let h = "<thead><tr><th>×</th>";
  for (let c = 1; c <= 10; c++) h += `<th data-hc="${c}">${c}</th>`;
  h += "</tr></thead><tbody>";
  for (let r = 1; r <= 10; r++) {
    h += `<tr><th data-hr="${r}">${r}</th>`;
    for (let c = 1; c <= 10; c++) {
      const cls = r === c ? "diag" : (r < c ? "upper" : "lower");
      h += `<td class="${cls}" data-r="${r}" data-c="${c}">${r * c}</td>`;
    }
    h += "</tr>";
  }
  grid.innerHTML = h + "</tbody>";
}

grid.addEventListener("click", e => {
  const td = e.target.closest("td");
  if (!td || state.mode !== "matrix") return;
  const r = +td.dataset.r, c = +td.dataset.c;
  const rect = td.getBoundingClientRect();
  if (r === target.r && c === target.c) {
    acertou(rect.left + rect.width / 2, rect.top + rect.height / 2);
  } else {
    errou();
    render();
    $("questHint").textContent = `Quase! Essa casa é ${r} × ${c} = ${r * c}`;
    td.classList.remove("wrong"); void td.offsetWidth; td.classList.add("wrong");
  }
});

/* ===== QUIZ ===== */
function atualizarResposta() {
  const box = $("answerBox");
  box.textContent = input || "Digite a resposta";
  box.classList.toggle("empty", !input);
}
function animar(el, cls) { el.classList.remove("wrong", "right"); void el.offsetWidth; el.classList.add(cls); }

function tecla(k) {
  if ($("rewardModal").classList.contains("show") || $("pwModal").classList.contains("show") || state.mode !== "quiz") return;
  if (k === "del") { input = input.slice(0, -1); sfxKey(); atualizarResposta(); return; }
  if (k === "ok") { responder(); return; }
  if (input.length >= 3) return;
  input += k; sfxKey(); atualizarResposta();
}

function responder() {
  if (!input) return;
  const box = $("answerBox");
  const esperado = target.r * target.c;
  if (+input === esperado) {
    animar(box, "right");
    const rect = box.getBoundingClientRect();
    acertou(rect.left + rect.width / 2, rect.top + rect.height / 2);
  } else {
    errou();
    animar(box, "wrong");
    if (erros >= 2) {
      // segunda tentativa errada: mostra a resposta e passa para outra conta
      proximaMissao(`Era ${target.r} × ${target.c} = ${esperado}. Vamos para outra!`);
    } else {
      input = "";
      render();
      $("questHint").textContent = "Quase! Tente de novo 💪";
    }
  }
}

$("keypad").addEventListener("click", e => {
  const b = e.target.closest(".key");
  if (b) tecla(b.dataset.k);
});
addEventListener("keydown", e => {
  if (document.querySelector("#pwModal.show, #installModal.show")) return;
  if (e.key >= "0" && e.key <= "9") tecla(e.key);
  else if (e.key === "Backspace") tecla("del");
  else if (e.key === "Enter") tecla("ok");
});

/* ===== RENDER ===== */
function render() {
  const quiz = state.mode === "quiz";
  $("starsVal").textContent = state.stars;
  $("comboVal").textContent = `${state.streak}x`;
  $("comboPill").classList.toggle("hot", state.streak >= 3);
  $("progressFill").style.width = `${Math.min(100, state.done.length)}%`;
  $("progressText").textContent = `${state.done.length} / 100 casas conquistadas`;

  $("modeMatrix").classList.toggle("on", !quiz);
  $("modeQuiz").classList.toggle("on", quiz);
  $("matrixView").classList.toggle("hidden", quiz);
  $("quizView").classList.toggle("hidden", !quiz);
  $("btnGuide").classList.toggle("hidden", quiz);
  document.querySelector(".controls").style.gridTemplateColumns = quiz ? "1fr 1fr" : "";

  const isSq = target.r === target.c;
  $("questBadge").textContent = isSq
    ? "💎 Quadrado Perfeito (2x Estrelas)"
    : (quiz ? "⚡ Desafio Quiz" : "🎯 Desafio da Matriz");
  $("questMath").textContent = `${target.r} × ${target.c} = ?`;

  $("btnGuide").textContent = state.guide ? "👀 Com Pistas" : "🧠 Modo Desafio";
  $("btnGuide").classList.toggle("active-blue", state.guide);
  $("btnSquares").classList.toggle("active-gold", state.onlySquares);

  if (!quiz) {
    grid.querySelectorAll("th").forEach(th => th.classList.remove("guide"));
    if (state.guide) {
      grid.querySelector(`th[data-hr="${target.r}"]`)?.classList.add("guide");
      grid.querySelector(`th[data-hc="${target.c}"]`)?.classList.add("guide");
    }
    grid.querySelectorAll("td").forEach(td => {
      const r = +td.dataset.r, c = +td.dataset.c;
      const done = state.done.includes(`${r}x${c}`);
      td.classList.toggle("done", done);
      td.classList.toggle("guide-cell", state.guide && !done && (r === target.r || c === target.c));
      td.textContent = (!state.guide && !done) ? "?" : r * c;
    });
  }
  atualizarResposta();

  $("shelf").innerHTML = TROPHIES.map(t =>
    `<div class="trophy-mini ${state.unlocked.includes(t.id) ? "unlocked" : ""}">${t.icon}<span>${t.short}</span></div>`
  ).join("");
}

/* ===== BOTÕES ===== */
function definirModo(m) {
  state.mode = m; save();
  input = ""; erros = 0;
  render();
  $("questHint").textContent = dicaPadrao();
}
$("modeMatrix").onclick = () => definirModo("matrix");
$("modeQuiz").onclick = () => definirModo("quiz");
$("btnClaim").onclick = () => { $("rewardModal").classList.remove("show"); mostrarProximoTroféu(); };
$("btnSound").onclick = () => {
  soundOn = !soundOn;
  $("btnSound").textContent = soundOn ? "🔊" : "🔇";
  if (soundOn) playTone(660, "triangle", 0.12);
};
$("btnGuide").onclick = () => { state.guide = !state.guide; save(); render(); };
$("btnSquares").onclick = () => {
  // ligar e desligar o filtro não serve para pular: cada lado guarda a sua conta
  const voltar = state.pendente;
  state.pendente = target;
  state.onlySquares = !state.onlySquares;
  if (voltar && !state.done.includes(`${voltar.r}x${voltar.c}`)) retomar(voltar);
  else proximaMissao();
};
/* Senha de pai/professor para pular (guardada à parte, não é apagada no reset) */
const PW_KEY = "tabuadaSenhaPular";
async function hashSenha(s) {
  const txt = "tabuada::" + s;
  if (crypto.subtle) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  }
  let h = 5381; for (const ch of txt) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return "d" + h;
}
function pedirSenha() {            // resolve true se liberado, false se cancelado
  return new Promise(resolve => {
    const guardada = localStorage.getItem(PW_KEY);
    const criar = !guardada;
    const [i1, i2, msg] = [$("pwInput"), $("pwInput2"), $("pwMsg")];
    $("pwTitle").textContent = criar ? "Crie a senha do pular" : "Senha do pai/professor";
    $("pwDesc").textContent = criar
      ? "Só quem souber esta senha poderá liberar o botão Pular. Pode ser qualquer senha."
      : "Peça ao pai ou professor para liberar o pulo.";
    i2.classList.toggle("hidden", !criar);
    i1.value = i2.value = ""; msg.textContent = "";
    $("pwModal").classList.add("show");
    setTimeout(() => i1.focus(), 50);
    const fechar = ok => {
      $("pwModal").classList.remove("show");
      $("pwForm").onsubmit = $("pwCancel").onclick = null;
      resolve(ok);
    };
    $("pwCancel").onclick = () => fechar(false);
    $("pwForm").onsubmit = async e => {
      e.preventDefault();
      if (!i1.value) { msg.textContent = "Digite a senha."; return; }
      if (criar) {
        if (i1.value !== i2.value) { msg.textContent = "As senhas não são iguais."; return; }
        localStorage.setItem(PW_KEY, await hashSenha(i1.value));
        fechar(true);
      } else if (await hashSenha(i1.value) === guardada) {
        fechar(true);
      } else {
        sfxWrong(); msg.textContent = "Senha errada."; i1.value = "";
      }
    };
  });
}
$("btnSkip").onclick = async () => {
  if (!(await pedirSenha())) return;
  state.streak = 0; save(); proximaMissao("Pulou! Nova missão sorteada.");
};
$("btnReset").onclick = () => {
  if (!confirm("Apagar todas as estrelas e conquistas e começar de novo?")) return;
  const modo = state.mode;
  state = novoEstado(); state.mode = modo;
  save();
  proximaMissao("Novo jogo iniciado!");
};

/* ===== INÍCIO ===== */
montarTabela();
if (state.target) retomar(state.target); else proximaMissao();

/* ===== INSTALAÇÃO ===== */
const instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ehIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const ehAndroid = /Android/.test(navigator.userAgent);
let convite = null;        // convite de instalação do Chrome/Edge/Samsung

addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  convite = e;
  if (!instalado) $("btnInstall").classList.remove("hidden");
});
addEventListener("appinstalled", () => $("btnInstall").classList.add("hidden"));
if (!instalado && (ehIOS || ehAndroid)) $("btnInstall").classList.remove("hidden");

$("btnInstall").onclick = async () => {
  if (convite) {
    const c = convite;
    convite = null;        // cada convite só pode ser usado uma vez
    await c.prompt();
    return;
  }
  const passos = ehIOS
    ? ["Abra este link no <b>Safari</b>.", "Toque em <b>Compartilhar</b> (quadrado com seta para cima).", "Escolha <b>Adicionar à Tela de Início</b>."]
    : ["Abra este link no <b>Chrome</b>.", "Toque nos <b>três pontinhos</b> ⋮ no alto da tela.", "Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>."];
  $("installSteps").innerHTML = passos.map(p => `<li>${p}</li>`).join("");
  $("installModal").classList.add("show");
};
$("btnInstallOk").onclick = () => $("installModal").classList.remove("show");
if (instalado) navigator.storage?.persist?.().catch(() => {});  // pede para o celular não apagar o progresso

/* ===== ATUALIZAÇÃO AUTOMÁTICA ===== */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  const jaTinhaVersao = !!navigator.serviceWorker.controller;
  let mexeu = false, novaVersao = false;
  addEventListener("pointerdown", () => { mexeu = true; }, { once: true });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!jaTinhaVersao) return;            // primeira visita: já está na versão certa
    if (!mexeu || document.hidden) location.reload();
    else novaVersao = true;                // não interrompe a criança no meio da conta
  });
  navigator.serviceWorker.register("sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => {
      if (novaVersao) { location.reload(); return; }
      if (!document.hidden) reg.update().catch(() => {});
    });
  }).catch(() => {});
}
