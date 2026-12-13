import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ButtonCall, ButtonCallTypeEnum, DeclineReasonEnum } from "../../types";
import { BreakButton } from "./BreakButton";

const mocks = vi.hoisted(() => ({
  calls: [] as ButtonCall[],
  createBreak: vi.fn(),
  decline: vi.fn(),
  breakWarning: null as string | null,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("react-toastify", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock("../../context/User.context", () => ({
  useUserContext: () => ({ user: { _id: "ali" } }),
}));
vi.mock("../../context/Location.context", () => ({
  useLocationContext: () => ({ selectedLocationId: 1 }),
}));
vi.mock("../../context/Data.context", () => ({
  useDataContext: () => ({ visits: [{ user: "ali", location: 1 }] }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("../../utils/api/break", () => ({
  useBreakMutations: () => ({ updateBreak: vi.fn() }),
  useStartBreakMutation: () => ({ mutate: mocks.createBreak }),
  useGetBreaksByLocation: () => [],
}));
vi.mock("../../utils/api/middleman", () => ({
  useGetMiddlemanByLocation: () => [],
  useMiddlemanMutations: () => ({
    createMiddleman: vi.fn(),
    updateMiddleman: vi.fn(),
  }),
}));
vi.mock("../../utils/api/upstairsDuty", () => ({
  useGetUpstairsDuties: () => [],
  useTakeUpstairsDutyMutation: () => ({ mutate: vi.fn() }),
}));
vi.mock("../../utils/api/gameplaytime", () => ({
  useGetGameplayTimesByDate: () => [],
}));
vi.mock("../../hooks/useBreakWarning", () => ({
  useBreakWarning: () => ({
    warning: mocks.breakWarning,
    text: "Not enough staff",
    textFor: (_kind: string, names: string[]) => `${names.join(", ")} on break`,
  }),
}));
vi.mock("../../utils/api/buttonCall", () => ({
  useGetActiveButtonCalls: () => mocks.calls,
  useDeclineButtonCallMutation: () => ({ mutate: mocks.decline }),
}));

const myCall = {
  _id: "7",
  tableName: "5",
  location: 1,
  date: "2026-10-12",
  type: ButtonCallTypeEnum.GAMEMASTERCALL,
  startHour: "12:00:00",
  callCount: 1,
  assignedTo: "ali",
} as ButtonCall;

const goBusy = (label: string) => {
  fireEvent.click(screen.getByTitle("Busy"));
  fireEvent.click(screen.getByText(label));
};

describe("BreakButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.calls = [];
    mocks.breakWarning = null;
  });

  it("starts a break", () => {
    render(<BreakButton />);

    goBusy("Break");

    expect(mocks.createBreak).toHaveBeenCalledWith(
      expect.objectContaining({ user: "ali", type: "BREAK" }),
      expect.anything()
    );
    expect(mocks.decline).not.toHaveBeenCalled();
  });

  it("hands back my call with the same reason while holding one", () => {
    mocks.calls = [myCall];
    render(<BreakButton />);

    goBusy("Break");

    expect(mocks.decline).toHaveBeenCalledWith(
      {
        id: "7",
        reason: DeclineReasonEnum.BREAK,
      },
      expect.anything()
    );
    expect(mocks.createBreak).not.toHaveBeenCalled();
  });

  it("keeps the note of other when handing back my call", () => {
    mocks.calls = [myCall];
    render(<BreakButton />);

    goBusy("Other");
    fireEvent.change(screen.getByLabelText("Explanation"), {
      target: { value: "Depo" },
    });
    fireEvent.click(screen.getByText("Mark me busy"));

    expect(mocks.decline).toHaveBeenCalledWith(
      {
        id: "7",
        reason: DeclineReasonEnum.OTHER,
        note: "Depo",
      },
      expect.anything()
    );
  });

  it("says the break warning was confirmed", () => {
    mocks.breakWarning = "lowStaff";
    render(<BreakButton />);

    goBusy("Break");
    expect(mocks.createBreak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Confirm"));

    expect(mocks.createBreak).toHaveBeenCalledWith(
      expect.objectContaining({ type: "BREAK", breakWarningConfirmed: true }),
      expect.anything()
    );
  });

  it("says so when handing back my call after the break warning", () => {
    mocks.breakWarning = "lowStaff";
    mocks.calls = [myCall];
    render(<BreakButton />);

    goBusy("Break");
    fireEvent.click(screen.getByText("Confirm"));

    expect(mocks.decline).toHaveBeenCalledWith(
      {
        id: "7",
        reason: DeclineReasonEnum.BREAK,
        breakWarningConfirmed: true,
      },
      expect.anything()
    );
  });

  it("asks when the API says others are on a break, then retries", () => {
    // Our list of breaks is behind: no warning here, but the API asks.
    mocks.createBreak.mockImplementationOnce((_data, { onError }) =>
      onError({
        response: {
          data: {
            code: "BREAK_WARNING_REQUIRED",
            warning: "othersOnBreak",
            othersOnBreak: ["İrem", "Kağan"],
          },
        },
      })
    );
    render(<BreakButton />);

    goBusy("Break");
    expect(screen.getByText("İrem, Kağan on break")).toBeTruthy();
    fireEvent.click(screen.getByText("Confirm"));

    expect(mocks.createBreak).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "BREAK", breakWarningConfirmed: true }),
      expect.anything()
    );
  });
});
