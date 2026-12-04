import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReleaseNote } from "../../types";
import { ReleaseNoteApproval } from "./ReleaseNoteApproval";

const mocks = vi.hoisted(() => ({
  user: { _id: "hilmi" },
  updateReleaseNote: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../../context/User.context", () => ({
  useUserContext: () => ({ user: mocks.user }),
}));
vi.mock("../../utils/api/user", () => ({ useGetUser: () => mocks.user }));
vi.mock("../../utils/api/panelControl/releaseNote", () => ({
  useReleaseNoteMutations: () => ({
    updateReleaseNote: mocks.updateReleaseNote,
  }),
}));
vi.mock("../panelComponents/FormElements/GenericAddEditPanel", () => ({
  default: () => <div>edit form</div>,
}));

const note = (_id: number, isPublished: boolean): ReleaseNote => ({
  _id,
  releaseId: `v.1.0.${_id}`,
  title: `Note ${_id}`,
  date: "2026-11-30",
  items: [{ title: "Item", description: "" }],
  isPublished,
});

describe("ReleaseNoteApproval", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.updateReleaseNote.mockClear();
    mocks.user = { _id: "hilmi" };
  });

  it("shows the draft only to the approvers", () => {
    mocks.user = { _id: "ceren" };
    const { unmount } = render(
      <ReleaseNoteApproval releases={[note(2, false)]} />
    );
    expect(screen.queryByText("Note 2")).toBeNull();
    unmount();

    mocks.user = { _id: "erdem" };
    render(<ReleaseNoteApproval releases={[note(2, false)]} />);
    expect(screen.getByText("Note 2")).toBeTruthy();
  });

  it("ignores an old draft when a newer note is published", () => {
    render(<ReleaseNoteApproval releases={[note(1, false), note(2, true)]} />);
    expect(screen.queryByText("Note 1")).toBeNull();
  });

  it("publishes the draft with today's date", () => {
    render(<ReleaseNoteApproval releases={[note(1, true), note(2, false)]} />);
    fireEvent.click(screen.getByText("ReleaseNotesPublish"));
    expect(mocks.updateReleaseNote).toHaveBeenCalledWith({
      id: 2,
      updates: {
        isPublished: true,
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      },
    });
  });

  it("doesn't ask again after Later until the draft gets a new date", () => {
    const draft = note(2, false);
    const { unmount } = render(<ReleaseNoteApproval releases={[draft]} />);
    fireEvent.click(screen.getByText("Later"));
    expect(screen.queryByText("Note 2")).toBeNull();
    expect(mocks.updateReleaseNote).not.toHaveBeenCalled();
    unmount();

    const { rerender } = render(<ReleaseNoteApproval releases={[draft]} />);
    expect(screen.queryByText("Note 2")).toBeNull();

    rerender(
      <ReleaseNoteApproval releases={[{ ...draft, date: "2026-12-07" }]} />
    );
    expect(screen.getByText("Note 2")).toBeTruthy();
  });

  it("opens the form with Edit", () => {
    render(<ReleaseNoteApproval releases={[note(2, false)]} />);
    fireEvent.click(screen.getByText("Edit"));
    expect(screen.getByText("edit form")).toBeTruthy();
  });
});
