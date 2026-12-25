import { act, render, screen } from "@testing-library/react";
import { toast } from "react-toastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FixedLocationProvider } from "../../context/Location.context";
import {
  Fair,
  FairStatus,
  FormElementsState,
  Order,
  OrderCollection,
  OrderCollectionStatus,
  OrderStatus,
  Table,
  TableStatus,
  TableTypes,
} from "../../types";
import FairSaleList from "./FairSaleList";

const state = {
  orders: [] as Partial<Order>[],
  collections: [] as Partial<OrderCollection>[],
};
const createTable = vi.fn();
const deleteTable = vi.fn();
const cancelOrder = vi.fn();
const queueQuantityUpdate = vi.fn();
const setExpandedRows = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));
vi.mock("../../context/Data.context", () => ({
  useDataContext: () => ({
    menuItems: [
      { _id: 5, name: "Catan" },
      { _id: 6, name: "Dixit" },
    ],
  }),
}));
vi.mock("../../context/User.context", () => ({
  useUserContext: () => ({ user: { _id: "hilmi" } }),
}));
vi.mock("../../context/General.context", () => ({
  useGeneralContext: () => ({ setExpandedRows }),
}));
vi.mock("../../utils/api/location", () => ({ useGetStoreLocations: () => [] }));
vi.mock("../../utils/api/table", () => ({
  useTableMutations: () => ({ createTable, deleteTable }),
}));
vi.mock("../../utils/api/fair", () => ({
  useGetFairOrders: () => state.orders,
  useGetFairCollections: () => state.collections,
}));
vi.mock("../../utils/api/account/paymentMethod", () => ({
  useGetAccountPaymentMethods: () => [
    { _id: "cash", name: "Cash" },
    { _id: "credit_card", name: "Credit Card" },
    { _id: "trendyol", name: "Trendyol", isOnlineOrder: true },
  ],
}));
vi.mock("../../utils/api/order/order", () => ({
  useOrderMutations: () => ({ updateOrder: vi.fn() }),
  useUpdateOrderForCancelMutation: () => ({
    mutate: cancelOrder,
    isPending: false,
  }),
}));
vi.mock("../../hooks/useQuantityUpdateQueue", () => ({
  useQuantityUpdateQueue: () => ({
    getQuantityBase: (order: Order) => order,
    queueQuantityUpdate,
  }),
}));
vi.mock("../common/ConfirmationDialog", () => ({
  ConfirmationDialog: ({
    isOpen,
    confirm,
  }: {
    isOpen: boolean;
    confirm: () => void;
  }) => (isOpen ? <button onClick={confirm}>confirm delete</button> : null),
}));
vi.mock("../orders/orderPayment/OrderPaymentModal", () => ({
  default: ({
    tableId,
    isAddOrderActive,
  }: {
    tableId: number;
    isAddOrderActive: boolean;
  }) => <p>{`payment ${tableId} ${isAddOrderActive}`}</p>,
}));
let submitForm: (orders: Partial<Order>[]) => void;
vi.mock("./FairSaleForm", () => ({
  default: ({ onSubmit }: { onSubmit: typeof submitForm }) => {
    submitForm = onSubmit;
    return <p>form</p>;
  },
}));

type Line = { order: Order; product: string; note: string };
type Row = {
  _id: number;
  isPaid: boolean;
  collapsible: { collapsibleRows: Line[] };
};
type Action<T> = {
  name: string;
  isDisabled?: (row: T) => boolean;
  onClick: (row: T) => void;
};
let table: {
  rows: Row[];
  actions: Action<Row>[];
  collapsibleActions: Action<Row & Line>[];
  addButton?: { onClick: () => void };
  filterPanel: {
    inputs: { formKey: string; options?: { value: number | string }[] }[];
    formElements: FormElementsState;
    setFormElements: (elements: FormElementsState) => void;
  };
};
vi.mock("../panelComponents/Tables/GenericTable", () => ({
  default: (props: typeof table) => {
    table = props;
    return null;
  },
}));

const fair = {
  _id: 1,
  location: { _id: 18, name: "CerModern" },
  status: FairStatus.ONGOING,
} as Fair;
const page = (shown = fair) => (
  <FixedLocationProvider locationId={18}>
    <FairSaleList fair={shown} />
  </FixedLocationProvider>
);
const sale = (_id: number, overrides: Partial<Table> = {}) =>
  ({ _id, name: `sale ${_id}`, date: "2026-12-25", ...overrides } as Table);
const order = (overrides: Partial<Order> = {}): Partial<Order> => ({
  _id: 11,
  table: sale(1),
  item: 5,
  quantity: 1,
  paidQuantity: 0,
  unitPrice: 1000,
  status: OrderStatus.AUTOSERVED,
  ...overrides,
});
const paidBy = (table: number, paymentMethod: string, status = "paid") => ({
  table,
  paymentMethod,
  status: status as OrderCollectionStatus,
});
const action = (name: string) =>
  table.actions.find((a) => a.name === name) as Action<Row>;
const lineAction = (name: string) =>
  table.collapsibleActions.find((a) => a.name === name) as Action<Row & Line>;
const line = (row = 0) => ({
  ...table.rows[row],
  ...table.rows[row].collapsible.collapsibleRows[0],
});
const filterBy = (elements: FormElementsState) => {
  act(() =>
    table.filterPanel.setFormElements({
      item: "",
      paymentMethod: "",
      after: "",
      before: "",
      ...elements,
    })
  );
  return table.rows.map((row) => row._id);
};

describe("FairSaleList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.orders = [order()];
    state.collections = [];
  });

  it("lists the sales of every day newest first, without the deleted ones", () => {
    const paid = sale(2, { date: "2026-12-26", finishHour: "14:36" });
    state.orders = [
      order(),
      order({ _id: 12, table: paid }),
      order({ _id: 13, table: paid, item: 6, quantity: 2, unitPrice: 500 }),
      order({ _id: 14, table: sale(3, { status: TableStatus.CANCELLED }) }),
    ];
    render(page());
    expect(table.rows).toMatchObject([
      { _id: 2, products: "2 items", status: "Paid Sale" },
      { _id: 1, products: "1 items", status: "Payment Pending" },
    ]);
  });

  it("shows the products and notes of a sale, without the cancelled ones", () => {
    state.orders = [
      order({ note: "gift wrap", discountNote: ["staff"] }),
      order({ _id: 12, item: 6, status: OrderStatus.CANCELLED }),
    ];
    render(page());
    expect(table.rows[0].collapsible.collapsibleRows).toMatchObject([
      { product: "Catan", quantity: "1", note: "gift wrap, staff" },
    ]);
  });

  it("shows how the sale was paid, without cancelled payments", () => {
    state.collections = [
      paidBy(1, "cash"),
      paidBy(1, "credit_card"),
      paidBy(1, "cash"),
      paidBy(1, "trendyol", OrderCollectionStatus.CANCELLED),
    ];
    render(page());
    expect(table.rows[0]).toMatchObject({
      paymentMethods: "Cash, Credit Card",
    });
  });

  it("filters by product, payment method and date", () => {
    state.orders = [
      order(),
      order({ _id: 12, item: 6, table: sale(2, { date: "2026-12-26" }) }),
    ];
    state.collections = [paidBy(2, "cash")];
    render(page());
    expect(filterBy({})).toEqual([2, 1]);
    expect(filterBy({ item: 5 })).toEqual([1]);
    expect(filterBy({ paymentMethod: "cash" })).toEqual([2]);
    expect(filterBy({ after: "2026-12-26" })).toEqual([2]);
    expect(filterBy({ before: "2026-12-25" })).toEqual([1]);
  });

  it("offers only the payment methods the payment screen offers", () => {
    render(page());
    const input = table.filterPanel.inputs.find(
      ({ formKey }) => formKey === "paymentMethod"
    );
    expect(input?.options?.map(({ value }) => value)).toEqual([
      "cash",
      "credit_card",
    ]);
  });

  it("creates the sale in the fair and opens its own payment", () => {
    render(page());
    act(() => table.addButton?.onClick());
    const orders = [order({ table: undefined })];
    act(() => submitForm(orders));
    expect(createTable).toHaveBeenCalledTimes(1);
    const [payload, options] = createTable.mock.calls[0];
    expect(payload.orders).toBe(orders);
    expect(payload.tableDto).toMatchObject({
      location: 18,
      type: TableTypes.TAKEOUT,
      playerCount: 0,
    });
    expect(payload.tableDto.name).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
    expect(screen.queryByText("form")).toBeNull();
    act(() => options.onSuccess({ _id: 1 }));
    expect(screen.getByText("payment 1 false")).toBeTruthy();
  });

  it("refuses to delete a sale with active orders", () => {
    render(page());
    act(() => action("Delete").onClick(table.rows[0]));
    expect(toast.error).toHaveBeenCalled();
    expect(screen.queryByText("confirm delete")).toBeNull();
  });

  it("deletes a sale whose orders are cancelled, after confirming", () => {
    state.orders = [order({ status: OrderStatus.CANCELLED })];
    render(page());
    act(() => action("Delete").onClick(table.rows[0]));
    act(() => screen.getByText("confirm delete").click());
    expect(deleteTable).toHaveBeenCalledWith(1);
  });

  it("cancels a product of an unpaid sale", () => {
    render(page());
    act(() => lineAction("Cancel").onClick(line()));
    expect(cancelOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 11,
        tableId: 1,
        updates: expect.objectContaining({
          status: OrderStatus.CANCELLED,
          cancelledBy: "hilmi",
        }),
      })
    );
  });

  it("changes the quantity of an unpaid product, never below 1", () => {
    render(page());
    act(() => lineAction("Increase").onClick(line()));
    expect(queueQuantityUpdate).toHaveBeenCalledWith(11, {
      quantity: 2,
      paidQuantity: 0,
    });
    queueQuantityUpdate.mockClear();
    act(() => lineAction("Decrease").onClick(line()));
    expect(queueQuantityUpdate).not.toHaveBeenCalled();
  });

  it("locks the products of a paid sale", () => {
    state.orders = [order({ table: sale(1, { finishHour: "14:23" }) })];
    render(page());
    expect(table.collapsibleActions.map((a) => a.isDisabled?.(line()))).toEqual(
      [true, true, true]
    );
    expect(action("Delete").isDisabled?.(table.rows[0])).toBe(true);
  });

  // Tablo açık satırı sırasıyla tutar; yeni satış açık listeyi kaydırmasın.
  it("closes the open rows when another sale arrives", () => {
    const { rerender } = render(page());
    setExpandedRows.mockClear();
    state.orders = [...state.orders, order({ _id: 12, table: sale(2) })];
    rerender(page());
    expect(setExpandedRows).toHaveBeenCalledWith({});
  });

  it("closes a sale whose last product is cancelled", () => {
    const { rerender } = render(page());
    setExpandedRows.mockClear();
    state.orders = [order({ status: OrderStatus.CANCELLED })];
    rerender(page());
    expect(setExpandedRows).toHaveBeenCalledWith({});
  });

  it("takes no new orders once the fair is finished", () => {
    render(page({ ...fair, status: FairStatus.FINISHED }));
    expect(table.addButton).toBeUndefined();
  });

  it("saves no order from a form left open when the fair is finished", () => {
    const { rerender } = render(page());
    act(() => table.addButton?.onClick());
    rerender(page({ ...fair, status: FairStatus.FINISHED }));
    act(() => submitForm([{ item: 5 }]));
    expect(createTable).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("Fair finished");
  });

  it("locks the products of an unpaid sale once the fair is finished", () => {
    render(page({ ...fair, status: FairStatus.FINISHED }));
    expect(line().isPaid).toBe(false);
    expect(table.collapsibleActions.map((a) => a.isDisabled?.(line()))).toEqual(
      [true, true, true]
    );
  });
});
