import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ButtonCall,
  ButtonCallTypeEnum,
  DeclineReasonEnum,
  GmCallReasonEnum,
  TableNoticeAction,
} from "../../types";
import { ActiveButtonCallsList } from "./ActiveButtonCallsList";

const mocks = vi.hoisted(() => ({
  calls: [] as ButtonCall[],
  decline: vi.fn(),
  claim: vi.fn(),
  finish: vi.fn(),
  breakWarning: null as string | null,
  updateUserGame: vi.fn(),
}));

vi.mock("../../utils/api/user", () => ({
  updateUserGamesMutation: () => ({ updateUserGame: mocks.updateUserGame }),
}));

vi.mock("../../hooks/useBreakWarning", () => ({
  useBreakWarning: () => ({
    warning: mocks.breakWarning,
    text: "Not enough staff",
  }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}));

vi.mock("../../context/Location.context", () => ({
  useLocationContext: () => ({ selectedLocationId: 1 }),
}));

vi.mock("../../context/User.context", () => ({
  useUserContext: () => ({ user: { _id: "ali" } }),
}));

vi.mock("../../context/Data.context", () => ({
  useDataContext: () => ({
    users: [
      { _id: "ali", name: "Ali" },
      { _id: "ayse", name: "Ayşe" },
    ],
    games: [
      { _id: 10, name: "Catan" },
      { _id: 30, name: "Twilight Imperium" },
    ],
    user: { _id: "ali", userGames: [{ game: 10, learnDate: "2026-01-01" }] },
  }),
}));

vi.mock("../../utils/api/buttonCall", () => ({
  useGetActiveButtonCalls: () => mocks.calls,
  useFinishButtonCallMutation: () => ({ mutate: mocks.finish }),
  useDeclineButtonCallMutation: () => ({ mutate: mocks.decline }),
  useClaimButtonCallMutation: () => ({ mutate: mocks.claim }),
}));

const gmCall = (overrides: Partial<ButtonCall>): ButtonCall => ({
  _id: "1",
  tableName: "T1",
  location: 1,
  date: "2026-10-05",
  type: ButtonCallTypeEnum.GAMEMASTERCALL,
  startHour: "12:00:00",
  callCount: 1,
  ...overrides,
});

describe("ActiveButtonCallsList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.breakWarning = null;
  });

  describe("tapping my call", () => {
    beforeEach(() => {
      mocks.calls = [gmCall({ _id: "5", tableName: "T5", assignedTo: "ali" })];
    });

    const tapMine = () =>
      fireEvent.click(screen.getByLabelText("T5 - Taken care of or not"));
    // Tap, then "I can't take care of the table".
    const tapAndCant = () => {
      tapMine();
      fireEvent.click(screen.getByText("I can't take care of the table"));
    };

    it("closes the call when the table was taken care of", () => {
      render(<ActiveButtonCallsList />);
      expect(screen.getByText("You")).toBeTruthy();

      tapMine();
      expect(screen.getByText("Table T5")).toBeTruthy();
      fireEvent.click(screen.getByText("I took care of the table"));

      expect(mocks.finish).toHaveBeenCalledWith(
        expect.objectContaining({ tableName: "T5" })
      );
      expect(mocks.decline).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("asks why when I can't take care of the table", () => {
      render(<ActiveButtonCallsList />);

      tapAndCant();
      expect(screen.getByText("Why?")).toBeTruthy();
      // The same choices as the Busy button.
      for (const label of [
        "Break",
        "I'm recommending a game",
        "I'm preparing an order",
        "I'm taking a payment",
        "I'm at the warehouse",
        "Other",
      ]) {
        expect(screen.getByText(label)).toBeTruthy();
      }
      fireEvent.click(screen.getByText("I'm taking a payment"));

      expect(mocks.decline).toHaveBeenCalledWith(
        {
          id: "5",
          reason: DeclineReasonEnum.TAKING_PAYMENT,
          note: undefined,
          game: undefined,
        },
        expect.anything()
      );
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("needs an explanation for other", () => {
      render(<ActiveButtonCallsList />);

      tapAndCant();
      fireEvent.click(screen.getByText("Other"));
      const send = screen.getByRole("button", {
        name: "Decline",
      }) as HTMLButtonElement;
      expect(send.disabled).toBe(true);

      fireEvent.change(screen.getByLabelText("Explanation"), {
        target: { value: " Depoya bakıyorum " },
      });
      fireEvent.click(send);

      expect(mocks.decline).toHaveBeenCalledWith(
        {
          id: "5",
          reason: DeclineReasonEnum.OTHER,
          note: "Depoya bakıyorum",
          game: undefined,
        },
        expect.anything()
      );
    });

    it("shows the call's game for help, which can be changed", () => {
      mocks.calls = [
        gmCall({
          _id: "5",
          tableName: "T5",
          assignedTo: "ali",
          gmCallReason: GmCallReasonEnum.EXPLANATION,
          game: 10,
        }),
      ];
      render(<ActiveButtonCallsList />);

      tapAndCant();
      fireEvent.click(screen.getByText("I don't know the game"));
      expect(
        screen.getByText("Which game does the table need help with?")
      ).toBeTruthy();
      // Preselected in the dialog (the chip shows the game too).
      expect(
        within(screen.getByRole("dialog")).getByText("Catan")
      ).toBeTruthy();

      fireEvent.click(screen.getByText("Change game"));
      fireEvent.change(screen.getByLabelText("Search for a game"), {
        target: { value: "twi" },
      });
      fireEvent.click(screen.getByText("Twilight Imperium"));
      fireEvent.click(screen.getByRole("button", { name: "Decline" }));

      expect(mocks.decline).toHaveBeenCalledWith(
        {
          id: "5",
          reason: DeclineReasonEnum.DOESNT_KNOW_GAME,
          note: undefined,
          game: 30,
        },
        expect.anything()
      );
    });

    it("needs a game when the call has none", () => {
      render(<ActiveButtonCallsList />);

      tapAndCant();
      fireEvent.click(screen.getByText("I don't know the game"));
      const send = screen.getByRole("button", {
        name: "Decline",
      }) as HTMLButtonElement;
      expect(send.disabled).toBe(true);

      fireEvent.change(screen.getByLabelText("Search for a game"), {
        target: { value: "cat" },
      });
      fireEvent.click(screen.getByText("Catan"));
      fireEvent.click(send);

      expect(mocks.decline).toHaveBeenCalledWith(
        expect.objectContaining({
          reason: DeclineReasonEnum.DOESNT_KNOW_GAME,
          game: 10,
        }),
        expect.anything()
      );
    });

    it("offers to remove a game I said I don't know but is on my list", () => {
      mocks.decline.mockImplementation((_vars, opts) => opts?.onSuccess?.());
      mocks.calls = [
        gmCall({ _id: "5", tableName: "T5", assignedTo: "ali", game: 10 }),
      ];
      render(<ActiveButtonCallsList />);

      tapAndCant();
      fireEvent.click(screen.getByText("I don't know the game"));
      fireEvent.click(screen.getByRole("button", { name: "Decline" }));

      expect(screen.getByText("Remove from games I know?")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Remove" }));
      expect(mocks.updateUserGame).toHaveBeenCalledWith(
        expect.objectContaining({ gameId: 10, updateType: "remove" })
      );
    });

    it("doesn't ask when the game isn't on my list", () => {
      mocks.decline.mockImplementation((_vars, opts) => opts?.onSuccess?.());
      mocks.calls = [
        gmCall({ _id: "5", tableName: "T5", assignedTo: "ali", game: 30 }),
      ];
      render(<ActiveButtonCallsList />);

      tapAndCant();
      fireEvent.click(screen.getByText("I don't know the game"));
      fireEvent.click(screen.getByRole("button", { name: "Decline" }));

      expect(screen.queryByText("Remove from games I know?")).toBeNull();
    });

    it("declines for a break right away when the cafe has enough staff", () => {
      render(<ActiveButtonCallsList />);

      tapAndCant();
      fireEvent.click(screen.getByText("Break"));

      expect(mocks.decline).toHaveBeenCalledWith(
        expect.objectContaining({ reason: DeclineReasonEnum.BREAK }),
        expect.anything()
      );
    });

    it("asks before declining for a break when the cafe is short", () => {
      mocks.breakWarning = "lowStaff";
      render(<ActiveButtonCallsList />);

      tapAndCant();
      fireEvent.click(screen.getByText("Break"));

      expect(mocks.decline).not.toHaveBeenCalled();
      expect(screen.getByText("Not enough staff")).toBeTruthy();
    });

    it("says the break warning was confirmed when declining for a break", () => {
      mocks.breakWarning = "lowStaff";
      render(<ActiveButtonCallsList />);

      tapAndCant();
      fireEvent.click(screen.getByText("Break"));
      fireEvent.click(screen.getByText("Confirm"));

      expect(mocks.decline).toHaveBeenCalledWith(
        expect.objectContaining({
          reason: DeclineReasonEnum.BREAK,
          breakWarningConfirmed: true,
        })
      );
    });

    it("can be cancelled", () => {
      render(<ActiveButtonCallsList />);

      tapMine();
      fireEvent.click(screen.getByText("Cancel"));

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(mocks.decline).not.toHaveBeenCalled();
      expect(mocks.finish).not.toHaveBeenCalled();
    });
  });

  describe("tapping someone else's call", () => {
    it("lets me take it over", () => {
      mocks.calls = [gmCall({ _id: "6", assignedTo: "ayse" })];
      render(<ActiveButtonCallsList />);

      expect(screen.getByText("Ayşe")).toBeTruthy();
      fireEvent.click(screen.getByLabelText("T1 - Take over or close"));
      fireEvent.click(screen.getByText("Take over"));

      expect(mocks.claim).toHaveBeenCalledWith("6");
    });

    it("lets me close it", () => {
      mocks.calls = [gmCall({ _id: "6", assignedTo: "ayse" })];
      render(<ActiveButtonCallsList />);

      fireEvent.click(screen.getByLabelText("T1 - Take over or close"));
      fireEvent.click(screen.getByText("Close call"));

      expect(mocks.finish).toHaveBeenCalledWith(
        expect.objectContaining({ tableName: "T1" })
      );
    });

    it("only offers closing while I'm handling another call", () => {
      mocks.calls = [
        gmCall({ _id: "5", tableName: "T1", assignedTo: "ali" }),
        gmCall({ _id: "6", tableName: "T2", assignedTo: "ayse" }),
      ];
      render(<ActiveButtonCallsList />);

      fireEvent.click(screen.getByLabelText("T2 - Close call"));

      expect(screen.getByText("Close call")).toBeTruthy();
      expect(screen.queryByText("Take over")).toBeNull();
    });

    it("has no buttons on the chip", () => {
      mocks.calls = [gmCall({ _id: "6", assignedTo: "ayse" })];
      render(<ActiveButtonCallsList />);

      expect(screen.queryByLabelText("Take over")).toBeNull();
      expect(screen.queryByText("✕")).toBeNull();
    });
  });

  it("shows the requested game on the chip", () => {
    mocks.calls = [
      gmCall({ gmCallReason: GmCallReasonEnum.EXPLANATION, game: 10 }),
    ];
    render(<ActiveButtonCallsList />);

    expect(screen.getByText("Catan")).toBeTruthy();
  });

  it("shows the reason, game and assignee in the title", () => {
    mocks.calls = [
      gmCall({
        gmCallReason: GmCallReasonEnum.EXPLANATION,
        game: 10,
        assignedTo: "ayse",
      }),
    ];
    render(<ActiveButtonCallsList />);

    expect(
      screen.getByTitle(/Game explanation · Catan · Assigned to: Ayşe/)
    ).toBeTruthy();
  });

  it("says whether the table saw the 'nobody can explain' message", () => {
    mocks.calls = [
      gmCall({ _id: "1", tableName: "T1", explainerUnavailable: true }),
      gmCall({
        _id: "2",
        tableName: "T2",
        explainerUnavailable: true,
        tableNotices: [{ action: TableNoticeAction.SHOWN, hour: "20:38:00" }],
      }),
      gmCall({
        _id: "3",
        tableName: "T3",
        explainerUnavailable: true,
        tableNotices: [
          { action: TableNoticeAction.SHOWN, hour: "20:38:00" },
          { action: TableNoticeAction.CLOSED, hour: "20:39:00" },
        ],
      }),
    ];
    render(<ActiveButtonCallsList />);

    expect(
      screen.getByTitle(
        /Nobody left who knows the game · The table hasn't seen the message yet/
      )
    ).toBeTruthy();
    expect(
      screen.getByTitle(
        /Nobody left who knows the game · The table saw the message/
      )
    ).toBeTruthy();
    expect(
      screen.getByTitle(
        /Nobody left who knows the game · The table chose to keep waiting/
      )
    ).toBeTruthy();
  });

  describe("service calls", () => {
    it("shows the assignee and can be taken over", () => {
      mocks.calls = [
        gmCall({
          _id: "8",
          tableName: "T8",
          type: ButtonCallTypeEnum.ORDERCALL,
          assignedTo: "ayse",
        }),
      ];
      render(<ActiveButtonCallsList />);

      expect(screen.getByText("Ayşe")).toBeTruthy();
      fireEvent.click(screen.getByLabelText("T8 - Take over or close"));
      fireEvent.click(screen.getByText("Take over"));
      expect(mocks.claim).toHaveBeenCalledWith("8");
    });

    it('are declined without the "I don\'t know the game" option', () => {
      mocks.calls = [
        gmCall({
          _id: "8",
          tableName: "T8",
          type: ButtonCallTypeEnum.ORDERCALL,
          assignedTo: "ali",
        }),
      ];
      render(<ActiveButtonCallsList />);

      fireEvent.click(screen.getByLabelText("T8 - Taken care of or not"));
      fireEvent.click(screen.getByText("I can't take care of the table"));

      expect(screen.queryByText("I don't know the game")).toBeNull();
      fireEvent.click(screen.getByText("I'm taking a payment"));
      expect(mocks.decline).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "8",
          reason: DeclineReasonEnum.TAKING_PAYMENT,
        }),
        expect.anything()
      );
    });
  });
});
