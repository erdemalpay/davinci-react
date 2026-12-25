import { fireEvent, render, screen } from "@testing-library/react";
import { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Fair, FairStatus } from "../../types";
import FairProductsTab from "./FairProductsTab";

const finishFair = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../../context/Data.context", () => ({
  useDataContext: () => ({
    menuItems: ["Catan", "Flip 7"].map((name, index) => ({
      _id: index + 5,
      name,
      price: 1000,
      itemProduction: [{ product: name, quantity: 1, isDecrementStock: true }],
    })),
  }),
}));
vi.mock("../../utils/api/account/stock", () => ({
  useGetAccountStocks: () => [
    { product: "Catan", location: 18, quantity: 9 },
    { product: "Catan", location: 6, quantity: 38 },
    { product: "Flip 7", location: 18, quantity: 0 },
  ],
}));
vi.mock("../../utils/api/fair", () => ({
  useFairActions: () => ({ finishFair, isFinishing: false }),
  useGetFairOrders: () => [
    { item: 5, quantity: 2, status: "autoserved" },
    { item: 5, quantity: 1, status: "autoserved" },
    { item: 5, quantity: 4, status: "cancelled" },
  ],
}));
vi.mock("./AddFairItemsModal", () => ({ default: () => <p>add modal</p> }));
vi.mock("../common/ConfirmationDialog", () => ({
  ConfirmationDialog: ({
    isOpen,
    confirm,
  }: {
    isOpen: boolean;
    confirm: () => void;
  }) => (isOpen ? <button onClick={confirm}>confirm</button> : null),
}));
vi.mock("../panelComponents/Tables/GenericTable", () => ({
  default: ({
    rows,
    columns,
    filters,
    addButton,
  }: {
    rows: Record<string, unknown>[];
    columns: { correspondingKey?: string }[];
    filters: { node: ReactNode; isDisabled?: boolean }[];
    addButton?: { name: string; onClick: () => void };
  }) => (
    <>
      {rows.map((row) => (
        <p key={String(row._id)} data-testid="row">
          {`${row.name} ${row.menuPrice} ${row.price} ${row.discount} ${row.taken} ${row.sold} ${row.remaining}`}
        </p>
      ))}
      <p data-testid="pdf">
        {columns
          .map((column) => column.correspondingKey)
          .filter(Boolean)
          .join(",")}
      </p>
      {filters
        .filter((filter) => !filter.isDisabled)
        .map((filter, index) => (
          <div key={index}>{filter.node}</div>
        ))}
      {addButton && (
        <button onClick={addButton.onClick}>{addButton.name}</button>
      )}
    </>
  ),
}));

const fair: Fair = {
  _id: 1,
  location: { _id: 18, name: "CerModern" },
  status: FairStatus.ONGOING,
  items: [
    { item: 5, price: 900, quantity: 12 },
    { item: 6, price: 600, quantity: 20 },
  ],
  createdAt: "2026-12-25T08:03:09.382Z",
};
const shownRows = () =>
  screen.getAllByTestId("row").map((row) => row.textContent);

describe("FairProductsTab", () => {
  beforeEach(() => finishFair.mockReset());

  it("shows both prices and what was taken, sold and is left at the fair's own location", () => {
    render(<FairProductsTab fair={fair} />);
    expect(shownRows()).toEqual([
      "Catan 1000 900 100 (%10) 12 3 9",
      "Flip 7 1000 600 400 (%40) 20 0 0",
    ]);
  });

  it("shows no discount when the fair price is not below the menu price", () => {
    const items = [{ item: 5, price: 1000, quantity: 12 }];
    render(<FairProductsTab fair={{ ...fair, items }} />);
    expect(shownRows()).toEqual(["Catan 1000 1000 - 12 3 9"]);
  });

  it("prints only name, price and remaining for the visitors", () => {
    render(<FairProductsTab fair={fair} />);
    expect(screen.getByTestId("pdf").textContent).toBe("name,price,remaining");
  });

  it("hides the sold out products on demand", () => {
    render(<FairProductsTab fair={fair} />);
    fireEvent.click(screen.getByRole("switch"));
    expect(shownRows()).toEqual(["Catan 1000 900 100 (%10) 12 3 9"]);
  });

  it("finishes the fair only after the confirmation", () => {
    render(<FairProductsTab fair={fair} />);
    fireEvent.click(screen.getByText("Finish Fair"));
    expect(finishFair).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("confirm"));
    expect(finishFair).toHaveBeenCalledWith(1);
  });

  it("is read only once the fair is finished", () => {
    render(<FairProductsTab fair={{ ...fair, status: FairStatus.FINISHED }} />);
    expect(screen.queryByText("Finish Fair")).toBeNull();
    expect(screen.queryByText("Add Products")).toBeNull();
  });
});
