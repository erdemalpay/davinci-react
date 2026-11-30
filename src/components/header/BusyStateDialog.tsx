import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BreakTypeEnum } from "../../types";

type Props = {
  onSelect: (type: BreakTypeEnum, note?: string) => void;
  onCancel: () => void;
  // Baristas can also be cleaning the bar.
  isBarista?: boolean;
  // Game masters can also become the middleman, unless someone else is.
  middleman?: { onSelect: () => void; takenBy?: string };
  // The middleman can end the role; any other state keeps it for them
  // while someone stands in.
  endMiddleman?: { onSelect: () => void };
  // A game master can take the upstairs duty over from whoever has it.
  upstairsDuty?: { onSelect: () => void; heldBy: string };
};

// What the options say when choosing ("I'm going on a break", ...).
const options: { type: BreakTypeEnum; label: string }[] = [
  { type: BreakTypeEnum.BREAK, label: "Break" },
  { type: BreakTypeEnum.RECOMMENDING_GAME, label: "I'm recommending a game" },
  { type: BreakTypeEnum.PREPARING_ORDER, label: "I'm preparing an order" },
  { type: BreakTypeEnum.TAKING_PAYMENT, label: "I'm taking a payment" },
  { type: BreakTypeEnum.WAREHOUSE, label: "I'm at the warehouse" },
];

const baristaOptions: typeof options = [
  { type: BreakTypeEnum.BAR_CLEANING, label: "I'm cleaning the bar" },
];

// Picks the busy state (a break is one of them); "Other" needs a note.
export function BusyStateDialog({
  onSelect,
  onCancel,
  isBarista = false,
  middleman,
  endMiddleman,
  upstairsDuty,
}: Props) {
  const { t } = useTranslation();
  const [isOther, setIsOther] = useState(false);
  const [note, setNote] = useState("");
  // A double tap fires twice before the dialog closes; only the first counts.
  const picked = useRef(false);
  const select = (type: BreakTypeEnum, pickedNote?: string) => {
    if (picked.current) return;
    picked.current = true;
    onSelect(type, pickedNote);
  };

  const buttonClass =
    "w-full rounded-lg px-4 py-3 text-left font-medium transition-colors";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Why are you busy?")}
        className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="mb-4 text-lg font-semibold text-gray-800">
          {t("Why are you busy?")}
        </h3>
        {endMiddleman && (
          <p className="-mt-2 mb-4 text-sm text-gray-500">
            {t("You stay the middleman; someone stands in until you're back.")}
          </p>
        )}

        {!isOther ? (
          <div className="flex flex-col gap-2">
            {[...options, ...(isBarista ? baristaOptions : [])].map(
              ({ type, label }) => (
                <button
                  key={type}
                  onClick={() => select(type)}
                  className={`${buttonClass} bg-gray-100 text-gray-800 hover:bg-gray-200`}
                >
                  {t(label)}
                </button>
              )
            )}
            {middleman && (
              <button
                disabled={!!middleman.takenBy}
                onClick={middleman.onSelect}
                className={`${buttonClass} bg-teal-50 text-teal-800 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {t("I'm the middleman")}
                {middleman.takenBy && (
                  <span className="block text-xs font-normal text-gray-500">
                    {middleman.takenBy} {t("is the middleman")}
                  </span>
                )}
              </button>
            )}
            {endMiddleman && (
              <button
                onClick={endMiddleman.onSelect}
                className={`${buttonClass} bg-red-50 text-red-700 hover:bg-red-100`}
              >
                {t("End Middleman")}
              </button>
            )}
            {upstairsDuty && (
              <button
                onClick={upstairsDuty.onSelect}
                className={`${buttonClass} bg-indigo-50 text-indigo-800 hover:bg-indigo-100`}
              >
                {t("I'll take upstairs duty")}
                <span className="block text-xs font-normal text-gray-500">
                  {upstairsDuty.heldBy} {t("is on upstairs duty")}
                </span>
              </button>
            )}
            <button
              onClick={() => setIsOther(true)}
              className={`${buttonClass} bg-gray-100 text-gray-800 hover:bg-gray-200`}
            >
              {t("Other")}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <textarea
              autoFocus
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder={t("Write a short explanation")}
              aria-label={t("Explanation")}
              className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-blue-500 focus:outline-none"
            />
            <button
              disabled={!note.trim()}
              onClick={() => select(BreakTypeEnum.OTHER, note.trim())}
              className={`${buttonClass} bg-red-600 text-center text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {t("Mark me busy")}
            </button>
          </div>
        )}

        <button
          onClick={onCancel}
          className="mt-3 w-full rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
        >
          {t("Cancel")}
        </button>
      </div>
    </div>
  );
}
