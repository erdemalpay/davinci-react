import { render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import UnifiedTabPanel from "./UnifiedTabPanel";

vi.mock("../../../context/General.context", () => ({
  useGeneralContext: () => ({
    tabOrientation: "horizontal",
    setTabOrientation: vi.fn(),
  }),
}));
vi.mock("../../../hooks/useIsLargeScreen", () => ({ default: () => true }));
vi.mock("./TabPanel", () => ({ default: () => null }));
vi.mock("./VerticalTabPanel", () => ({ default: () => null }));

const Address = () => <p data-testid="address">{useLocation().search}</p>;
const addressWith = (isUrlSyncActive?: boolean) => {
  render(
    <MemoryRouter initialEntries={["/fair-sales/1?tab=sales"]}>
      <UnifiedTabPanel
        tabs={[
          {
            number: 0,
            label: "New Orders",
            icon: null,
            content: null,
            isDisabled: false,
          },
        ]}
        activeTab={0}
        setActiveTab={vi.fn()}
        isUrlSyncActive={isUrlSyncActive}
      />
      <Address />
    </MemoryRouter>
  );
  return screen.getByTestId("address").textContent;
};

describe("UnifiedTabPanel", () => {
  it("writes its tab to the address", () => {
    expect(addressWith()).toBe("?tab=new-orders");
  });

  it("leaves the address to the page's own tabs when the sync is off", () => {
    expect(addressWith(false)).toBe("?tab=sales");
  });
});
