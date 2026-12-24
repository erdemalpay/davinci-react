import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FixedLocationProvider,
  LocationContextProvider,
  useLocationContext,
} from "./Location.context";

vi.mock("../utils/api/location", () => ({ useGetStoreLocations: () => [] }));

const Selected = ({ name }: { name: string }) => {
  const { selectedLocationId, setSelectedLocationId } = useLocationContext();
  return (
    <button onClick={() => setSelectedLocationId(1)}>
      {`${name}: ${selectedLocationId}`}
    </button>
  );
};

const renderPage = () =>
  render(
    <LocationContextProvider>
      <Selected name="outside" />
      <FixedLocationProvider locationId={100}>
        <Selected name="inside" />
      </FixedLocationProvider>
    </LocationContextProvider>
  );

describe("FixedLocationProvider", () => {
  beforeEach(() => localStorage.setItem("dvp.locationId", "2"));

  it("gives the fixed location to its children only", () => {
    renderPage();
    expect(screen.getByText("inside: 100")).toBeTruthy();
    expect(screen.getByText("outside: 2")).toBeTruthy();
  });

  it("does not change the saved location", () => {
    renderPage();
    act(() => screen.getByText("inside: 100").click());
    expect(screen.getByText("inside: 100")).toBeTruthy();
    expect(screen.getByText("outside: 2")).toBeTruthy();
    expect(localStorage.getItem("dvp.locationId")).toBe("2");
  });
});
