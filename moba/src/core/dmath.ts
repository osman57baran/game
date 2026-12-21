/**
 * Deterministik matematik: yalnızca + − × ÷ ve √ kullanır (IEEE-754'te her motorda aynı sonuç).
 * Math.sin/cos/atan2/hypot tarayıcıdan tarayıcıya son bitte farklılaşabilir; çevrimiçi
 * maçlarda tüm cihazların aynı simülasyonu üretmesi için simülasyon bunları kullanır.
 */
const PI = 3.141592653589793;
const TWO_PI = 6.283185307179586;
const HALF_PI = 1.5707963267948966;

function sinCore(x: number): number {
  // |x| ≤ π/2 için Taylor serisi (x^17'ye kadar; hata < 1e-15)
  const x2 = x * x;
  let term = x;
  let sum = x;
  for (let n = 1; n <= 8; n++) {
    term *= -x2 / ((2 * n) * (2 * n + 1));
    sum += term;
  }
  return sum;
}

export function dsin(x: number): number {
  if (!isFinite(x)) return NaN;
  let r = x - TWO_PI * Math.round(x / TWO_PI); // [-π, π]
  if (r > HALF_PI) r = PI - r;
  else if (r < -HALF_PI) r = -PI - r;
  return sinCore(r);
}

export function dcos(x: number): number {
  return dsin(x + HALF_PI);
}

function atanCore(t: number): number {
  // Yarım açı indirgemesi: atan(t) = 2·atan(t / (1 + √(1+t²)))
  let k = 1;
  for (let i = 0; i < 3; i++) {
    t = t / (1 + Math.sqrt(1 + t * t));
    k *= 2;
  }
  const t2 = t * t;
  let term = t;
  let sum = t;
  for (let n = 1; n <= 10; n++) {
    term *= -t2;
    sum += term / (2 * n + 1);
  }
  return sum * k;
}

export function datan2(y: number, x: number): number {
  if (x === 0 && y === 0) return 0;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  let a = ay <= ax ? atanCore(ay / ax) : HALF_PI - atanCore(ax / ay);
  if (x < 0) a = PI - a;
  return y < 0 ? -a : a;
}

export function dhypot(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}
