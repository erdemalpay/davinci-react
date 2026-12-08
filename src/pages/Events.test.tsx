import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Events from "./Events";

const mockTournaments = vi.fn();
const mockButton = vi.fn();
const mockCalendar = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: () => undefined },
}));
vi.mock("../utils/api/eventQr", () => ({
  useGetPublicEventQrButton: () => mockButton(),
}));
vi.mock("../utils/api/tournament", () => ({
  useGetOpenTournaments: () => mockTournaments(),
}));

vi.mock("../utils/api/eventCalendar", () => ({
  useGetPublicEventCalendar: () => mockCalendar(),
}));
// Afiş canvas ile çizilir, jsdom'da yok
vi.mock("../components/activities/eventCalendar/EventCalendarPoster", () => ({
  default: () => <div data-testid="poster" />,
}));

// Sayfa kaydın kaynağını kendi adresindeki parametrelerden okur
const renderEvents = (url = "/events") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Events />
    </MemoryRouter>
  );

describe("Events", () => {
  beforeEach(() => {
    mockTournaments.mockReturnValue([]);
    mockButton.mockReturnValue("");
    mockCalendar.mockReturnValue("");
  });

  it("links each open tournament to its registration form", () => {
    mockTournaments.mockReturnValue([
      { _id: 1, name: "Kale Kombo", date: "2026-11-15", slug: "kale" },
    ]);
    renderEvents();
    const link = screen.getAllByRole("link")[0];
    expect(link.getAttribute("href")).toBe(
      `${window.location.origin}/tournament/kale?source=qr`
    );
  });

  it("marks registrations from the Instagram profile link", () => {
    mockTournaments.mockReturnValue([
      { _id: 1, name: "Kale Kombo", date: "2026-11-15", slug: "kale" },
    ]);
    renderEvents("/events?utm_source=ig&utm_medium=social");
    expect(screen.getAllByRole("link")[0].getAttribute("href")).toBe(
      `${window.location.origin}/tournament/kale?source=instagram`
    );
  });

  it("shows the extra button with its own link", () => {
    mockButton.mockReturnValue({
      title: "Tasarım Günü",
      url: "https://example.com/kayit",
    });
    renderEvents();
    expect(
      screen.getByRole("link", { name: "Tasarım Günü" }).getAttribute("href")
    ).toBe("https://example.com/kayit");
  });

  it("shows only the welcome text when nothing is open", () => {
    renderEvents();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Choose the event you want to join")).toBeTruthy();
  });

  it("shows the calendar poster only when a calendar is saved", () => {
    const { unmount } = renderEvents();
    expect(screen.queryByTestId("poster")).toBeNull();
    unmount();
    mockCalendar.mockReturnValue({ title: "KASIM", items: [] });
    renderEvents();
    expect(screen.getByTestId("poster")).toBeTruthy();
  });

  it.each([
    ["the extra button", mockButton],
    ["the calendar", mockCalendar],
  ])("waits for %s before showing the page", (_name, mock) => {
    mock.mockReturnValue(undefined);
    renderEvents();
    expect(screen.queryByText("Choose the event you want to join")).toBeNull();
  });
});
