const stickerLayer = document.getElementById("stickerLayer");
const giftScene = document.getElementById("giftScene");
const letterScene = document.getElementById("letterScene");
const giftBox = document.getElementById("giftBox");
const envelope = document.getElementById("envelope");
const envelopeWrap = document.querySelector(".envelope-wrap");
const letterCard = document.getElementById("letterCard");
const backToGift = document.getElementById("backToGift");
const letterTitle = document.getElementById("letterTitle");
const letterContent = document.getElementById("letterContent");
const letterCornerLeft = document.getElementById("letterCornerLeft");
const letterCornerRight = document.getElementById("letterCornerRight");
const happyPicLeft = document.getElementById("happyPicLeft");
const happyPicRight = document.getElementById("happyPicRight");
const choiceArea = document.getElementById("choiceArea");
const yesBtn = document.getElementById("yesBtn");
const noBtn = document.getElementById("noBtn");
const teaseText = document.getElementById("teaseText");
const happyState = document.getElementById("happyState");
const copyProofBtn = document.getElementById("copyProofBtn");
const retryQuestionBtn = document.getElementById("retryQuestionBtn");
const copyStatus = document.getElementById("copyStatus");
const soundToggle = document.getElementById("soundToggle");
const capyEyes = document.getElementById("capyEyes");
const capyMouth = document.getElementById("capyMouth");

letterTitle.textContent = APP_DATA.letterTitle;
letterContent.textContent = APP_DATA.letterContent;

const TEASE_LINES = [
  "เอ๊ะ กดพลาดป่ะเนี่ย ลองใหม่",
  "หนีอีกแล้ววว ปุ่มเขียวรออยู่ตรงนั้น",
  "เล็กลงเรื่อยๆ แล้วนะ จะกดทันไหม",
  "คาปิบาร่าเริ่มงอนแล้วนะเนี่ย",
  "ยอมเถอะ ปุ่มเขียวใหญ่จนจะล้นจอแล้ว"
];

let currentStickerSource = APP_DATA.defaultImage;
let currentProcessedSource = APP_DATA.defaultImage;
let noDodgeCount = 0;
let yesScale = 1;
let noScale = 1;
let pointerFollowActive = false;
let soundEnabled = true;
let audioCtx = null;

function playTone(type) {
  if (!soundEnabled) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === "suspended") audioCtx.resume();

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "pop") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.11);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === "dodge") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === "win") {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const nOsc = audioCtx.createOscillator();
        const nGain = audioCtx.createGain();
        nOsc.type = "triangle";
        nOsc.frequency.setValueAtTime(freq, now + i * 0.08);
        nGain.gain.setValueAtTime(0.07, now + i * 0.08);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
        nOsc.connect(nGain);
        nGain.connect(audioCtx.destination);
        nOsc.start(now + i * 0.08);
        nOsc.stop(now + i * 0.08 + 0.26);
      });
    }
  } catch (_) {}
}

function updateCapyMood() {
  if (!capyEyes || !capyMouth) return;
  if (noDodgeCount >= 3) {
    capyEyes.innerHTML = `
      <path d="M56 72 L72 67 M56 72 L72 77" stroke="#432b20" stroke-width="3" stroke-linecap="round" fill="none" />
      <path d="M124 72 L108 67 M124 72 L108 77" stroke="#432b20" stroke-width="3" stroke-linecap="round" fill="none" />
    `;
    capyMouth.setAttribute("d", "M78 102 Q90 92 102 102");
  } else {
    capyEyes.innerHTML = `
      <ellipse cx="64" cy="72" rx="6.5" ry="5" fill="#432b20" />
      <ellipse cx="116" cy="72" rx="6.5" ry="5" fill="#432b20" />
      <circle cx="62" cy="70" r="2" fill="#fff" />
      <circle cx="114" cy="70" r="2" fill="#fff" />
    `;
    capyMouth.setAttribute("d", "M78 96 Q84 102 90 95 Q96 102 102 96");
  }
}

function removeBlackEdgeBackground(src, options = {}) {
  const {
    edgeThreshold = 22,
    pocketThreshold = 14,
    removeEnclosedPockets = true
  } = options;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const { data, width, height } = imageData;
        const total = width * height;
        const visited = new Uint8Array(total);
        const queue = [];

        const isNearBlack = (idx, threshold) => {
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const maxCh = Math.max(r, g, b);
          const minCh = Math.min(r, g, b);
          return maxCh <= threshold && (maxCh - minCh) <= 10;
        };

        for (let x = 0; x < width; x++) {
          queue.push(x, 0, x, height - 1);
        }
        for (let y = 0; y < height; y++) {
          queue.push(0, y, width - 1, y);
        }

        let head = 0;
        while (head < queue.length) {
          const x = queue[head++];
          const y = queue[head++];
          if (x < 0 || y < 0 || x >= width || y >= height) continue;

          const pos = y * width + x;
          if (visited[pos]) continue;
          visited[pos] = 1;

          const idx = pos * 4;
          if (!isNearBlack(idx, edgeThreshold)) continue;

          data[idx + 3] = 0;
          queue.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
        }

        if (removeEnclosedPockets) {
          const pocketVisited = new Uint8Array(total);

          for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
              const startPos = y * width + x;
              if (pocketVisited[startPos] || data[startPos * 4 + 3] === 0) continue;
              if (!isNearBlack(startPos * 4, pocketThreshold)) continue;

              const comp = [];
              const compQueue = [x, y];
              pocketVisited[startPos] = 1;
              let touchesBorder = false;
              let headP = 0;

              while (headP < compQueue.length) {
                const cx = compQueue[headP++];
                const cy = compQueue[headP++];

                if (cx <= 0 || cy <= 0 || cx >= width - 1 || cy >= height - 1) {
                  touchesBorder = true;
                }

                const cPos = cy * width + cx;
                comp.push(cPos);

                const neighbors = [
                  [cx + 1, cy],
                  [cx - 1, cy],
                  [cx, cy + 1],
                  [cx, cy - 1]
                ];

                for (let i = 0; i < neighbors.length; i++) {
                  const nx = neighbors[i][0];
                  const ny = neighbors[i][1];
                  if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
                  const nPos = ny * width + nx;
                  if (pocketVisited[nPos]) continue;
                  const nIdx = nPos * 4;
                  if (data[nIdx + 3] === 0) continue;
                  if (!isNearBlack(nIdx, pocketThreshold)) continue;
                  pocketVisited[nPos] = 1;
                  compQueue.push(nx, ny);
                }
              }

              if (!touchesBorder && comp.length >= 25) {
                for (let i = 0; i < comp.length; i++) {
                  data[comp[i] * 4 + 3] = 0;
                }
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch (err) {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

function getPositionsForViewport() {
  const isCompact = window.innerWidth <= 900 || window.innerHeight <= 680;
  if (isCompact && Array.isArray(APP_DATA.mobileStickerPositions)) {
    return APP_DATA.mobileStickerPositions;
  }
  return APP_DATA.stickerPositions;
}

function paintStickerLayer(src) {
  const positions = getPositionsForViewport();
  stickerLayer.innerHTML = "";

  positions.forEach((pos) => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "สติกเกอร์";
    img.className = "sticker-item";
    img.style.left = `${pos.x}%`;
    img.style.top = `${pos.y}%`;
    img.style.setProperty("--rot", `${pos.rot}deg`);
    stickerLayer.appendChild(img);
  });
}

async function renderStickers(src) {
  currentStickerSource = src;
  currentProcessedSource = await removeBlackEdgeBackground(src, {
    edgeThreshold: 14,
    pocketThreshold: 12,
    removeEnclosedPockets: false
  });
  if (currentStickerSource !== src) return;
  paintStickerLayer(currentProcessedSource);
}

async function renderLetterCorners() {
  if (letterCornerLeft && APP_DATA.letterCornerLeft) {
    const leftData = await removeBlackEdgeBackground(APP_DATA.letterCornerLeft, {
      edgeThreshold: 20,
      pocketThreshold: 16,
      removeEnclosedPockets: true
    });
    letterCornerLeft.src = leftData;
    if (happyPicLeft) happyPicLeft.src = leftData;
  }
  if (letterCornerRight && APP_DATA.letterCornerRight) {
    const rightData = await removeBlackEdgeBackground(APP_DATA.letterCornerRight, {
      edgeThreshold: 28,
      pocketThreshold: 26,
      removeEnclosedPockets: true
    });
    letterCornerRight.src = rightData;
    if (happyPicRight) happyPicRight.src = rightData;
  }
}

function spawnBurst(originEl) {
  const rect = originEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const icons = ["♥", "✦", "♡", "✿"];

  for (let i = 0; i < 18; i++) {
    const el = document.createElement("span");
    el.className = "particle";
    el.textContent = icons[i % icons.length];
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    const angle = (Math.PI * 2 * i) / 18;
    const dist = 90 + Math.random() * 110;
    el.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    el.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }
}

function spawnCelebrationHearts() {
  const icons = ["♥", "💖", "💕", "✦"];
  for (let i = 0; i < 26; i++) {
    const el = document.createElement("span");
    el.className = "celebration-heart";
    el.textContent = icons[i % icons.length];
    el.style.left = `${10 + Math.random() * 80}vw`;
    el.style.top = `${55 + Math.random() * 35}vh`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1900);
  }
}

function resetChoiceButtons() {
  noDodgeCount = 0;
  yesScale = 1;
  noScale = 1;
  pointerFollowActive = false;

  yesBtn.style.position = "";
  yesBtn.style.left = "";
  yesBtn.style.top = "";
  yesBtn.style.transform = "scale(1)";

  noBtn.style.position = "";
  noBtn.style.left = "";
  noBtn.style.top = "";
  noBtn.style.transform = "scale(1)";

  teaseText.textContent = "";
  copyStatus.textContent = "";
  updateCapyMood();

  choiceArea.classList.remove("hidden");
  happyState.classList.add("hidden");
}

function moveNoAndSwapYes(event) {
  event.preventDefault();
  event.stopPropagation();
  playTone("dodge");

  const noRect = noBtn.getBoundingClientRect();
  const cardRect = letterCard.getBoundingClientRect();
  const pad = 16;

  const prevLeft = noRect.left;
  const prevTop = noRect.top;

  noDodgeCount += 1;
  noScale = Math.max(0.45, 1 - noDodgeCount * 0.1);
  yesScale = Math.min(2.15, 1 + noDodgeCount * 0.16);

  teaseText.textContent = TEASE_LINES[(noDodgeCount - 1) % TEASE_LINES.length];
  updateCapyMood();

  const maxX = Math.max(pad, window.innerWidth - noRect.width - pad);
  const maxY = Math.max(96, window.innerHeight - noRect.height - pad);

  let nextX = pad + Math.random() * (maxX - pad);
  let nextY = 96 + Math.random() * (maxY - 96);

  if (
    nextX > cardRect.left - 40 &&
    nextX < cardRect.right + 40 &&
    nextY > cardRect.top - 30 &&
    nextY < cardRect.bottom + 30
  ) {
    nextY = nextY < window.innerHeight / 2 ? maxY : 96;
  }

  noBtn.style.position = "fixed";
  noBtn.style.left = `${nextX}px`;
  noBtn.style.top = `${nextY}px`;
  noBtn.style.transform = `scale(${noScale})`;

  yesBtn.style.position = "fixed";
  yesBtn.style.left = `${prevLeft}px`;
  yesBtn.style.top = `${prevTop}px`;
  yesBtn.style.transform = `scale(${yesScale})`;
  pointerFollowActive = true;
}

function followPointerWithYes(clientX, clientY) {
  if (!pointerFollowActive || letterScene.classList.contains("hidden") || choiceArea.classList.contains("hidden")) {
    return;
  }
  const rect = yesBtn.getBoundingClientRect();
  const clampedX = Math.min(
    Math.max(16, clientX - rect.width / 2),
    window.innerWidth - rect.width - 16
  );
  const clampedY = Math.min(
    Math.max(96, clientY - rect.height / 2),
    window.innerHeight - rect.height - 16
  );

  yesBtn.style.left = `${clampedX}px`;
  yesBtn.style.top = `${clampedY}px`;
}

soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  soundToggle.classList.toggle("is-muted", !soundEnabled);
  soundToggle.textContent = soundEnabled ? "🔊 เสียง" : "🔇 ปิดเสียง";
});

giftBox.addEventListener("click", () => {
  playTone("pop");
  spawnBurst(giftBox);
  setTimeout(() => {
    giftScene.classList.add("hidden");
    stickerLayer.classList.add("hidden");
    letterScene.classList.remove("hidden");
    envelope.classList.remove("hidden");
    letterCard.classList.add("hidden");
    envelopeWrap?.classList.remove("is-opened");
    resetChoiceButtons();
  }, 420);
});

envelope.addEventListener("click", () => {
  playTone("pop");
  envelope.classList.add("hidden");
  letterCard.classList.remove("hidden");
  envelopeWrap?.classList.add("is-opened");
  resetChoiceButtons();
});

noBtn.addEventListener("pointerdown", moveNoAndSwapYes);
noBtn.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
});

window.addEventListener("pointermove", (e) => {
  followPointerWithYes(e.clientX, e.clientY);
}, { passive: true });

window.addEventListener("touchmove", (e) => {
  if (!e.touches.length) return;
  followPointerWithYes(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });

yesBtn.addEventListener("click", () => {
  playTone("win");
  pointerFollowActive = false;
  yesBtn.style.position = "";
  yesBtn.style.left = "";
  yesBtn.style.top = "";
  yesBtn.style.transform = "scale(1)";
  teaseText.textContent = "";
  choiceArea.classList.add("hidden");
  happyState.classList.remove("hidden");
  spawnCelebrationHearts();
});

copyProofBtn.addEventListener("click", async () => {
  const proof = `หลักฐานยืนยัน: ตกลงชั้นเป็นเจ้าของเธอละเนาะะะ ♥ (หนีไป ${noDodgeCount} ครั้ง)`;
  try {
    await navigator.clipboard.writeText(proof);
    copyStatus.textContent = "ก๊อปหลักฐานแล้ว ส่งต่อได้เลย";
  } catch (_) {
    copyStatus.textContent = proof;
  }
});

retryQuestionBtn.addEventListener("click", () => {
  resetChoiceButtons();
});

backToGift.addEventListener("click", () => {
  resetChoiceButtons();
  envelopeWrap?.classList.remove("is-opened");
  letterScene.classList.add("hidden");
  stickerLayer.classList.remove("hidden");
  giftScene.classList.remove("hidden");
});

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => paintStickerLayer(currentProcessedSource), 120);
});

renderStickers(APP_DATA.defaultImage);
renderLetterCorners();