import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useLocationContext } from "../context/Location.context";
import { FairLocationId } from "../types";
import FairSales from "./FairSales";

const mockLocations = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../components/header/Header", () => ({ Header: () => null }));
vi.mock("../utils/api/location", () => ({
  useGetSellLocations: () => mockLocations(),
  useGetStoreLocations: () => [],
}));
vi.mock("../components/fair/FairSaleList", () => ({
  default: () => <p>{`list ${useLocationContext().selectedLocationId}`}</p>,
}));

const warning = "Fair location is not defined";

describe("FairSales", () => {
  beforeEach(() => mockLocations.mockReset());

  it("runs the list in the fair location", () => {
    mockLocations.mockReturnValue([{ _id: FairLocationId, active: true }]);
    render(<FairSales />);
    expect(screen.getByText(`list ${FairLocationId}`)).toBeTruthy();
    expect(screen.queryByText(warning)).toBeNull();
  });

  it.each([
    ["missing", [{ _id: 2, active: true }]],
    ["passive", [{ _id: FairLocationId, active: false }]],
  ])("warns instead of the list when the fair is %s", (_name, locations) => {
    mockLocations.mockReturnValue(locations);
    render(<FairSales />);
    expect(screen.getByText(warning)).toBeTruthy();
    expect(screen.queryByText(/^list/)).toBeNull();
  });

  it("doesn't warn while the locations are loading", () => {
    mockLocations.mockReturnValue([]);
    render(<FairSales />);
    expect(screen.queryByText(warning)).toBeNull();
  });
});
