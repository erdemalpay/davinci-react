import { act, render } from "@testing-library/react";
import { toast } from "react-toastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderContextProvider } from "../../context/Order.context";
import { FairLocationId, Order } from "../../types";
import { FairOrderForm } from "../../utils/fairSale";
import FairSaleForm from "./FairSaleForm";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));
vi.mock("../../context/Data.context", () => ({
  useDataContext: () => ({
    menuItems: [
      { _id: 5, name: "Catan", category: 1, locations: [2], price: 1000 },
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
  useGetAccountStocks: () => [],
}));
vi.mock("../../utils/api/membership", () => ({ useGetMemberships: () => [] }));
vi.mock("../tables/OrderTakeawayPanel", () => ({ default: () => null }));

type PanelProps = {
  inputs: { formKey: string; options?: { value: number }[] }[];
  constantValues: Record<string, unknown>;
  setForm: (form: Partial<FairOrderForm>) => void;
  additionalButtons: { onClick: () => void }[];
  submitFunction: () => void;
};
let panel: PanelProps;
vi.mock("../panelComponents/FormElements/GenericAddEditPanel", () => ({
  default: (props: PanelProps) => {
    panel = props;
    return null;
  },
}));

const onSubmit = vi.fn<[Partial<Order>[]], void>();
const open = () =>
  render(
    <OrderContextProvider>
      <FairSaleForm close={vi.fn()} onSubmit={onSubmit} />
    </OrderContextProvider>
  );
const fill = (item: number, quantity: number) =>
  act(() =>
    panel.setForm({
      item,
      quantity,
      stockLocation: 6,
      discountNote: "",
      note: "",
    })
  );

describe("FairSaleForm", () => {
  beforeEach(() => vi.clearAllMocks());

  it("starts with one item from Neorama Depo and offers Neorama's products", () => {
    open();
    expect(panel.constantValues).toEqual({ quantity: 1, stockLocation: 6 });
    const products = panel.inputs.find((input) => input.formKey === "item");
    expect(products?.options?.map((option) => option.value)).toEqual([5, 6]);
  });

  it("submits the added products together with the one in the form", () => {
    open();
    fill(5, 1);
    act(() => panel.additionalButtons[0].onClick());
    fill(6, 2);
    act(() => panel.submitFunction());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject([
      { item: 5, quantity: 1, unitPrice: 1000 },
      { item: 6, quantity: 2, unitPrice: 500 },
    ]);
    onSubmit.mock.calls[0][0].forEach((order) => {
      expect(order.location).toBe(FairLocationId);
      expect(order.stockLocation).toBe(6);
    });
  });

  it("doesn't submit a sale without products", () => {
    open();
    act(() => panel.submitFunction());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });
});
