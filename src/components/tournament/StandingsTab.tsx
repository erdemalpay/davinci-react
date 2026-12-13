import { useState } from "react";
import { useTranslation } from "react-i18next";
import { OptionType } from "../../types";
import {
  MatchStage,
  Tiebreaker,
  Tournament,
  TournamentFormat,
  TournamentMatch,
  TournamentParticipant,
  TournamentStanding,
} from "../../types/tournament";
import {
  useGetTournamentMatches,
  useGetTournamentParticipants,
  useGetTournamentStandings,
} from "../../utils/api/tournament";
import SelectInput from "../panelComponents/FormElements/SelectInput";
import GenericTable from "../panelComponents/Tables/GenericTable";
import { eliminationRoundCount } from "./EliminationBracket";
import { groupRounds } from "./MatchesBoard";
import { useEliminationRoundName } from "./useTournamentForm";

interface Props {
  tournament: Tournament;
}

interface StandingsTableProps {
  tournament: Tournament;
  standings: TournamentStanding[];
  matches: TournamentMatch[];
  participants: Pick<TournamentParticipant, "_id" | "isActive">[];
  // Seçilen puan turunun sonundaki tablo; boşsa güncel tablo
  afterRound?: number;
  setAfterRound: (round?: number) => void;
}

// Eleme oynandıysa sıra = turnuvanın genel sonucu (en ileri gidenler üstte);
// puan turları her tur için bir sütunda o turda alınan puanla gösterilir.
// Panel ve oyuncuların takip sayfası aynı tabloyu kullanır.
export const StandingsTable = ({
  tournament,
  standings,
  matches,
  participants,
  afterRound,
  setAfterRound,
}: StandingsTableProps) => {
  const { t } = useTranslation();
  const roundName = useEliminationRoundName();
  const eliminationRounds = eliminationRoundCount(
    tournament,
    matches,
    participants
  );
  const hasLeague = tournament.format !== TournamentFormat.ELIMINATION;
  // Ulaşılan aşama ancak eleme başlayınca bilgi taşır
  const hasElimination = standings.some((row) => row.elimination);
  const playedRounds = Math.max(
    0,
    ...standings.flatMap((row) => row.rounds?.map((r) => r.round) ?? [])
  );
  const byScore = tournament.tiebreaker === Tiebreaker.SCORE;
  const roundNumbers = Array.from({ length: playedRounds }, (_, i) => i + 1);
  // Skoru tamamlanmış puan turları; son puan turunun sonu da seçilebilir (eleme başlayınca
  // güncel tablo elemenin sonucunu gösterir, puan turlarının tablosu buradan izlenir)
  const finishedRounds = groupRounds(matches)
    .filter(
      (group) =>
        group.stage === MatchStage.LEAGUE &&
        group.matches.every((m) => m.isCompleted)
    )
    .map((group) => group.round);
  const roundOptions: OptionType[] = [
    { value: 0, label: t("Current") },
    ...finishedRounds.map((round) => ({
      value: round,
      label: t("End Of Round N", { round }),
    })),
  ];

  // Final ya da 3.'lük masası oynandıysa derece bellidir; değilse elendiği (ya da
  // oynamakta olduğu) tur yazılır. Elemeye kalamayanın yeri Sıra sütunundan belli.
  const result = (row: TournamentStanding) => {
    const { elimination } = row;
    if (!elimination) return <span className="text-gray-300">–</span>;
    const isPlaced =
      (elimination.isFinal || elimination.isThirdPlace) &&
      elimination.tableRank;
    if (isPlaced) return <span className="font-semibold">{row.rank}.</span>;
    // 3.'lük masası final turunda kurulur; skor girilene kadar "Final" yazmasın
    if (elimination.isThirdPlace) return t("Third Place Match");
    return roundName(elimination.round, eliminationRounds);
  };

  const roundCell = (row: TournamentStanding, round: number) => {
    const result = row.rounds?.find((r) => r.round === round);
    if (!result)
      return (
        <span className="text-gray-300" title={t("No scored match this round")}>
          –
        </span>
      );
    return (
      <span className="whitespace-nowrap">
        {result.isBye && (
          <span className="mr-1 text-[10px] rounded bg-gray-100 text-gray-600 px-1">
            {t("Bye")}
          </span>
        )}
        {byScore ? (
          // Oyun skoru turnuvasında turun skoru yazılır; kazanılan tur vurgulanır
          <span
            className={
              result.points > 0 ? "font-semibold text-green-600" : undefined
            }
          >
            {result.score ?? "–"}
          </span>
        ) : (
          <>
            <span className="font-medium">+{result.points}</span>
            <span className="block text-[11px] text-gray-400">
              {result.score}
            </span>
          </>
        )}
      </span>
    );
  };

  // % turlardaki masa paylarının toplamıdır (3 turda 100'ü aşabilir); toplamı oluşturan paylar altta
  const scoreShareCell = (row: TournamentStanding) => {
    const shares = row.rounds?.flatMap((r) => r.share ?? []) ?? [];
    return (
      <span className="whitespace-nowrap">
        <span>{row.scoreShare}</span>
        {shares.length > 1 && (
          <span className="block text-[11px] text-gray-400">
            {shares.join(" + ")}
          </span>
        )}
      </span>
    );
  };

  const columns = [
    { key: t("Rank"), isSortable: true },
    { key: t("Name"), isSortable: true },
    ...(hasLeague
      ? [
          ...roundNumbers.map((round) => ({
            key: t("Round Short N", { round }),
            isSortable: false,
          })),
          { key: byScore ? t("Wins") : t("Total"), isSortable: true },
          ...(byScore
            ? [
                { key: t("Score"), isSortable: true },
                { key: "%", isSortable: true },
              ]
            : [
                { key: t("Avg. Opponent Points"), isSortable: true },
                { key: t("Score"), isSortable: true },
              ]),
        ]
      : []),
    ...(hasElimination ? [{ key: t("Result"), isSortable: false }] : []),
  ];

  const rowKeys = [
    { key: "rank" },
    { key: "name" },
    ...(hasLeague
      ? [
          ...roundNumbers.map((round) => ({
            key: `round_${round}`,
            node: (row: TournamentStanding) => roundCell(row, round),
          })),
          {
            key: "points",
            node: (row: TournamentStanding) => (
              <span className="font-semibold">{row.points}</span>
            ),
          },
          ...(byScore
            ? [
                { key: "totalScore" },
                { key: "scoreShare", node: scoreShareCell },
              ]
            : [{ key: "avgOpponentPoints" }, { key: "totalScore" }]),
        ]
      : []),
    ...(hasElimination ? [{ key: "result", node: result }] : []),
  ];

  // Diğer tablolardaki gibi arama kutusunun yanında; mobilde filtre düğmesinin altında
  const filters = [
    {
      isUpperSide: true,
      isDisabled: finishedRounds.length === 0,
      node: (
        <div className="w-48">
          <SelectInput
            options={roundOptions}
            value={
              roundOptions.find(
                (option) => option.value === (afterRound ?? 0)
              ) ?? null
            }
            onChange={(selected) =>
              setAfterRound((selected as OptionType | null)?.value || undefined)
            }
            isSortDisabled
            isAutoFill={false}
            menuPortalTarget={document.body}
            menuZIndex={9999}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <GenericTable
        rowKeys={rowKeys}
        columns={columns}
        rows={standings}
        isActionsActive={false}
        title={t("Standings")}
        filters={filters}
      />
      {hasLeague && byScore && (
        <p className="mt-2 px-1 text-xs text-gray-500">{t("ScoreShareNote")}</p>
      )}
    </>
  );
};

const StandingsTab = ({ tournament }: Props) => {
  const [afterRound, setAfterRound] = useState<number>();
  const standings = useGetTournamentStandings(tournament._id, afterRound);
  const matches = useGetTournamentMatches(tournament._id);
  const participants = useGetTournamentParticipants(tournament._id);
  return (
    <div className="w-[95%] mx-auto my-4">
      <StandingsTable
        tournament={tournament}
        standings={standings}
        matches={matches}
        participants={participants}
        afterRound={afterRound}
        setAfterRound={setAfterRound}
      />
    </div>
  );
};

export default StandingsTab;
