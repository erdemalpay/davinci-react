import { fireEvent, render, screen } from "@testing-library/react";
import { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Fair, FairStatus } from "../../types";
import FairList from "./FairList";

const state = { fairs: [] as (Partial<Fair> | undefined)[] };
const createFair = vi.fn();
const updateFair = vi.fn();
const deleteFair = vi.fn();
const onSelectFair = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../../utils/api/fair", () => ({
  useGetFairs: () => state.fairs,
  useFairMutations: () => ({ createFair, updateFair, deleteFair }),
}));
vi.mock("../panelComponents/FormElements/GenericAddEditPanel", () => ({
  default: ({
    submitItem,
    itemToEdit,
  }: {
    submitItem: (item: object) => void;
    itemToEdit?: { id: number; updates: { name: string } };
  }) => (
    <button onClick={() => submitItem(itemToEdit ?? { name: "CerModern" })}>
      {itemToEdit ? "update" : "submit"}
    </button>
  ),
}));
vi.mock("../common/ConfirmationDialog", () => ({
  ConfirmationDialog: ({
    isOpen,
    text,
    confirm,
  }: {
    isOpen: boolean;
    text: string;
    confirm: () => void;
  }) => (isOpen ? <button onClick={confirm}>{text}</button> : null),
}));
vi.mock("../panelComponents/Tables/GenericTable", () => ({
  default: ({
    rows,
    rowKeys,
    addButton,
    actions,
  }: {
    rows: Record<string, string>[];
    rowKeys: { key: string; node?: (row: object) => ReactNode }[];
    addButton: { modal: ReactNode };
    actions: {
      name: string;
      modal: ReactNode;
      setRow: (row: object) => void;
      setIsModal: (isOpen: boolean) => void;
    }[];
  }) => (
    <>
      {rows.map((row) => (
        <p key={row._id} data-testid="fair">
          {rowKeys.map(({ key, node }) => (
            <span key={key}>{node ? node(row) : row[key]} | </span>
          ))}
        </p>
      ))}
      {actions.map(({ name, modal, setRow, setIsModal }) => (
        <div key={name}>
          <button
            onClick={() => {
              setRow(rows[0]);
              setIsModal(true);
            }}
          >
            {name}
          </button>
          {modal}
        </div>
      ))}
      {addButton.modal}
    </>
  ),
}));

const fair: Fair = {
  _id: 1,
  location: { _id: 18, name: "CerModern" },
  status: FairStatus.ONGOING,
  items: [],
  createdAt: "2026-12-25T08:03:09.382Z",
};
const shownFairs = () =>
  screen.queryAllByTestId("fair").map((row) => row.textContent);

describe("FairList", () => {
  beforeEach(() => {
    state.fairs = [];
    vi.clearAllMocks();
  });

  it("shows the name of the fair's location, the day and the status", () => {
    state.fairs = [fair, { ...fair, _id: 2, status: FairStatus.FINISHED }];
    render(<FairList onSelectFair={onSelectFair} />);
    expect(shownFairs()).toEqual([
      "CerModern | 25/12/2026 | Ongoing | ",
      "CerModern | 25/12/2026 | Finished | ",
    ]);
  });

  it("skips rows the server hasn't confirmed", () => {
    // useMutationApi kayıt sürerken formu, hata olunca undefined'ı listeye ekler
    state.fairs = [fair, {}, undefined];
    render(<FairList onSelectFair={onSelectFair} />);
    expect(shownFairs()).toHaveLength(1);
  });

  it("opens the clicked fair", () => {
    state.fairs = [fair];
    render(<FairList onSelectFair={onSelectFair} />);
    screen.getByText("CerModern").click();
    expect(onSelectFair).toHaveBeenCalledWith(1);
  });

  it("creates the fair with the name only", () => {
    render(<FairList onSelectFair={onSelectFair} />);
    screen.getByText("submit").click();
    expect(createFair).toHaveBeenCalledWith({ name: "CerModern" });
  });

  it("sends only the name when a fair is edited", () => {
    state.fairs = [fair];
    render(<FairList onSelectFair={onSelectFair} />);
    fireEvent.click(screen.getByText("Edit"));
    fireEvent.click(screen.getByText("update"));
    expect(updateFair).toHaveBeenCalledWith({
      id: 1,
      updates: { name: "CerModern" },
    });
  });

  it("deletes the fair only after it is confirmed", () => {
    state.fairs = [fair];
    render(<FairList onSelectFair={onSelectFair} />);
    fireEvent.click(screen.getByText("Delete"));
    expect(deleteFair).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("CerModern DeleteFairMessage"));
    expect(deleteFair).toHaveBeenCalledWith(1);
  });
});
