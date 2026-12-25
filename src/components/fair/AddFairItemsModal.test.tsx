import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OptionType } from "../../types";
import AddFairItemsModal from "./AddFairItemsModal";

const addFairItems = vi.fn();
const close = vi.fn();
const menuItem = (_id: number, name: string, price: number) => ({
  _id,
  name,
  price,
  category: 1,
  locations: [2],
  itemProduction: [{ product: name, quantity: 1, isDecrementStock: true }],
});
const data = {
  menuItems: [
    menuItem(5, "Magical Athlete", 2449),
    menuItem(6, "Flip 7", 699),
    { ...menuItem(7, "Tea", 90), itemProduction: [] },
  ],
  categories: [{ _id: 1, active: true }],
};

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../../context/Data.context", () => ({ useDataContext: () => data }));
vi.mock("../../utils/api/account/stock", () => ({
  useGetAccountStocks: () => [
    { product: "Magical Athlete", location: 6, quantity: 50 },
  ],
}));
vi.mock("../../utils/api/fair", () => ({
  useFairActions: () => ({ addFairItems, isAdding: false }),
}));
vi.mock("../panelComponents/FormElements/SelectInput", () => ({
  default: ({
    options,
    value,
    onChange,
  }: {
    options: OptionType[];
    value: OptionType | null;
    onChange: (option?: OptionType) => void;
  }) => (
    <select
      aria-label="product"
      value={value?.value ?? ""}
      onChange={(e) =>
        onChange(options.find((o) => String(o.value) === e.target.value))
      }
    >
      <option value="" />
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

const change = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });
const fillRow = (
  index: number,
  item: string,
  quantity: string,
  price: string
) => {
  change(screen.getAllByLabelText("product")[index], item);
  change(screen.getAllByPlaceholderText("Quantity")[index], quantity);
  change(screen.getAllByPlaceholderText("Fair Price")[index], price);
};
const saveButton = () =>
  screen.getByRole("button", { name: /^Save/ }) as HTMLButtonElement;

describe("AddFairItemsModal", () => {
  beforeEach(() => {
    addFairItems.mockReset();
    close.mockReset();
    render(<AddFairItemsModal fairId={3} close={close} />);
  });

  it("keeps the menu price visible after the fair price is entered", () => {
    expect(screen.queryByText(/^Menu price/)).toBeNull();
    fillRow(0, "5", "12", "2229");
    expect(screen.getByText("Menu price: 2449 ₺")).toBeTruthy();
    expect(screen.getByDisplayValue("2229")).toBeTruthy();
  });

  it("sends all rows at once and closes only when they are saved", () => {
    fillRow(0, "5", "12", "2229");
    fireEvent.click(screen.getByText("Add Row"));
    fillRow(1, "6", "20", "600");
    // Boş bırakılan son satır kaydı engellemez
    fireEvent.click(screen.getByText("Add Row"));
    fireEvent.click(saveButton());
    expect(addFairItems).toHaveBeenCalledWith(
      {
        fairId: 3,
        items: [
          { item: 5, quantity: 12, price: 2229 },
          { item: 6, quantity: 20, price: 600 },
        ],
      },
      { onSuccess: close }
    );
    expect(close).not.toHaveBeenCalled();
  });

  it("can't be saved while a row is incomplete", () => {
    expect(saveButton().disabled).toBe(true);
    fillRow(0, "5", "12", "");
    expect(saveButton().disabled).toBe(true);
    fillRow(0, "5", "0", "2229");
    expect(saveButton().disabled).toBe(true);
    fillRow(0, "5", "1", "0");
    expect(saveButton().disabled).toBe(false);
  });

  it("offers stock tracked products with the depot stock, each only once", () => {
    const labels = (index: number) =>
      Array.from(screen.getAllByLabelText("product")[index].children)
        .map((option) => option.textContent)
        .filter(Boolean)
        .sort();
    expect(labels(0)).toEqual([
      "Flip 7 (Stock: 0)",
      "Magical Athlete (Stock: 50)",
    ]);
    fillRow(0, "5", "12", "2229");
    fireEvent.click(screen.getByText("Add Row"));
    expect(labels(1)).toEqual(["Flip 7 (Stock: 0)"]);
  });
});
