import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TournamentParticipant } from "../../types/tournament";
import RaffleWheel from "./RaffleWheel";

vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

const participant = (
  _id: number,
  name: string,
  isActive = true
): TournamentParticipant => ({ _id, tournamentId: 1, name, isActive });

const participants = [
  participant(1, "Ayşe"),
  participant(2, "Bora"),
  participant(3, "Ceren", false),
];

const renderWheel = (
  list = participants,
  winnerIds: number[] = [],
  onWinnersChange = vi.fn()
) =>
  render(
    <RaffleWheel
      participants={list}
      winnerIds={winnerIds}
      onWinnersChange={onWinnersChange}
      close={vi.fn()}
    />
  );

// Çark requestAnimationFrame ile döner; sahte zamanı ilerletince animasyon biter
const spinOnce = () => {
  fireEvent.click(screen.getByRole("button", { name: "Spin" }));
  act(() => {
    vi.advanceTimersByTime(8000);
  });
};

describe("RaffleWheel", () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "requestAnimationFrame", "cancelAnimationFrame"],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("çarka yalnızca aktif katılımcıları koyar", () => {
    renderWheel();
    expect(screen.getAllByText("Ayşe").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Bora").length).toBeGreaterThan(0);
    expect(screen.queryByText("Ceren")).toBeNull();
  });

  it("kazananı listeler, bir sonraki çevirmede çarktan çıkarır", () => {
    renderWheel();
    const names = () => document.querySelectorAll("svg text").length;
    spinOnce();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
      true
    );
    // İğne durduğu ismin üstünde kalsın diye çark hemen değişmez
    expect(names()).toBe(2);
    spinOnce();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(names()).toBe(1);
  });

  it("kalan katılımcı olmayınca çevirmeyi kapatır", () => {
    renderWheel([participant(1, "Ayşe")]);
    spinOnce();
    expect(
      (screen.getByRole("button", { name: "Spin" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(screen.getByText("No participants left to draw from")).toBeTruthy();
  });

  it("her kazanandan sonra güncel listeyi kaydettirir", () => {
    const onWinnersChange = vi.fn();
    renderWheel([participant(1, "Ayşe")], [], onWinnersChange);
    spinOnce();
    expect(onWinnersChange).toHaveBeenCalledWith([1]);
  });

  it("kaydedilmiş kazananları gösterir ve çarka koymaz", () => {
    const onWinnersChange = vi.fn();
    renderWheel(participants, [1], onWinnersChange);
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      ["Ayşe"]
    );
    expect(document.querySelectorAll("svg text")).toHaveLength(1);
    spinOnce();
    expect(onWinnersChange).toHaveBeenCalledWith([1, 2]);
  });
});
