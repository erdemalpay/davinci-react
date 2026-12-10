import { render, screen } from "@testing-library/react";
import { format } from "date-fns";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isPartnerKitchen, ReleaseNote, RoleEnum } from "../../types";
import { OnboardingModalWrapper } from "./OnboardingModalWrapper";

const mocks = vi.hoisted(() => ({
  user: { _id: "kemal", role: { _id: 5 } },
}));

const publishedNote: ReleaseNote = {
  _id: 1,
  releaseId: "v.1.0.1",
  title: "Note 1",
  date: format(new Date(), "yyyy-MM-dd"),
  items: [{ title: "Item", description: "" }],
  isPublished: true,
};

vi.mock("../../utils/api/user", () => ({ useGetUser: () => mocks.user }));
vi.mock("../../utils/api/panelControl/releaseNote", () => ({
  useGetReleaseNotes: () => [publishedNote],
}));
vi.mock("./OnboardingModal", () => ({
  OnboardingModal: () => <div>onboarding modal</div>,
}));
vi.mock("./ReleaseNoteApproval", () => ({
  ReleaseNoteApproval: () => null,
}));

describe("OnboardingModalWrapper", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("shows unseen release notes to staff", () => {
    mocks.user = { _id: "kemal", role: { _id: RoleEnum.BARISTA } };
    render(<OnboardingModalWrapper />);
    expect(screen.getByText("onboarding modal")).toBeInTheDocument();
  });

  it.each([
    ["farm", RoleEnum.KITCHEN2],
    ["kpilav", RoleEnum.KITCHEN3],
  ])("hides release notes from the %s kitchen account", (_id, role) => {
    mocks.user = { _id, role: { _id: role } };
    render(<OnboardingModalWrapper />);
    expect(screen.queryByText("onboarding modal")).not.toBeInTheDocument();
  });
});

describe("isPartnerKitchen", () => {
  it("matches only the partner kitchen roles", () => {
    expect(isPartnerKitchen(RoleEnum.KITCHEN2)).toBe(true);
    expect(isPartnerKitchen(RoleEnum.KITCHEN3)).toBe(true);
    expect(isPartnerKitchen(RoleEnum.KITCHEN)).toBe(false);
    expect(isPartnerKitchen(RoleEnum.BARISTA)).toBe(false);
    expect(isPartnerKitchen(undefined)).toBe(false);
  });
});
