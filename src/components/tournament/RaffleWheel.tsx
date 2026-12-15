import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaCrown, FaVolumeMute, FaVolumeUp } from "react-icons/fa";
import { TournamentParticipant } from "../../types/tournament";
import { GenericButton } from "../common/GenericButton";
import { useFullscreenExit } from "./TvScreen";

interface Props {
  participants: TournamentParticipant[];
  // Daha önce kaydedilmiş kazananlar; çark yeniden açılınca listede kalır
  winnerIds: number[];
  // Her kazanandan sonra güncel listeyi kaydetmek için
  onWinnersChange: (winnerIds: number[]) => void;
  close: () => void;
}

const SPIN_MS = 7000;
const MIN_SPINS = 6;
const MAX_NAME_LENGTH = 14;
const BULB_COUNT = 28;
const COLORS = [
  "#4f46e5",
  "#e11d48",
  "#0d9488",
  "#d97706",
  "#7c3aed",
  "#0284c7",
  "#be185d",
  "#059669",
];

// Dilimin yayı: tepeden saat yönünde derece → çemberde nokta
const pointAt = (degrees: number, radius: number) => {
  const radians = (degrees * Math.PI) / 180;
  return [radius * Math.sin(radians), -radius * Math.cos(radians)];
};

const slicePath = (from: number, to: number, radius = 96) => {
  const [x0, y0] = pointAt(from, radius);
  const [x1, y1] = pointAt(to, radius);
  return `M0 0 L${x0} ${y0} A${radius} ${radius} 0 ${
    to - from > 180 ? 1 : 0
  } 1 ${x1} ${y1} Z`;
};

// Komşu dilimler (ve son ile ilk) aynı renk olmasın
const colorOf = (index: number, count: number) => {
  const color = COLORS[index % COLORS.length];
  return index === count - 1 && index > 0 && color === COLORS[0]
    ? COLORS[1]
    : color;
};

const randomIndex = (count: number) =>
  crypto.getRandomValues(new Uint32Array(1))[0] % count;

// Yavaşlayarak durur: ilk anlarda hızlı, sonunda süzülür
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

// Dilim sınırı iğnenin altından her geçtiğinde kısa bir "tık"
const playTick = (audio: AudioContext) => {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = 900;
  gain.gain.setValueAtTime(0.08, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.05);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.05);
};

// Çekilişe sadece aktif katılımcılar girer. Kazananlar turnuvaya kaydedilir; hediye
// turnuva sonunda verilse de kimin kazandığı görünür.
const RaffleWheel = ({
  participants,
  winnerIds,
  onWinnersChange,
  close,
}: Props) => {
  const { t } = useTranslation();
  const [winners, setWinners] = useState<TournamentParticipant[]>(() =>
    winnerIds.flatMap((id) => participants.filter((p) => p._id === id))
  );
  const [removeWinner, setRemoveWinner] = useState(true);
  const [isSoundOn, setIsSoundOn] = useState(true);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winnerIndex, setWinnerIndex] = useState<number>();
  // Çarktan çıkarılan kazananlar bir sonraki çevirmede çıkar; yoksa iğne durduğu isimden kayardı
  const [removedIds, setRemovedIds] = useState<number[]>(winnerIds);
  const wheelRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<AudioContext>();
  const angleRef = useRef(0);
  const frameRef = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const exit = useFullscreenExit(close);

  const eligible = (excluded: number[]) =>
    participants.filter((p) => p.isActive && !excluded.includes(p._id));
  const pool = eligible(removedIds);
  const remaining = eligible(removeWinner ? winners.map((w) => w._id) : []);
  const slice = 360 / Math.max(pool.length, 1);
  const lastWinner = winners[winners.length - 1];

  const setAngle = (angle: number) => {
    angleRef.current = angle;
    if (wheelRef.current)
      wheelRef.current.style.transform = `rotate(${angle}deg)`;
  };

  // İğne her dilim geçişinde geriye sekip yerine döner
  const flickPointer = () => {
    const pointer = pointerRef.current;
    if (!pointer) return;
    pointer.style.transition = "none";
    pointer.style.transform = "translateX(-50%) rotate(-24deg)";
    requestAnimationFrame(() => {
      pointer.style.transition = "transform 140ms ease-out";
      pointer.style.transform = "translateX(-50%) rotate(0deg)";
    });
    if (isSoundOn && audioRef.current) playTick(audioRef.current);
  };

  const spin = () => {
    if (isSoundOn && typeof AudioContext !== "undefined") {
      audioRef.current = audioRef.current ?? new AudioContext();
      audioRef.current.resume();
    }
    setRemovedIds(removeWinner ? winners.map((w) => w._id) : []);
    setWinnerIndex(undefined);
    const index = randomIndex(remaining.length);
    const sliceAngle = 360 / remaining.length;
    // İğne tepede: seçilen dilimin ortası (biraz sapmayla) tepeye gelecek kadar döner
    const center = index * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * sliceAngle * 0.7;
    const target = (360 - center - jitter + 720) % 360;
    const from = angleRef.current;
    const forward = (target - (from % 360) + 360) % 360;
    const distance = 360 * MIN_SPINS + forward;
    const winner = remaining[index];

    setIsSpinning(true);
    let start: number | undefined;
    let lastSlice = -1;
    const frame = (now: number) => {
      start = start ?? now;
      const progress = Math.min((now - start) / SPIN_MS, 1);
      const angle = from + distance * easeOut(progress);
      setAngle(angle);
      const atPointer = Math.floor(((360 - (angle % 360)) % 360) / sliceAngle);
      if (lastSlice !== -1 && atPointer !== lastSlice) flickPointer();
      lastSlice = atPointer;
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(frame);
        return;
      }
      setIsSpinning(false);
      const nextWinners = [...winners, winner];
      setWinners(nextWinners);
      onWinnersChange(nextWinners.map((w) => w._id));
      setWinnerIndex(index);
    };
    frameRef.current = requestAnimationFrame(frame);
  };

  const fontSize = Math.min(9.5, ((2 * Math.PI * 62) / pool.length) * 0.5);
  const hasWinner = Boolean(lastWinner) && !isSpinning;

  return (
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-[linear-gradient(135deg,#0f172a,#1e1b4b_50%,#0f172a)] text-white">
      <style>{`
          @keyframes raffle-pop {
            0% { transform: scale(0.6); opacity: 0; }
            60% { transform: scale(1.08); opacity: 1; }
            100% { transform: scale(1); }
          }
          @keyframes raffle-glow {
            0%, 100% { box-shadow: 0 0 20px 2px rgba(251,191,36,0.35); }
            50% { box-shadow: 0 0 40px 8px rgba(251,191,36,0.6); }
          }
        `}</style>
      <div className="mx-auto flex min-h-full max-w-[1800px] flex-col">
        <div className="flex items-center justify-between px-8 pt-6">
          <p className="flex items-center gap-3 text-2xl font-bold tracking-wide">
            <FaCrown className="text-amber-400" />
            {t("Raffle")}
          </p>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-white/10 px-4 py-1.5 text-sm text-white/70">
              {t("RaffleCandidateCount", { count: remaining.length })}
            </span>
            <button
              type="button"
              title={t("Sound")}
              onClick={() => setIsSoundOn((on) => !on)}
              className="rounded-full bg-white/10 p-2.5 text-white/70 hover:bg-white/20"
            >
              {isSoundOn ? <FaVolumeUp /> : <FaVolumeMute />}
            </button>
            <GenericButton variant="secondary" onClick={exit}>
              {t("Exit Full Screen")}
            </GenericButton>
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-10 p-8 lg:flex-row">
          {/* Çark ekrana sığacak büyüklükte: hem genişliğe hem yüksekliğe göre */}
          <div
            className="relative shrink-0 drop-shadow-[0_20px_30px_rgba(0,0,0,0.55)]"
            style={{ width: "min(88vw, 74vh)" }}
          >
            {/* İğne: dilim geçişlerinde sekmek için kendi ekseninde döner */}
            <div
              ref={pointerRef}
              className="pointer-events-none absolute left-1/2 -top-3 z-10 w-9"
              style={{
                transform: "translateX(-50%)",
                transformOrigin: "50% 22%",
              }}
            >
              <svg viewBox="0 0 40 56" className="drop-shadow-lg">
                <defs>
                  <linearGradient id="pin" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fde68a" />
                    <stop offset="1" stopColor="#d97706" />
                  </linearGradient>
                </defs>
                <path
                  d="M20 54 L5 16 A16 16 0 1 1 35 16 Z"
                  fill="url(#pin)"
                  stroke="#92400e"
                  strokeWidth="1.5"
                />
                <circle cx="20" cy="14" r="5" fill="#fff7ed" stroke="#92400e" />
              </svg>
            </div>
            {/* Dönen karenin köşeleri taşıp kaydırma çubuğunu oynatmasın diye kırpılır */}
            <div className="overflow-hidden">
              <div ref={wheelRef} className="pointer-events-none">
                <svg viewBox="-112 -112 224 224" className="w-full">
                  <defs>
                    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#fde68a" />
                      <stop offset="0.5" stopColor="#d97706" />
                      <stop offset="1" stopColor="#fbbf24" />
                    </linearGradient>
                    <radialGradient
                      id="shade"
                      cx="0"
                      cy="0"
                      r="96"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0.45" stopColor="#000" stopOpacity="0" />
                      <stop offset="1" stopColor="#000" stopOpacity="0.35" />
                    </radialGradient>
                    <radialGradient id="hub" cx="0.35" cy="0.3" r="0.8">
                      <stop offset="0" stopColor="#fff7d6" />
                      <stop offset="0.6" stopColor="#f59e0b" />
                      <stop offset="1" stopColor="#92400e" />
                    </radialGradient>
                    <filter
                      id="glow"
                      x="-100%"
                      y="-100%"
                      width="300%"
                      height="300%"
                    >
                      <feGaussianBlur stdDeviation="1.6" />
                    </filter>
                  </defs>
                  <circle r="110" fill="url(#rim)" />
                  <circle r="101" fill="#1e1b4b" />
                  {pool.length === 1 ? (
                    <circle r="96" fill={COLORS[0]} />
                  ) : (
                    pool.map((p, i) => (
                      <path
                        key={p._id}
                        d={slicePath(i * slice, (i + 1) * slice)}
                        fill={colorOf(i, pool.length)}
                        stroke="#ffffff55"
                        strokeWidth="0.6"
                      />
                    ))
                  )}
                  <circle r="96" fill="url(#shade)" />
                  {winnerIndex !== undefined && pool.length > 1 && (
                    <path
                      d={slicePath(
                        winnerIndex * slice,
                        (winnerIndex + 1) * slice
                      )}
                      fill="#fff"
                    >
                      <animate
                        attributeName="fill-opacity"
                        values="0.15;0.55;0.15"
                        dur="1s"
                        repeatCount="indefinite"
                      />
                    </path>
                  )}
                  {pool.map((p, i) => (
                    <text
                      key={p._id}
                      transform={`rotate(${
                        i * slice + slice / 2 - 90
                      }) translate(89 0)`}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fontSize={fontSize}
                      fontWeight="700"
                      fill="#fff"
                      stroke="#00000066"
                      strokeWidth="0.5"
                      paintOrder="stroke"
                    >
                      {p.name.length > MAX_NAME_LENGTH
                        ? `${p.name.slice(0, MAX_NAME_LENGTH - 1)}…`
                        : p.name}
                    </text>
                  ))}
                  {/* Çerçevedeki ışıklar: dönerken hızlanarak yanıp söner */}
                  {Array.from({ length: BULB_COUNT }, (_, i) => {
                    const [x, y] = pointAt((i * 360) / BULB_COUNT, 105.5);
                    return (
                      <g key={i}>
                        <circle
                          cx={x}
                          cy={y}
                          r="3.4"
                          fill="#fde047"
                          filter="url(#glow)"
                        >
                          <animate
                            attributeName="opacity"
                            values="1;0.15;1"
                            dur={isSpinning ? "0.35s" : "1.2s"}
                            begin={`${(i % 2) * 0.6}s`}
                            repeatCount="indefinite"
                          />
                        </circle>
                        <circle cx={x} cy={y} r="1.9" fill="#fffbeb" />
                      </g>
                    );
                  })}
                  <circle
                    r="12"
                    fill="url(#hub)"
                    stroke="#78350f"
                    strokeWidth="1"
                  />
                  <circle r="4" fill="#fff7ed" />
                </svg>
              </div>
            </div>
          </div>
          <div className="flex w-full min-w-0 max-w-xl flex-1 flex-col gap-5">
            <div
              key={`${winners.length}-${isSpinning}`}
              className={`flex min-h-[140px] flex-col items-center justify-center rounded-2xl border px-4 py-4 text-center ${
                hasWinner
                  ? "border-amber-300/60 bg-gradient-to-b from-amber-400/25 to-amber-600/10"
                  : "border-white/10 bg-white/5"
              }`}
              style={
                hasWinner
                  ? {
                      animation:
                        "raffle-pop 600ms ease-out, raffle-glow 2s ease-in-out infinite",
                    }
                  : undefined
              }
            >
              {hasWinner ? (
                <>
                  <FaCrown className="mb-1 text-2xl text-amber-300" />
                  <span className="text-xs uppercase tracking-widest text-amber-200">
                    {t("Winner")}
                  </span>
                  <span className="break-words text-4xl font-extrabold xl:text-5xl">
                    {lastWinner.name}
                  </span>
                </>
              ) : (
                <span className="animate-pulse text-sm text-white/60">
                  {isSpinning ? t("Spinning...") : t("Press spin to draw")}
                </span>
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-white/80">
              <input
                type="checkbox"
                checked={removeWinner}
                disabled={isSpinning}
                onChange={(e) => setRemoveWinner(e.target.checked)}
              />
              {t("Remove winner from the wheel")}
            </label>
            <button
              type="button"
              disabled={isSpinning || remaining.length === 0}
              onClick={spin}
              className="rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 px-6 py-4 text-xl font-extrabold uppercase tracking-widest text-amber-950 shadow-lg shadow-amber-900/40 transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("Spin")}
            </button>
            {!isSpinning && remaining.length === 0 && (
              <p className="text-center text-sm text-white/60">
                {t("No participants left to draw from")}
              </p>
            )}
            {winners.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-white/50">
                  {t("Winners")}
                </p>
                <ol className="max-h-48 list-decimal overflow-y-auto pl-5 text-base text-white/90">
                  {winners.map((w, i) => (
                    <li key={`${w._id}-${i}`}>{w.name}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RaffleWheel;
