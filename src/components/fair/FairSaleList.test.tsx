import { act, render, screen } from "@testing-library/react";
import { format } from "date-fns";
import { toast } from "react-toastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FixedLocationProvider } from "../../context/Location.context";
import {
  FairLocationId,
  Order,
  OrderStatus,
  Table,
  TableStatus,
  TableTypes,
} from "../../types";
import FairSaleList from "./FairSaleList";

const today = format(new Date(), "yyyy-MM-dd");
const state = {
  date: today,
  tables: [] as Partial<Table>[],
  orders: [] as Partial<Order>[],
};
const createTable = vi.fn();
const deleteTable = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));
vi.mock("../../context/Date.context", () => ({
  useDateContext: () => ({
    selectedDate: state.date,
    setSelectedDate: vi.fn(),
  }),
}));
vi.mock("../../context/Data.context", () => ({
  useDataContext: () => ({
    menuItems: [{ _id: 5, name: "Catan" }],
  }),
}));
vi.mock("../../utils/api/location", () => ({ useGetStoreLocations: () => [] }));
vi.mock("../../utils/api/table", () => ({
  useGetTables: () => state.tables,
  useTableMutations: () => ({ createTable, deleteTable }),
}));
vi.mock("../../utils/api/order/order", () => ({
  useGetTodayOrders: () => state.orders,
}));
vi.mock("../../utils/api/order/orderCollection", () => ({
  useGetTodayCollections: () => [],
}));
vi.mock("../common/DateInput2", () => ({ DateInput: () => null }));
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

vi.mock("../tables/OrderListForPanelTab", () => ({
  default: ({
    tableId,
    tableOrdersProp,
  }: {
    tableId: number;
    tableOrdersProp: Partial<Order>[];
  }) => <p>{`orders of ${tableId}: ${tableOrdersProp.length}`}</p>,
}));
const setExpandedRows = vi.fn();
vi.mock("../../context/General.context", () => ({
  useGeneralContext: () => ({
    setExpandedRows,
    setIsTabInputScreenOpen: vi.fn(),
  }),
}));

type Row = {
  _id?: number;
  name: string;
  status: string;
  products: string;
  collapsible: {
    collapsibleRows: { _id: number }[];
    collapsibleRowKeys: { node: (row: { _id: number }) => JSX.Element }[];
  };
};
type Action = {
  name: string;
  isDisabled: (row: Row) => boolean;
  onClick: (row: Row) => void;
};
let table: {
  rows: Row[];
  actions: Action[];
  addButton: { isDisabled: boolean; onClick: () => void };
};
vi.mock("../panelComponents/Tables/GenericTable", () => ({
  default: (props: typeof table) => {
    table = props;
    return null;
  },
}));

const open = () =>
  render(
    <FixedLocationProvider locationId={FairLocationId}>
      <FairSaleList />
    </FixedLocationProvider>
  );
const action = (name: string) =>
  table.actions.find((a) => a.name === name) as Action;
const order = (overrides: Partial<Order> = {}): Partial<Order> => ({
  table: 1,
  item: 5,
  quantity: 1,
  unitPrice: 1000,
  ...overrides,
});

describe("FairSaleList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.date = today;
    state.tables = [{ _id: 1, name: "22.12.2026 14:22" }];
    state.orders = [order()];
  });

  it("lists the sales newest first, without the cancelled ones", () => {
    state.tables = [
      { _id: 1, name: "14:22" },
      { _id: 3, name: "14:40", status: TableStatus.CANCELLED },
      { _id: 2, name: "14:35", finishHour: "14:36" },
    ];
    open();
    expect(table.rows).toMatchObject([
      { _id: 2, name: "14:35", status: "Paid Sale" },
      {
        _id: 1,
        name: "14:22",
        status: "Payment Pending",
        products: "Catan x1",
      },
    ]);
  });

  it("creates the sale in the fair and opens its own payment", () => {
    open();
    act(() => table.addButton.onClick());
    const orders = [order({ table: undefined })];
    act(() => submitForm(orders));
    expect(createTable).toHaveBeenCalledTimes(1);
    const [payload, options] = createTable.mock.calls[0];
    expect(payload.orders).toBe(orders);
    expect(payload.tableDto).toMatchObject({
      location: FairLocationId,
      type: TableTypes.TAKEOUT,
      playerCount: 0,
      date: today,
    });
    expect(payload.tableDto.name).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
    expect(screen.queryByText("form")).toBeNull();
    act(() => options.onSuccess({ _id: 1 }));
    expect(screen.getByText("payment 1 false")).toBeTruthy();
  });

  it("offers no action until the server has saved the sale", () => {
    state.tables = [{ name: "14:22" }];
    open();
    expect(table.actions.map((a) => a.isDisabled(table.rows[0]))).toEqual([
      true,
      true,
    ]);
  });

  it("refuses to delete a sale with active orders", () => {
    open();
    act(() => action("Delete").onClick(table.rows[0]));
    expect(toast.error).toHaveBeenCalled();
    expect(screen.queryByText("confirm delete")).toBeNull();
  });

  it("deletes a sale whose orders are cancelled, after confirming", () => {
    state.orders = [order({ status: OrderStatus.CANCELLED })];
    open();
    act(() => action("Delete").onClick(table.rows[0]));
    act(() => screen.getByText("confirm delete").click());
    expect(deleteTable).toHaveBeenCalledWith(1);
  });

  it("shows the orders of an unpaid sale under its row to cancel them", () => {
    open();
    const { collapsibleRows, collapsibleRowKeys } = table.rows[0].collapsible;
    expect(collapsibleRows).toHaveLength(1);
    render(collapsibleRowKeys[0].node(collapsibleRows[0]));
    expect(screen.getByText("orders of 1: 1")).toBeTruthy();
  });

  it("does not open paid, unsaved or fully cancelled sales", () => {
    state.tables = [
      { _id: 1, name: "14:22", finishHour: "14:23" },
      { name: "14:35" },
      { _id: 2, name: "14:30" },
    ];
    state.orders = [
      order(),
      order({ table: 2, status: OrderStatus.CANCELLED }),
    ];
    open();
    expect(
      table.rows.map((row) => row.collapsible.collapsibleRows.length)
    ).toEqual([0, 0, 0]);
  });

  // Tablo açık satırı sırasıyla tutar; yeni satış açık listeyi kaydırmasın.
  it("closes the open rows when another sale arrives", () => {
    const { rerender } = open();
    setExpandedRows.mockClear();
    state.tables = [...state.tables, { _id: 2, name: "14:35" }];
    rerender(
      <FixedLocationProvider locationId={FairLocationId}>
        <FairSaleList />
      </FixedLocationProvider>
    );
    expect(setExpandedRows).toHaveBeenCalledWith({});
  });

  it("takes new orders only on today's page", () => {
    open();
    expect(table.addButton.isDisabled).toBe(false);
    state.date = "2026-01-01";
    open();
    expect(table.addButton.isDisabled).toBe(true);
  });
});
