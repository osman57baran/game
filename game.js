document.getElementById("exitBtn").onclick = () => {
  window.location.href = "index.html";
};

const pawn1 = document.querySelector(".pawn1");
const pawn2 = document.querySelector(".pawn2");
const board = document.querySelector(".board");
const boardImg = document.getElementById("boardImg");

const diceBtn = document.getElementById("diceBtn");
const diceResult = document.getElementById("diceResult");

const redStepText = document.getElementById("redStep");
const blueStepText = document.getElementById("blueStep");

let step1 = 0;
let step2 = 0;
let currentPlayer = 1;
let pathPercent = [];

/* PATH (board.jpg’in GERÇEK px ölçüsüne göre) */
const path = [
  { x: 304, y: 460 },
  { x: 577, y: 354 },
  { x: 795, y: 305 },
  { x: 1016, y: 301 },
  { x: 1224, y: 294 },
  { x: 1468, y: 294 },
  { x: 1700, y: 297 },
  { x: 1913, y: 328 },
  { x: 2155, y: 422 },
  { x: 2209, y: 676 },
  { x: 2248, y: 832 },
  { x: 2204, y: 1041 },
  { x: 1989, y: 1193 },
  { x: 1788, y: 1288 },
  { x: 1590, y: 1301 },
  { x: 1386, y: 1305 },
  { x: 1130, y: 1326 },
  { x: 839, y: 1301 },
  { x: 652, y: 1293 },
  { x: 485, y: 1128 },
  { x: 441, y: 941 },
  { x: 434, y: 747 },
  { x: 579, y: 587 },
  { x: 821, y: 538 },
  { x: 1071, y: 556 },
  { x: 1320, y: 559 },
  { x: 1523, y: 567 },
  { x: 1762, y: 548 },
  { x: 1906, y: 665 },
  { x: 1942, y: 858 },
  { x: 1892, y: 1037 },
  { x: 1697, y: 1079 },
  { x: 1458, y: 1087 },
  { x: 1214, y: 1074 },
  { x: 972, y: 1059 },
  { x: 772, y: 1025 },
  { x: 737, y: 863 },
  { x: 951, y: 767 },
  { x: 1128, y: 767 },
  { x: 1343, y: 778 },
  { x: 1668, y: 817 }
];

/* GÖRÜNTÜLEME HESAPLAMALARI */
function getBoardMetrics() {
  const containerRect = board.getBoundingClientRect();
  const naturalWidth = boardImg.naturalWidth;
  const naturalHeight = boardImg.naturalHeight;

  // 'object-fit: contain' simülasyonu
  const scale = Math.min(
    containerRect.width / naturalWidth,
    containerRect.height / naturalHeight
  );

  const displayedWidth = naturalWidth * scale;
  const displayedHeight = naturalHeight * scale;

  // Ortalamadan kaynaklı boşluklar (offset)
  const offsetLeft = (containerRect.width - displayedWidth) / 2;
  const offsetTop = (containerRect.height - displayedHeight) / 2;

  return { scale, offsetLeft, offsetTop, containerRect };
}

/* KONUMLANDIRMA */
function updatePawnPositions() {
  const metrics = getBoardMetrics();

  // Eğer resim yüklenmediyse (naturalWidth=0) bekle
  if (metrics.scale === 0 || !metrics.scale) return;

  const p1 = path[step1];
  const p2 = path[step2];

  if (!p1 || !p2) return;

  // P1 Pozisyonu
  const p1X = metrics.offsetLeft + (p1.x * metrics.scale);
  const p1Y = metrics.offsetTop + (p1.y * metrics.scale);
  pawn1.style.left = p1X + "px";
  pawn1.style.top = p1Y + "px";

  // P2 Pozisyonu
  const p2X = metrics.offsetLeft + (p2.x * metrics.scale);
  const p2Y = metrics.offsetTop + (p2.y * metrics.scale);
  pawn2.style.left = p2X + "px";
  pawn2.style.top = p2Y + "px";

  // Çakışma Kontrolü (Collision Avoidance)
  if (step1 === step2) {
    pawn1.style.transform = "translate(-8px, -5px)";
    pawn2.style.transform = "translate(8px, 5px)";
  } else {
    pawn1.style.transform = "none";
    pawn2.style.transform = "none";
  }
}





/* OYUN KONTROLÜ */
const turnIndicatorName = document.getElementById("currentTurnName");
const turnIndicator = document.getElementById("turnIndicator");
const questionModal = document.getElementById("questionModal");
const qDifficulty = document.getElementById("qDifficulty");
const qText = document.getElementById("qText");
const qOptions = document.getElementById("qOptions");
const qResult = document.getElementById("qResult");

let isQuestionActive = false; // Zar atılmasını engellemek için

/* SAYFA YÜKLENDİĞİNDE */
window.onload = () => {
  step1 = 0;
  step2 = 0;
  currentPlayer = 1;
  updateTurnIndicator();

  // Resim yüklendiğinden emin olalım, bazen onload daha erken tetiklenebilir
  if (boardImg.complete) {
    updatePawnPositions();
  } else {
    boardImg.onload = updatePawnPositions;
  }

  redStepText.innerText = 0;
  blueStepText.innerText = 0;
};

/* PENCERE BOYUTU DEĞİŞİNCE */
window.addEventListener("resize", updatePawnPositions);

function updateTurnIndicator() {
  if (currentPlayer === 1) {
    turnIndicatorName.innerText = "Kırmızı";
    turnIndicatorName.style.color = "red";
  } else {
    turnIndicatorName.innerText = "Mavi";
    turnIndicatorName.style.color = "blue";
  }
}

/* ZAR */
diceBtn.onclick = () => {
  if (isQuestionActive) return; // Soru cevaplanmadan zar atılamaz
  isQuestionActive = true; // 👈 ZARI ANINDA KİLİTLE
  
  const dice = Math.floor(Math.random() * 6) + 1;
  let didMove = false;

  if (currentPlayer === 1) {
    diceResult.innerText = "Kırmızı Zar: " + dice;
    step1 += dice;
    if (step1 >= path.length) step1 = path.length - 1;
    didMove = true;
  } else {
    diceResult.innerText = "Mavi Zar: " + dice;
    step2 += dice;
    if (step2 >= path.length) step2 = path.length - 1;
    didMove = true;
  }

  updatePawnPositions();
  redStepText.innerText = step1;
  blueStepText.innerText = step2;

  // Hareket bitti, şimdi soru sor
  if (didMove) {
    setTimeout(() => {
      askQuestion();
    }, 500); // 0.5sn bekle, piyon yerine otursun
  }
};

/* SORU SİSTEMİ */
// NOTE: 'questions' array is assumed to be defined elsewhere in the document.
function askQuestion() {
  //isQuestionActive = true;
  questionModal.classList.remove("hidden");
  qResult.innerText = "";
  qOptions.innerHTML = "";

  // Rastgele soru seç
  // Assuming 'questions' array is available globally or defined earlier.
  // Example structure: [{ q: "Question text", a: "Correct Answer", diff: "Kolay" }]
  const qIndex = Math.floor(Math.random() * questions.length);
  const currentQ = questions[qIndex];

  qDifficulty.innerText = `${currentQ.diff} SORU (${currentPlayer === 1 ? 'Kırmızı' : 'Mavi'})`;
  qText.innerText = currentQ.q;

  // Şıklar (1 doğru, 3 hazırlanmış yanlış cevap)
  // 'wrong' dizisi questions.js içinde tanımlı
  const options = [currentQ.a, ...currentQ.wrong];

  // Karıştır
  options.sort(() => Math.random() - 0.5);

  // Butonları oluştur
  options.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.innerText = opt;
    btn.onclick = () => checkAnswer(opt, currentQ.a, btn);
    qOptions.appendChild(btn);
  });

  // DEBUG OPTION
  /*const debugToggle = document.getElementById("debugToggle");
  if (debugToggle && debugToggle.checked) {
    const debugBtn = document.createElement("button");
    debugBtn.className = "option-btn";
    debugBtn.style.border = "2px dashed yellow";
    debugBtn.style.color = "yellow";
    debugBtn.innerText = "DEBUG: DOĞRU CEVAP";
    debugBtn.onclick = () => checkAnswer(currentQ.a, currentQ.a, debugBtn);
    qOptions.appendChild(debugBtn);
  }*/
}

function checkAnswer(selected, correct, btnElement) {
  // Tüm butonları devre dışı bırak
  const buttons = qOptions.querySelectorAll("button");
  buttons.forEach(b => b.disabled = true);

  if (selected === correct) {
    // DOĞRU
    btnElement.classList.add("correct-ans");
    qResult.innerText = "Doğru! ";
    qResult.style.color = "#28a745";

    // KAZANMA KONTROLÜ
    const isAtFinish = (currentPlayer === 1 && step1 === path.length - 1) ||
      (currentPlayer === 2 && step2 === path.length - 1);

    if (isAtFinish) {
      qResult.innerText += " OYUNU KAZANDIN!";
      setTimeout(() => {
        showWinner();
      }, 1500);
    } else {
      qResult.innerText += "Sıra diğer oyuncuda.";
      setTimeout(() => {
        closeModalAndSwitchTurn();
      }, 1500);
    }

  } else {
    // YANLIŞ
    btnElement.classList.add("wrong-ans");

    // Doğruyu göster
    buttons.forEach(b => {
      if (b.innerText === correct) b.classList.add("correct-ans");
    });

    qResult.innerText = "Yanlış! 2 kare geri gidiyorsun.";
    qResult.style.color = "#dc3545";

    // CEZA: 2 kare geri
    setTimeout(() => {
      applyPenalty();
      closeModalAndSwitchTurn();
    }, 2000);
  }
}

function showWinner() {
  questionModal.classList.add("hidden"); // Soru modalını kapat
  const winnerModal = document.getElementById("winnerModal");
  const winnerName = document.getElementById("winnerName");

  winnerModal.classList.remove("hidden");

  if (currentPlayer === 1) {
    winnerName.innerText = "KAZANAN: KIRMIZI";
    winnerName.style.color = "red";
  } else {
    winnerName.innerText = "KAZANAN: MAVİ";
    winnerName.style.color = "blue";
  }
}

document.getElementById("mainMenuBtn").onclick = () => {
  window.location.href = "index.html";
};

function applyPenalty() {
  if (currentPlayer === 1) {
    step1 -= 2;
    if (step1 < 0) step1 = 0;
  } else {
    step2 -= 2;
    if (step2 < 0) step2 = 0;
  }
  updatePawnPositions();
  redStepText.innerText = step1;
  blueStepText.innerText = step2;
}

function closeModalAndSwitchTurn() {
  questionModal.classList.add("hidden");
  isQuestionActive = false;

  // Sıra değiştir
  currentPlayer = currentPlayer === 1 ? 2 : 1;
  updateTurnIndicator();
}



/*
function makeDraggable(el) {
  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;

  el.addEventListener("mousedown", (e) => {
    isDragging = true;
    offsetX = e.clientX - el.offsetLeft;
    offsetY = e.clientY - el.offsetTop;
    el.style.position = "absolute";
    el.classList.add("debug-move");
  });

  document.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    el.style.left = e.clientX - offsetX + "px";
    el.style.top = e.clientY - offsetY + "px";
  });

  document.addEventListener("mouseup", () => {
    isDragging = false;
  });
}


makeDraggable(document.querySelector(".pawn1"));
makeDraggable(document.querySelector(".pawn2"));

*/



