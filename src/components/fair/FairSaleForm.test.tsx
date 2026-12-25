import { act, render } from "@testing-library/react";
import { toast } from "react-toastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderContextProvider } from "../../context/Order.context";
import { Fair, Order } from "../../types";
import { FairOrderForm } from "../../utils/fairSale";
import FairSaleForm from "./FairSaleForm";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));
vi.mock("../../context/Data.context", () => ({
  useDataContext: () => ({
    menuItems: [
      {
        _id: 5,
        name: "Catan",
        category: 1,
        locations: [2],
        price: 1000,
        itemProduction: [
          { product: "catan", quantity: 1, isDecrementStock: true },
        ],
      },
      { _id: 6, name: "Dixit", category: 1, locations: [2], price: 500 },
      { _id: 7, name: "Tost", category: 1, locations: [1], price: 100 },
    ],
    categories: [{ _id: 1, active: true, kitchen: "sessiz", discounts: [] }],
    discounts: [],
    stockLocations: [],
    orderNotes: [],
    user: { _id: "hilmi" },
  }),
}));
vi.mock("../../utils/api/account/stock", () => ({
  useGetAccountStocks: () => [
    { product: "catan", location: 18, quantity: 3 },
    { product: "catan", location: 6, quantity: 40 },
  ],
}));
vi.mock("../../utils/api/membership", () => ({ useGetMemberships: () => [] }));
vi.mock("../tables/OrderTakeawayPanel", () => ({ default: () => null }));

type PanelProps = {
  inputs: {
    formKey: string;
    options?: { value: number; label: string }[];
  }[];
  constantValues: Record<string, unknown>;
  setForm: (form: Partial<FairOrderForm>) => void;
  additionalButtons: { onClick: () => void }[];
  submitFunction: () => void;
  isConfirmationDialogRequired: () => boolean;
};
let panel: PanelProps;
vi.mock("../panelComponents/FormElements/GenericAddEditPanel", () => ({
  default: (props: PanelProps) => {
    panel = props;
    return null;
  },
}));

const fair = {
  location: { _id: 18, name: "CerModern" },
  items: [
    { item: 5, price: 900, quantity: 3 },
    { item: 7, price: 80, quantity: 1 },
  ],
} as Fair;
const onSubmit = vi.fn<[Partial<Order>[]], void>();
const open = () =>
  render(
    <OrderContextProvider>
      <FairSaleForm fair={fair} close={vi.fn()} onSubmit={onSubmit} />
    </OrderContextProvider>
  );
const fill = (item: number, quantity: number) =>
  act(() =>
    panel.setForm({
      item,
      quantity,
      discountNote: "",
      note: "",
    })
  );

describe("FairSaleForm", () => {
  beforeEach(() => vi.clearAllMocks());

  it("offers only the fair's products, with its price and remaining stock", () => {
    open();
    expect(panel.constantValues).toEqual({ quantity: 1 });
    const products = panel.inputs.find((input) => input.formKey === "item");
    expect(products?.options).toMatchObject([
      { value: 5, label: "Catan (900₺, Remaining: 3)" },
      { value: 7, label: "Tost (80₺, Remaining: 0)" },
    ]);
    expect(panel.inputs.map((input) => input.formKey)).not.toContain(
      "stockLocation"
    );
  });

  it("warns when the fair has less than the quantity, whatever the depot has", () => {
    open();
    fill(5, 3);
    expect(panel.isConfirmationDialogRequired()).toBe(false);
    fill(5, 4);
    expect(panel.isConfirmationDialogRequired()).toBe(true);
  });

  it("submits the added products together with the one in the form", () => {
    open();
    fill(5, 1);
    act(() => panel.additionalButtons[0].onClick());
    fill(7, 2);
    act(() => panel.submitFunction());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject([
      { item: 5, quantity: 1, unitPrice: 900, stockLocation: 18, location: 18 },
      { item: 7, quantity: 2, unitPrice: 80, stockLocation: 18, location: 18 },
    ]);
  });

  it("doesn't submit a sale without products", () => {
    open();
    act(() => panel.submitFunction());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });
});
