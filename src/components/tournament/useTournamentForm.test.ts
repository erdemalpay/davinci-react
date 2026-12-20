import { describe, expect, it } from "vitest";
import {
  PairingMode,
  Tiebreaker,
  Tournament,
  TournamentFormat,
  TournamentStatus,
} from "../../types/tournament";
import {
  autoRules,
  lockedRuleKeys,
  toFormValues,
  toPayload,
} from "./useTournamentForm";

const catanForm = {
  format: TournamentFormat.LEAGUE_THEN_ELIMINATION,
  tableSize: 4,
  leagueRounds: 4,
  advanceCount: 16,
  customizeRules: false,
  tiebreaker: Tiebreaker.SCORE,
  scoreCap: "10",
};

describe("oyun skoruyla eşitlik bozma (Catan)", () => {
  it("otomatik kurallar galibiyet puanı, rastgele eşleşme ve tek çıkan olur", () => {
    expect(autoRules(4, Tiebreaker.SCORE)).toEqual({
      pairingMode: PairingMode.RANDOM,
      placementPoints: [1, 0, 0, 0],
      byePoints: 1,
      minTableSize: 3,
      advancePerTable: 1,
    });
  });

  it("formdan eşitlik bozucuyu, skor sınırını ve Catan puanlarını gönderir", () => {
    expect(toPayload(catanForm)).toMatchObject({
      tiebreaker: Tiebreaker.SCORE,
      scoreCap: 10,
      placementPoints: [1, 0, 0, 0],
      placementPointsBySize: { 3: [1, 0, 0] },
      pairingMode: PairingMode.RANDOM,
      advancePerTable: 1,
    });
  });

  it("rakip ortalamasına dönülünce düzenlemede skor sınırını temizler", () => {
    const payload = toPayload(
      { ...catanForm, tiebreaker: Tiebreaker.OPPONENTS },
      null
    );
    expect(payload).toMatchObject({
      tiebreaker: Tiebreaker.OPPONENTS,
      scoreCap: null,
      placementPoints: [4, 2, 1, 0],
    });
  });
});

describe("başlamış turnuvada eşitlik kuralı", () => {
  it("eleme kurulana kadar açık kalır", () => {
    expect(lockedRuleKeys({ status: TournamentStatus.NOT_STARTED })).toEqual(
      []
    );
    const ongoing = lockedRuleKeys({ status: TournamentStatus.ONGOING });
    expect(ongoing).toContain("placementPoints");
    expect(ongoing).not.toContain("tiebreaker");
    expect(ongoing).not.toContain("scoreCap");
    expect(
      lockedRuleKeys({ status: TournamentStatus.ONGOING, hasElimination: true })
    ).toContain("tiebreaker");
    expect(lockedRuleKeys({ status: TournamentStatus.FINISHED })).toContain(
      "tiebreaker"
    );
  });

  it("değişince puanlar, eşleşme ve masadan çıkan aynı kalır", () => {
    const started = {
      format: TournamentFormat.LEAGUE_THEN_ELIMINATION,
      status: TournamentStatus.ONGOING,
      tableSize: 4,
      minTableSize: 3,
      leagueRounds: 3,
      advanceCount: 8,
      advancePerTable: 2,
      pairingMode: PairingMode.SWISS,
      placementPoints: [4, 2, 1, 0],
      byePoints: 4,
      tiebreaker: Tiebreaker.OPPONENTS,
    } as unknown as Tournament;
    expect(
      toPayload(
        { ...toFormValues(started), tiebreaker: Tiebreaker.SCORE },
        null
      )
    ).toMatchObject({
      tiebreaker: Tiebreaker.SCORE,
      placementPoints: [4, 2, 1, 0],
      pairingMode: PairingMode.SWISS,
      advancePerTable: 2,
    });
  });
});

describe("Catan eşleşme planı", () => {
  it("özelleştirilen eşleşme modunu ve 3 tur ayarını gönderir", () => {
    expect(
      toPayload({
        ...catanForm,
        leagueRounds: 3,
        customizeRules: true,
        pairingMode: PairingMode.CATAN_PLAN,
      })
    ).toMatchObject({
      pairingMode: PairingMode.CATAN_PLAN,
      tableSize: 4,
      leagueRounds: 3,
      minTableSize: 3,
      placementPoints: [1, 0, 0, 0],
    });
  });

  it("özelleştirilmediyse otomatik rastgele eşleşme kalır", () => {
    expect(
      toPayload({ ...catanForm, pairingMode: PairingMode.CATAN_PLAN })
    ).toMatchObject({ pairingMode: PairingMode.RANDOM });
  });
});
