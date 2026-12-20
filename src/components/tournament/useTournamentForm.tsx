import { useTranslation } from "react-i18next";
import { useDataContext } from "../../context/Data.context";
import {
  PairingMode,
  Tiebreaker,
  Tournament,
  TournamentFormat,
  TournamentStatus,
} from "../../types/tournament";
import { useGetStoreLocations } from "../../utils/api/location";
import { formatDateInTurkey } from "../../utils/format";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";

// Organizatöre sadece biçim + en fazla iki soru sorulur; puanlama ve masa ayarları
// masa büyüklüğünden türetilir (BGA gibi: bay geçen birincilik puanını alır).
// Oyun skoruyla eşitlik bozmada Catan resmi kuralı: puan = galibiyet (1-0-0-0), eşleşme
// rastgele (aynı rakipten kaçınarak), masadan sadece kazanan çıkar.
export const autoRules = (tableSize: number, tiebreaker?: unknown) => {
  const size = Math.max(2, Number(tableSize) || 2);
  const minTableSize = Math.max(2, size - 1);
  if (tiebreaker === Tiebreaker.SCORE)
    return {
      pairingMode: PairingMode.RANDOM,
      placementPoints: [1, ...new Array(size - 1).fill(0)],
      byePoints: 1,
      minTableSize,
      advancePerTable: 1,
    };
  const middle = Array.from({ length: size - 2 }, (_, i) => size - 2 - i);
  return {
    pairingMode: PairingMode.SWISS,
    placementPoints: [size, ...middle, 0],
    byePoints: size,
    minTableSize,
    advancePerTable: Math.ceil(size / 2),
  };
};

type FormValues = Record<string, unknown>;

// Eleme aşamasının masa büyüklüğü; ayrıca girilmediyse puan turlarındakiyle aynı
export const eliminationSize = (rules: {
  tableSize?: unknown;
  eliminationTableSize?: unknown;
}) => Number(rules.eliminationTableSize) || Number(rules.tableSize) || 0;

const hasRounds = (format: TournamentFormat) =>
  format !== TournamentFormat.ELIMINATION;

// Elemedeki masa büyüklüğü: doğrudan elemede puan turu olmadığı için masa başına oyuncu
const eliminationStageSize = (values: FormValues) =>
  values.format === TournamentFormat.ELIMINATION
    ? Number(values.tableSize) || 0
    : eliminationSize(values);

// 3.'lük maçı sadece 2 kişilik elemede anlamlı; büyük masalarda 3. zaten finalde belirlenir
const canHaveThirdPlace = (values: FormValues) =>
  values.format !== TournamentFormat.LEAGUE &&
  eliminationStageSize(values) === 2;

// Formda biçime göre ayrıca işlenen kural alanları
const RULE_KEYS = [
  "format",
  "tableSize",
  "eliminationTableSize",
  "pairingMode",
  "minTableSize",
  "leagueRounds",
  "placementPoints",
  "placementPointsBySize",
  "byePoints",
  "advanceCount",
  "advancePerTable",
  "thirdPlaceMatch",
  "tiebreaker",
  "scoreCap",
];
// Sadece puanı eşit olanların sırasını değiştirir; eleme kurulana kadar düzenlenebilir
const TIEBREAK_KEYS = ["tiebreaker", "scoreCap"];

// Turnuvanın durumuna göre backend'in değişmesine izin vermediği alanlar
export const lockedRuleKeys = (
  tournament?: Pick<Tournament, "status" | "hasElimination">
) => {
  if (!tournament || tournament.status === TournamentStatus.NOT_STARTED)
    return [];
  return tournament.status === TournamentStatus.FINISHED ||
    tournament.hasElimination
    ? RULE_KEYS
    : RULE_KEYS.filter((key) => !TIEBREAK_KEYS.includes(key));
};
const ADVANCED_KEYS = [
  "pairingMode",
  "minTableSize",
  "placementPoints",
  "byePoints",
];
const FORM_ONLY_KEYS = ["customizeRules"];
// Sunucunun yönettiği sayaçlar; form açılırken kopyalanan eski değer kayıtların üstüne yazılmasın
const SERVER_MANAGED_KEYS = [
  "registrationCount",
  "waitlistAnchor",
  "hasElimination",
];

export const DEFAULT_FORM_VALUES = {
  format: TournamentFormat.LEAGUE_THEN_ELIMINATION,
  tableSize: 4,
  leagueRounds: 3,
  advanceCount: 4,
  advancePerTable: 2,
  customizeRules: false,
  pairingMode: PairingMode.SWISS,
  tiebreaker: Tiebreaker.OPPONENTS,
};

const pointsText = (points?: number[]) => points?.join(",") ?? "";

const parsePoints = (text: unknown) =>
  String(text)
    .split(",")
    .map((p) => Number(p.trim()))
    .filter((p) => !Number.isNaN(p));

// Formdaki tam masa puanları; özelleştirilmediyse otomatik
const fullTablePoints = (values: FormValues) =>
  values.customizeRules && values.placementPoints
    ? parsePoints(values.placementPoints)
    : autoRules(Number(values.tableSize), values.tiebreaker).placementPoints;

// Eksik masa (ör. 4'lük turnuvada 3 kişi) varsayılanı: birincilik puanı aynı kalır,
// diğerleri sondan alınır (4,2,1,0 → 4,1,0) ki küçük masada oynamak avantaj olmasın
const smallTablePoints = (points: number[], size: number) => [
  points[0],
  ...points.slice(1).slice(-(size - 1)),
];

// Eksik masa puanları formda masa büyüklüğü başına ayrı alanda tutulur
const SIZE_POINTS_PREFIX = "placementPoints_";
const sizePointsKey = (size: number) => `${SIZE_POINTS_PREFIX}${size}`;

// Turdaki masalar en küçük masa ile tam masa arasında kurulur
const smallTableSizes = (tableSize: number, minTableSize: number) =>
  Array.from(
    { length: Math.max(0, tableSize - minTableSize) },
    (_, i) => tableSize - 1 - i
  );

export const toFormValues = (tournament: Tournament) => {
  const auto = autoRules(tournament.tableSize, tournament.tiebreaker);
  const isCustomized =
    tournament.pairingMode !== auto.pairingMode ||
    pointsText(tournament.placementPoints) !==
      pointsText(auto.placementPoints) ||
    (tournament.byePoints ?? auto.byePoints) !== auto.byePoints ||
    (tournament.minTableSize ?? auto.minTableSize) !== auto.minTableSize ||
    Object.entries(tournament.placementPointsBySize ?? {}).some(
      ([size, points]) =>
        pointsText(points) !==
        pointsText(smallTablePoints(tournament.placementPoints, Number(size)))
    ) ||
    (tournament.format === TournamentFormat.LEAGUE_THEN_ELIMINATION &&
      tournament.advancePerTable !==
        autoRules(eliminationSize(tournament), tournament.tiebreaker)
          .advancePerTable) ||
    (hasRounds(tournament.format) && Boolean(tournament.roundDuration));
  // Tarih alanı YYYY-MM-DD bekler, backend tam zaman damgası döner
  const toDateInput = (date?: string) =>
    date ? formatDateInTurkey(new Date(date)) : "";
  return {
    ...tournament,
    date: toDateInput(tournament.date),
    registrationDeadline: toDateInput(tournament.registrationDeadline),
    placementPoints: pointsText(tournament.placementPoints),
    ...Object.fromEntries(
      Object.entries(tournament.placementPointsBySize ?? {}).map(
        ([size, points]) => [sizePointsKey(Number(size)), pointsText(points)]
      )
    ),
    // Başlamış turnuvada puanlar sabit; eşitlik kuralı değişince form otomatik puanları değil
    // kayıtlı olanları göstersin
    customizeRules:
      isCustomized || tournament.status !== TournamentStatus.NOT_STARTED,
  };
};

const isEmpty = (value: unknown) =>
  value === "" || value === null || value === undefined;

// Puan turlu biçimlerde süre puanlama ayarlarının altında; ayarlar kapatılınca süre de kalkar
const effectiveRoundDuration = (values: FormValues) => {
  const format = values.format as TournamentFormat;
  if (hasRounds(format) && !values.customizeRules) return 0;
  return Number(values.roundDuration) || 0;
};

// Formu backend'e gidecek kurallara çevirir: seçilen biçimde kullanılmayan ayarlar
// gönderilmez, özelleştirilmeyen ya da boş bırakılan ayarlar otomatik değerini alır.
export const toPayload = (item: object, emptyValue?: null) => {
  const values = item as FormValues;
  const format = values.format as TournamentFormat;
  const auto = autoRules(Number(values.tableSize), values.tiebreaker);
  const payload: FormValues = {};
  Object.entries(values).forEach(([key, value]) => {
    if (
      FORM_ONLY_KEYS.includes(key) ||
      SERVER_MANAGED_KEYS.includes(key) ||
      RULE_KEYS.includes(key) ||
      key === "roundDuration" ||
      key.startsWith(SIZE_POINTS_PREFIX)
    )
      return;
    if (!isEmpty(value)) payload[key] = value;
    else if (emptyValue === null) payload[key] = null;
  });

  const pick = (
    key: string,
    fallback: unknown = auto[key as keyof typeof auto]
  ) =>
    values.customizeRules && !isEmpty(values[key]) ? values[key] : fallback;

  payload.format = format;
  payload.tableSize = Number(values.tableSize);
  const roundDuration = effectiveRoundDuration(values);
  if (roundDuration) payload.roundDuration = roundDuration;
  else if (emptyValue === null) payload.roundDuration = null;
  if (hasRounds(format)) {
    payload.leagueRounds = values.leagueRounds;
    payload.tiebreaker = values.tiebreaker ?? Tiebreaker.OPPONENTS;
    if (values.tiebreaker === Tiebreaker.SCORE && !isEmpty(values.scoreCap))
      payload.scoreCap = Number(values.scoreCap);
    else if (emptyValue === null) payload.scoreCap = null;
    ADVANCED_KEYS.forEach((key) => {
      payload[key] = pick(key);
    });
    const points = fullTablePoints(values);
    payload.placementPoints = points;
    payload.placementPointsBySize = Object.fromEntries(
      smallTableSizes(
        Number(values.tableSize),
        Number(payload.minTableSize)
      ).map((size) => {
        const custom = pick(sizePointsKey(size), null);
        return [
          size,
          custom ? parsePoints(custom) : smallTablePoints(points, size),
        ];
      })
    );
  }
  if (format !== TournamentFormat.LEAGUE)
    payload.thirdPlaceMatch =
      canHaveThirdPlace(values) && Boolean(values.thirdPlaceMatch);
  if (format === TournamentFormat.ELIMINATION)
    payload.advancePerTable = values.advancePerTable;
  // Biçim sonradan değiştirildiyse eski biçimden kalan ayarlar temizlenir
  if (emptyValue === null) {
    if (!hasRounds(format))
      Object.assign(payload, {
        leagueRounds: 0,
        minTableSize: null,
        placementPoints: [],
        placementPointsBySize: null,
        byePoints: null,
      });
    if (format !== TournamentFormat.LEAGUE_THEN_ELIMINATION)
      Object.assign(payload, {
        advanceCount: null,
        eliminationTableSize: null,
      });
    if (format === TournamentFormat.LEAGUE)
      Object.assign(payload, { advancePerTable: null, thirdPlaceMatch: false });
  }
  if (format === TournamentFormat.LEAGUE_THEN_ELIMINATION) {
    payload.advanceCount = values.advanceCount;
    // Masadan çıkan sayısı eleme masasının büyüklüğünden türetilir
    payload.advancePerTable = pick(
      "advancePerTable",
      autoRules(eliminationSize(values), values.tiebreaker).advancePerTable
    );
    if (!isEmpty(values.eliminationTableSize))
      payload.eliminationTableSize = Number(values.eliminationTableSize);
    else if (emptyValue === null) payload.eliminationTableSize = null;
  }
  return payload;
};

export const TOURNAMENT_FORM_KEYS = [
  { key: "name", type: FormKeyTypeEnum.STRING },
  { key: "game", type: FormKeyTypeEnum.NUMBER },
  { key: "location", type: FormKeyTypeEnum.NUMBER },
  { key: "date", type: FormKeyTypeEnum.DATE },
  { key: "startTime", type: FormKeyTypeEnum.STRING },
  { key: "registrationDeadline", type: FormKeyTypeEnum.DATE },
  { key: "capacity", type: FormKeyTypeEnum.NUMBER },
  { key: "waitlistCapacity", type: FormKeyTypeEnum.NUMBER },
  { key: "hasEntryFee", type: FormKeyTypeEnum.BOOLEAN },
  { key: "hasRaffle", type: FormKeyTypeEnum.BOOLEAN },
  { key: "participationNote", type: FormKeyTypeEnum.STRING },
  { key: "mainNote", type: FormKeyTypeEnum.STRING },
  { key: "waitlistNote", type: FormKeyTypeEnum.STRING },
  { key: "secondaryLogoUrl", type: FormKeyTypeEnum.STRING },
  { key: "format", type: FormKeyTypeEnum.STRING },
  { key: "tableSize", type: FormKeyTypeEnum.NUMBER },
  { key: "eliminationTableSize", type: FormKeyTypeEnum.NUMBER },
  { key: "leagueRounds", type: FormKeyTypeEnum.NUMBER },
  { key: "advanceCount", type: FormKeyTypeEnum.NUMBER },
  { key: "advancePerTable", type: FormKeyTypeEnum.NUMBER },
  { key: "thirdPlaceMatch", type: FormKeyTypeEnum.BOOLEAN },
  { key: "customizeRules", type: FormKeyTypeEnum.BOOLEAN },
  { key: "pairingMode", type: FormKeyTypeEnum.STRING },
  { key: "minTableSize", type: FormKeyTypeEnum.NUMBER },
  { key: "placementPoints", type: FormKeyTypeEnum.STRING },
  { key: "byePoints", type: FormKeyTypeEnum.NUMBER },
  { key: "roundDuration", type: FormKeyTypeEnum.NUMBER },
  { key: "tiebreaker", type: FormKeyTypeEnum.STRING },
  { key: "scoreCap", type: FormKeyTypeEnum.NUMBER },
];

const MIN_EXAMPLE_PLAYER_COUNT = 16;

// Bir eleme turundaki masa büyüklükleri (backend'deki planTableSizes): masalar eşit
// dağıtılır, sığmayan bay geçer; bir masadan en fazla "masa - 1" kişi çıkar
export const eliminationRound = (
  players: number,
  tableSize: number,
  perTable: number
) => {
  const count = Math.ceil(players / tableSize);
  const base = Math.floor(players / count);
  const sizes: number[] =
    base >= 2
      ? Array.from(
          { length: count },
          (_, i) => base + (i < players % count ? 1 : 0)
        )
      : new Array(Math.floor(players / tableSize)).fill(tableSize);
  const byes = players - sizes.reduce((sum, size) => sum + size, 0);
  const advancing =
    byes + sizes.reduce((sum, size) => sum + Math.min(perTable, size - 1), 0);
  return { sizes, byes, advancing };
};

// Eleme turlarında kaç masa oynanacağını backend'deki akışla aynı şekilde tahmin eder.
// Her turda en az bir kişi elendiği için döngü her zaman biter.
export const eliminationTables = (
  players: number,
  tableSize: number,
  perTable: number
) => {
  const tables: number[] = [];
  let remaining = players;
  while (remaining > tableSize && tableSize >= 2 && perTable > 0) {
    const { sizes, byes, advancing } = eliminationRound(
      remaining,
      tableSize,
      perTable
    );
    tables.push(sizes.length + byes);
    remaining = advancing;
  }
  return [...tables, 1];
};

// Eleme turlarını sondan sayarak adlandırır: Final, Yarı Final, Çeyrek Final
export const useEliminationRoundName = () => {
  const { t } = useTranslation();
  return (round: number, totalRounds: number) => {
    const fromEnd = totalRounds - round;
    if (fromEnd === 0) return t("Final");
    if (fromEnd === 1) return t("Semi-final");
    if (fromEnd === 2) return t("Quarter-final");
    return t("Elimination Round N", { round });
  };
};

// Formun altında "bu ayarlarla turnuva nasıl oynanır" özetini gösterir
const PlanSummary = ({ values }: { values: FormValues }) => {
  const { t } = useTranslation();
  const roundName = useEliminationRoundName();
  const format = values.format as TournamentFormat;
  const tableSize = Number(values.tableSize) || 0;
  if (!format || tableSize < 2) return null;

  const finalTableSize = eliminationStageSize(values);
  const points = pointsText(fullTablePoints(values));
  const autoPerTable = autoRules(
    finalTableSize,
    values.tiebreaker
  ).advancePerTable;
  const perTable = Number(
    format === TournamentFormat.ELIMINATION || values.customizeRules
      ? values.advancePerTable || autoPerTable
      : autoPerTable
  );
  const rounds = Number(values.leagueRounds) || 0;
  const advanceCount = Number(values.advanceCount) || 0;
  // Örnek, devam edecek kişi sayısının en az iki katı katılımcıyla anlatılır
  const exampleCount =
    format === TournamentFormat.LEAGUE_THEN_ELIMINATION
      ? Math.max(MIN_EXAMPLE_PLAYER_COUNT, advanceCount * 2)
      : MIN_EXAMPLE_PLAYER_COUNT;
  const firstTables = Math.ceil(exampleCount / tableSize);

  const steps: string[] = [];
  const roundDuration = effectiveRoundDuration(values);
  if (roundDuration)
    steps.push(t("PlanRoundDuration", { minutes: roundDuration }));
  if (hasRounds(format)) {
    steps.push(
      t("PlanRounds", { rounds, tables: firstTables, tableSize, points })
    );
  }
  if (format !== TournamentFormat.LEAGUE) {
    const start =
      format === TournamentFormat.ELIMINATION ? exampleCount : advanceCount;
    if (format === TournamentFormat.LEAGUE_THEN_ELIMINATION)
      steps.push(
        t(advanceCount > finalTableSize ? "PlanAdvance" : "PlanAdvanceFinal", {
          players: advanceCount,
        })
      );
    const tables = eliminationTables(start, finalTableSize, perTable);
    tables.slice(0, -1).forEach((count, i) =>
      steps.push(
        t("PlanEliminationRound", {
          name: roundName(i + 1, tables.length),
          tables: count,
          perTable,
        })
      )
    );
    steps.push(t("PlanFinal"));
    if (canHaveThirdPlace(values) && values.thirdPlaceMatch)
      steps.push(t("PlanThirdPlace"));
  } else {
    steps.push(t("PlanLeagueWinner"));
  }

  return (
    <div className="mt-2 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-gray-700">
      <p className="font-medium text-blue-800 mb-1">
        {t("PlanTitle", { players: exampleCount })}
      </p>
      <ol className="list-decimal ml-5 space-y-0.5">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
};

// Seçilen biçime göre sadece gereken soruları döner; gelişmiş ayarlar isteğe bağlı açılır.
export const useTournamentFormInputs = (
  form: object,
  lockedKeys: string[] = []
) => {
  const values = form as FormValues;
  const { t } = useTranslation();
  const { games } = useDataContext();
  const locations = useGetStoreLocations();

  const format = values.format as TournamentFormat;
  const auto = autoRules(Number(values.tableSize), values.tiebreaker);
  const isCustomizing = Boolean(values.customizeRules);
  const isTwoStage = format === TournamentFormat.LEAGUE_THEN_ELIMINATION;
  const roundDurationInput = {
    type: InputTypes.NUMBER,
    formKey: "roundDuration",
    label: t("Round Duration (min)"),
    placeholder: t("No time limit"),
    required: false,
    helperText: t("RoundDurationHelp"),
  };

  const ruleInputs = [
    {
      type: InputTypes.SELECT,
      formKey: "format",
      label: t("How Will It Be Played?"),
      options: [
        {
          value: TournamentFormat.LEAGUE_THEN_ELIMINATION,
          label: t("Point Rounds + Final"),
        },
        { value: TournamentFormat.ELIMINATION, label: t("Elimination") },
        { value: TournamentFormat.LEAGUE, label: t("Point Rounds") },
      ],
      placeholder: t("How Will It Be Played?"),
      required: true,
      helperText: t(`FormatHelp_${format}`),
      helperNode: <PlanSummary values={values} />,
    },
    {
      type: InputTypes.NUMBER,
      formKey: "tableSize",
      label: t("Players Per Table"),
      placeholder: "4",
      required: true,
      helperText: t("TableSizeHelp"),
    },
    ...(hasRounds(format)
      ? [
          {
            type: InputTypes.NUMBER,
            formKey: "leagueRounds",
            label: t("Number Of Rounds"),
            placeholder: "3",
            required: true,
            helperText: t("LeagueRoundsHelp"),
          },
          {
            type: InputTypes.SELECT,
            formKey: "tiebreaker",
            label: t("On A Points Tie"),
            options: [
              {
                value: Tiebreaker.OPPONENTS,
                label: t("Opponents' Average Points"),
              },
              { value: Tiebreaker.SCORE, label: t("Game Score") },
            ],
            placeholder: t("Opponents' Average Points"),
            required: false,
            helperText: t(
              `TiebreakerHelp_${values.tiebreaker ?? Tiebreaker.OPPONENTS}`
            ),
          },
          ...(values.tiebreaker === Tiebreaker.SCORE
            ? [
                {
                  type: InputTypes.NUMBER,
                  formKey: "scoreCap",
                  label: t("Max Score Per Game"),
                  placeholder: t("Unlimited"),
                  required: false,
                  helperText: t("ScoreCapHelp"),
                },
              ]
            : []),
        ]
      : []),
    ...(isTwoStage
      ? [
          {
            type: InputTypes.NUMBER,
            formKey: "advanceCount",
            label: t("Players Continuing After Rounds"),
            placeholder: "4",
            required: true,
            helperText: t("AdvanceCountHelp"),
          },
          {
            type: InputTypes.NUMBER,
            formKey: "eliminationTableSize",
            label: t("Players Per Table In Elimination"),
            placeholder: String(Number(values.tableSize) || 4),
            required: false,
            helperText: t("EliminationTableSizeHelp"),
          },
        ]
      : []),
    ...(format === TournamentFormat.ELIMINATION
      ? [
          {
            type: InputTypes.NUMBER,
            formKey: "advancePerTable",
            label: t("Players Advancing Per Table"),
            placeholder: String(auto.advancePerTable),
            required: true,
            helperText: t("AdvancePerTableHelp"),
          },
        ]
      : []),
    ...(canHaveThirdPlace(values)
      ? [
          {
            type: InputTypes.CHECKBOX,
            formKey: "thirdPlaceMatch",
            label: t("Third Place Match"),
            required: false,
            helperText: t("ThirdPlaceMatchHelp"),
          },
        ]
      : []),
    // Puan turu olmayan biçimde puanlama ayarı yok; süre doğrudan sorulur
    ...(hasRounds(format) ? [] : [roundDurationInput]),
    ...(hasRounds(format)
      ? [
          {
            type: InputTypes.CHECKBOX,
            formKey: "customizeRules",
            label: t("Change Scoring Settings"),
            required: false,
            helperText: t("CustomizeRulesHelp", {
              points: pointsText(auto.placementPoints),
            }),
          },
        ]
      : []),
    ...(hasRounds(format) && isCustomizing
      ? [
          roundDurationInput,
          {
            type: InputTypes.TEXT,
            formKey: "placementPoints",
            label: t("Placement Points"),
            placeholder: pointsText(auto.placementPoints),
            required: false,
            helperText: t("PlacementPointsHelp"),
          },
          ...smallTableSizes(
            Number(values.tableSize),
            Number(values.minTableSize) || auto.minTableSize
          ).map((size) => ({
            type: InputTypes.TEXT,
            formKey: sizePointsKey(size),
            label: t("Placement Points At Table Of N", { size }),
            placeholder: pointsText(
              smallTablePoints(fullTablePoints(values), size)
            ),
            required: false,
            helperText: t("SmallTablePointsHelp"),
          })),
          {
            type: InputTypes.NUMBER,
            formKey: "byePoints",
            label: t("Bye Points"),
            placeholder: String(auto.byePoints),
            required: false,
            helperText: t("ByePointsHelp"),
          },
          {
            type: InputTypes.NUMBER,
            formKey: "minTableSize",
            label: t("Minimum Table Size"),
            placeholder: String(auto.minTableSize),
            required: false,
            helperText: t("MinTableSizeHelp"),
          },
          {
            type: InputTypes.SELECT,
            formKey: "pairingMode",
            label: t("Pairing"),
            options: [
              { value: PairingMode.SWISS, label: t("Swiss") },
              { value: PairingMode.RANDOM, label: t("Random") },
              {
                value: PairingMode.CATAN_PLAN,
                label: t("Preset Seating Plan"),
              },
            ],
            placeholder: t("Swiss"),
            required: false,
            helperText: t("PairingModeHelp"),
          },
          ...(isTwoStage
            ? [
                {
                  type: InputTypes.NUMBER,
                  formKey: "advancePerTable",
                  label: t("Players Advancing Per Table"),
                  placeholder: String(
                    autoRules(eliminationSize(values), values.tiebreaker)
                      .advancePerTable
                  ),
                  required: false,
                  helperText: t("AdvancePerTableHelp"),
                },
              ]
            : []),
        ]
      : []),
  ].map((input) => ({
    ...input,
    isReadOnly:
      lockedKeys.includes(input.formKey) ||
      (lockedKeys.length > 0 && input.formKey.startsWith(SIZE_POINTS_PREFIX)),
  }));

  return [
    {
      type: InputTypes.TEXT,
      formKey: "name",
      label: t("Tournament Name"),
      placeholder: "Catan Turnuvası",
      required: true,
    },
    {
      type: InputTypes.SELECT,
      formKey: "game",
      label: t("Game"),
      options: games?.map((game) => ({ value: game._id, label: game.name })),
      placeholder: t("Game"),
      required: false,
    },
    {
      type: InputTypes.SELECT,
      formKey: "location",
      label: t("Location"),
      options: locations?.map((location) => ({
        value: location._id,
        label: location.name,
      })),
      placeholder: t("Location"),
      required: false,
    },
    {
      type: InputTypes.DATE,
      formKey: "date",
      label: t("Tournament Date"),
      placeholder: t("Tournament Date"),
      required: true,
      isDatePicker: true,
    },
    {
      type: InputTypes.TIME,
      formKey: "startTime",
      label: t("Start Hour"),
      placeholder: t("Start Hour"),
      required: false,
    },
    {
      type: InputTypes.DATE,
      formKey: "registrationDeadline",
      label: t("Registration Deadline"),
      placeholder: t("Registration Deadline"),
      required: false,
      isDatePicker: true,
      helperText: t("RegistrationDeadlineHelp"),
    },
    {
      type: InputTypes.NUMBER,
      formKey: "capacity",
      label: t("Capacity"),
      placeholder: t("Unlimited"),
      required: false,
      helperText: t("CapacityHelp"),
    },
    // Yedek ayarları ancak kontenjan varken anlamlı
    ...(values.capacity
      ? [
          {
            type: InputTypes.NUMBER,
            formKey: "waitlistCapacity",
            label: t("Waitlist Capacity"),
            placeholder: t("Unlimited"),
            required: false,
            helperText: t("WaitlistCapacityHelp"),
          },
        ]
      : []),
    {
      type: InputTypes.CHECKBOX,
      formKey: "hasEntryFee",
      label: t("Entry Fee Is Charged"),
      required: false,
      helperText: t("HasEntryFeeHelp"),
    },
    {
      type: InputTypes.CHECKBOX,
      formKey: "hasRaffle",
      label: t("Raffle Wheel"),
      required: false,
      helperText: t("HasRaffleHelp"),
    },
    {
      type: InputTypes.IMAGE,
      formKey: "secondaryLogoUrl",
      label: t("Secondary Logo"),
      required: false,
    },
    {
      type: InputTypes.TEXTAREA,
      formKey: "participationNote",
      label: t("Participation Info"),
      placeholder: t("ParticipationNotePlaceholder"),
      required: false,
      helperText: t("ParticipationNoteHelp"),
    },
    ...(values.capacity
      ? [
          {
            type: InputTypes.TEXTAREA,
            formKey: "mainNote",
            label: t("Main List Info"),
            placeholder: t("MainNotePlaceholder"),
            required: false,
            helperText: t("MainNoteHelp"),
          },
          {
            type: InputTypes.TEXTAREA,
            formKey: "waitlistNote",
            label: t("Waitlist Info"),
            placeholder: t("WaitlistNotePlaceholder"),
            required: false,
            helperText: t("WaitlistNoteHelp"),
          },
        ]
      : []),
    ...ruleInputs,
  ];
};
