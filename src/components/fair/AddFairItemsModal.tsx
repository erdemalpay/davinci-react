import { Dialog } from "@headlessui/react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { HiOutlineTrash, HiOutlineXMark } from "react-icons/hi2";
import { useDataContext } from "../../context/Data.context";
import { FairItem, OptionType, TURKISHLIRA } from "../../types";
import { useGetAccountStocks } from "../../utils/api/account/stock";
import { useFairActions } from "../../utils/api/fair";
import { getFairMenuItems, getSellableStock } from "../../utils/fairSale";
import { formatPrice } from "../../utils/formatPrice";
import { getItem, menuItemHasDecrementStock } from "../../utils/getItem";
import { PICKUP_DEPOT_LOCATION_ID } from "../../utils/shopifyPickUpDelivery";
import { GenericButton } from "../common/GenericButton";
import SelectInput from "../panelComponents/FormElements/SelectInput";
import TextInput from "../panelComponents/FormElements/TextInput";

interface Props {
  fairId: number;
  close: () => void;
}

// Temizlenen sayı alanı "" olur
type FormRow = {
  key: number;
  item?: number;
  price: number | "";
  quantity: number | "";
};

const isComplete = (row: FormRow): row is FormRow & FairItem =>
  !!row.item && row.price !== "" && Number(row.quantity) > 0;

const isEmptyRow = (row: FormRow) =>
  !row.item && row.price === "" && row.quantity === "";

const AddFairItemsModal = ({ fairId, close }: Props) => {
  const { t } = useTranslation();
  const { menuItems = [], categories = [] } = useDataContext();
  const stocks = useGetAccountStocks();
  const { addFairItems, isAdding } = useFairActions();
  const nextKey = useRef(0);
  const headerRef = useRef<HTMLDivElement>(null);
  const emptyRow = (): FormRow => ({
    key: nextKey.current++,
    price: "",
    quantity: "",
  });
  const [rows, setRows] = useState<FormRow[]>(() => [emptyRow()]);

  const options = getFairMenuItems(menuItems, categories, new Date())
    .filter(menuItemHasDecrementStock)
    .map((item) => ({
      value: item._id,
      label: `${item.name} (${t("Stock")}: ${getSellableStock(
        item,
        stocks,
        PICKUP_DEPOT_LOCATION_ID
      )})`,
    }));
  const filledRows = rows.filter((row) => !isEmptyRow(row));
  const canSave = filledRows.length > 0 && filledRows.every(isComplete);

  const changeRow = (key: number, patch: Partial<FormRow>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );

  const save = () =>
    addFairItems(
      {
        fairId,
        items: filledRows
          .filter(isComplete)
          .map(({ item, price, quantity }) => ({ item, price, quantity })),
      },
      // Hata olursa (ör. depoda stok yetmezse) girilenler pencerede kalır
      { onSuccess: close }
    );

  return (
    <Dialog open onClose={() => undefined} initialFocus={headerRef}>
      <div className="z-[99999] fixed inset-0 flex items-center justify-center">
        <div className="absolute inset-0 bg-gray-900 bg-opacity-50" />
        <div className="relative bg-white rounded-md shadow w-11/12 max-w-3xl max-h-[85%] flex flex-col">
          <div
            ref={headerRef}
            tabIndex={-1}
            className="flex items-start justify-between gap-3 bg-gray-100 rounded-t-md px-6 py-4 focus:outline-none"
          >
            <div>
              <p className="text-base font-semibold">{t("Add Products")}</p>
              <p className="text-xs text-gray-500 mt-1">
                {t("AddFairItemsHelp")}
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label={t("Close")}
              className="-mr-2 -mt-1 shrink-0 p-2 text-gray-500 hover:text-gray-700"
            >
              <HiOutlineXMark className="text-2xl" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-4 flex flex-col gap-3">
            {rows.map((row) => {
              const menuItem = getItem(row.item, menuItems);
              return (
                <div
                  key={row.key}
                  className="border border-gray-200 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-[1fr_7rem_10rem_auto] gap-3 items-start"
                >
                  <div className="col-span-2 sm:col-span-1">
                    <SelectInput
                      label={t("Product")}
                      // Bir ürün pencerede bir kez seçilir
                      options={options.filter(
                        ({ value }) =>
                          value === row.item ||
                          !rows.some((other) => other.item === value)
                      )}
                      value={
                        options.find(({ value }) => value === row.item) ?? null
                      }
                      onChange={(selected) =>
                        changeRow(row.key, {
                          item: (selected as OptionType | null)?.value,
                        })
                      }
                      placeholder={t("Product")}
                      isAutoFill={false}
                      isOnClearActive={false}
                      menuPortalTarget={document.body}
                      menuZIndex={100000}
                    />
                  </div>
                  <TextInput
                    type="number"
                    label={t("Quantity")}
                    value={row.quantity}
                    placeholder={t("Quantity")}
                    onChange={(quantity) => changeRow(row.key, { quantity })}
                  />
                  <div>
                    <TextInput
                      type="number"
                      label={t("Fair Price")}
                      value={row.price}
                      placeholder={t("Fair Price")}
                      onChange={(price) => changeRow(row.key, { price })}
                    />
                    {menuItem && (
                      <p className="mt-1 text-xs text-gray-400">
                        {`${t("Menu price")}: ${formatPrice(
                          menuItem.price
                        )} ${TURKISHLIRA}`}
                      </p>
                    )}
                  </div>
                  <GenericButton
                    variant="icon"
                    title={t("Delete")}
                    className="text-red-500 text-xl sm:mt-9"
                    disabled={rows.length === 1}
                    onClick={() =>
                      setRows((current) =>
                        current.filter(({ key }) => key !== row.key)
                      )
                    }
                  >
                    <HiOutlineTrash />
                  </GenericButton>
                </div>
              );
            })}
            <div>
              <GenericButton
                variant="outline"
                size="sm"
                onClick={() => setRows((current) => [...current, emptyRow()])}
              >
                {t("Add Row")}
              </GenericButton>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 px-6 py-4 border-t">
            <GenericButton onClick={close} variant="danger" size="sm">
              {t("Cancel")}
            </GenericButton>
            <GenericButton
              onClick={save}
              variant="primary"
              size="sm"
              disabled={!canSave}
              isLoading={isAdding}
            >
              {t("Save")} ({filledRows.length})
            </GenericButton>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

export default AddFairItemsModal;
