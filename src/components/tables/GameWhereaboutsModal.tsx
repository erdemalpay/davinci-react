import { Dialog } from "@headlessui/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { IoClose } from "react-icons/io5";
import { useLocationContext } from "../../context/Location.context";
import { useGetGames, useGetGameWhereabouts } from "../../utils/api/game";
import { useGetUsersMinimal } from "../../utils/api/user";
import CommonSelectInput from "../common/SelectInput";

type Props = {
  isOpen: boolean;
  close: () => void;
};

// "Oyun nerede?": pick a game, see the cafe's copies, the tables playing
// them right now and how many are free.
export function GameWhereaboutsModal({ isOpen, close }: Props) {
  const { t } = useTranslation();
  const { selectedLocationId } = useLocationContext();
  const games = useGetGames();
  const users = useGetUsersMinimal();
  const [gameId, setGameId] = useState<number>();
  const whereabouts = useGetGameWhereabouts(gameId, selectedLocationId);

  const options = useMemo(
    () =>
      (games ?? [])
        .filter(
          (game) =>
            !game.expansion &&
            (game.locations ?? []).includes(selectedLocationId)
        )
        .map((game) => ({ value: String(game._id), label: game.name }))
        .sort((a, b) => a.label.localeCompare(b.label, "tr")),
    [games, selectedLocationId]
  );
  const userName = (id?: string) =>
    users?.find((user) => user._id === id)?.name ?? id ?? "";

  const handleClose = () => {
    setGameId(undefined);
    close();
  };

  return (
    <Dialog open={isOpen} onClose={handleClose} className="relative z-[99999]">
      <div className="fixed inset-0 bg-gray-900/50" aria-hidden="true" />
      <div className="fixed inset-0 flex items-start sm:items-center justify-center p-3">
        <Dialog.Panel className="w-full max-w-md max-h-[90%] overflow-y-auto rounded-xl bg-white shadow-lg">
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <Dialog.Title className="text-lg font-semibold">
              {t("Where is the game?")}
            </Dialog.Title>
            <button
              onClick={handleClose}
              className="p-1 text-gray-500 hover:text-gray-800"
              aria-label={t("Close")}
            >
              <IoClose className="text-2xl" />
            </button>
          </div>
          <div className="p-4 flex flex-col gap-4 text-base">
            <CommonSelectInput
              options={options}
              value={
                options.find((option) => option.value === String(gameId)) ??
                null
              }
              onChange={(option) =>
                setGameId(option ? Number(option.value) : undefined)
              }
              placeholder={t("Select a game")}
            />
            {gameId && whereabouts && whereabouts.game._id === gameId && (
              <>
                <div className="flex items-center gap-3">
                  {whereabouts.game.thumbnail && (
                    <img
                      src={whereabouts.game.thumbnail}
                      alt=""
                      className="w-14 h-14 object-contain rounded"
                    />
                  )}
                  <span className="font-semibold">{whereabouts.game.name}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <Stat label={t("Copies")} value={whereabouts.copies} />
                  <Stat
                    label={t("On tables")}
                    value={whereabouts.playing.length}
                    className="bg-blue-50 text-blue-800"
                  />
                  <Stat
                    label={t("Free copies")}
                    value={whereabouts.free}
                    className={
                      whereabouts.free > 0
                        ? "bg-green-50 text-green-800"
                        : "bg-red-50 text-red-800"
                    }
                  />
                </div>
                {whereabouts.boxesByLocation.length > 1 && (
                  <p className="text-sm text-gray-600">
                    {whereabouts.boxesByLocation
                      .map((box) => `${box.name}: ${box.count}`)
                      .join(" · ")}
                  </p>
                )}
                {!whereabouts.fromInventory && (
                  <p className="text-xs text-gray-500">
                    {t(
                      "Not in the inventory yet, counted as one copy in the library."
                    )}
                  </p>
                )}
                {whereabouts.playing.length > 0 ? (
                  <ul className="flex flex-col divide-y rounded-lg border">
                    {whereabouts.playing.map((play, index) => (
                      <li
                        key={index}
                        className="flex items-center justify-between px-3 py-2"
                      >
                        <span className="font-semibold">
                          {t("Table")}{" "}
                          {play.activityTableName
                            ? `${play.activityTableName} (${play.tableName})`
                            : play.tableName}
                        </span>
                        <span className="text-sm text-gray-600">
                          {play.startHour.slice(0, 5)}
                          {play.mentor && play.mentor !== "dv"
                            ? ` · ${userName(play.mentor)}`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-600">
                    {t("No table is playing it right now.")}
                  </p>
                )}
              </>
            )}
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}

function Stat({
  label,
  value,
  className = "bg-gray-50 text-gray-800",
}: {
  label: string;
  value: number;
  className?: string;
}) {
  return (
    <div className={`rounded-lg py-2 ${className}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs">{label}</div>
    </div>
  );
}
