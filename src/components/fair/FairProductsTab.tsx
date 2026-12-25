import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDataContext } from "../../context/Data.context";
import { Fair, FairStatus, TURKISHLIRA } from "../../types";
import { useGetAccountStocks } from "../../utils/api/account/stock";
import { useFairActions, useGetFairOrders } from "../../utils/api/fair";
import { getSellableStock, isSoldOrder } from "../../utils/fairSale";
import { formatPrice } from "../../utils/formatPrice";
import { getItem } from "../../utils/getItem";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import { GenericButton } from "../common/GenericButton";
import SwitchButton from "../panelComponents/common/SwitchButton";
import GenericTable from "../panelComponents/Tables/GenericTable";
import AddFairItemsModal from "./AddFairItemsModal";

type FairProductRow = {
  _id: number;
  name: string;
  menuPrice?: number;
  price: number;
  discount: string;
  taken: number;
  sold: number;
  remaining: number;
};

// Menü fiyatından ne kadar inildiği ve yüzdesi, ör. "29 (%24)"
const getDiscountText = (menuPrice: number | undefined, price: number) => {
  if (!menuPrice || price >= menuPrice) return "-";
  const discount = menuPrice - price;
  return `${formatPrice(discount)} (%${Math.round(
    (discount / menuPrice) * 100
  )})`;
};

const FairProductsTab = ({ fair }: { fair: Fair }) => {
  const { t } = useTranslation();
  const { menuItems = [] } = useDataContext();
  const stocks = useGetAccountStocks();
  const soldOrders = useGetFairOrders(fair.location._id).filter(isSoldOrder);
  const { finishFair, isFinishing } = useFairActions();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isFinishDialogOpen, setIsFinishDialogOpen] = useState(false);
  const [isOnlyInStock, setIsOnlyInStock] = useState(false);
  const isFinished = fair.status === FairStatus.FINISHED;

  const rows: FairProductRow[] = fair.items
    .map(({ item, price, quantity }) => {
      const menuItem = getItem(item, menuItems);
      return {
        _id: item,
        name: menuItem?.name ?? "",
        menuPrice: menuItem?.price,
        price,
        discount: getDiscountText(menuItem?.price, price),
        taken: quantity,
        sold: soldOrders
          .filter((order) => order.item === item)
          .reduce((total, order) => total + order.quantity, 0),
        remaining: menuItem
          ? getSellableStock(menuItem, stocks, fair.location._id)
          : 0,
      };
    })
    .filter((row) => !isOnlyInStock || row.remaining > 0);

  // PDF yalnızca correspondingKey'i olan sütunları basar; liste ziyaretçiye
  // verildiği için menü fiyatı, indirim, götürülen ve satılan adet basılmaz
  const columns = [
    { key: t("Product"), isSortable: true, correspondingKey: "name" },
    { key: `${t("Menu price")} (${TURKISHLIRA})`, isSortable: false },
    {
      key: `${t("Fair Price")} (${TURKISHLIRA})`,
      isSortable: true,
      correspondingKey: "price",
    },
    { key: `${t("Discount")} (${TURKISHLIRA})`, isSortable: false },
    { key: t("Taken to Fair"), isSortable: false },
    { key: t("Sold"), isSortable: false },
    { key: t("Remaining"), isSortable: true, correspondingKey: "remaining" },
  ];
  const rowKeys = [
    { key: "name" },
    {
      key: "menuPrice",
      node: (row: FairProductRow) =>
        row.menuPrice === undefined ? "-" : formatPrice(row.menuPrice),
    },
    { key: "price", node: (row: FairProductRow) => formatPrice(row.price) },
    { key: "discount" },
    { key: "taken" },
    { key: "sold" },
    { key: "remaining" },
  ];

  const filters = [
    {
      label: t("Only in Stock"),
      isUpperSide: true,
      node: (
        <SwitchButton
          checked={isOnlyInStock}
          onChange={() => setIsOnlyInStock(!isOnlyInStock)}
        />
      ),
    },
    {
      isUpperSide: true,
      isDisabled: isFinished,
      node: (
        <GenericButton
          variant="danger"
          size="sm"
          isLoading={isFinishing}
          onClick={() => setIsFinishDialogOpen(true)}
        >
          {t("Finish Fair")}
        </GenericButton>
      ),
    },
  ];
  const addButton = {
    name: t("Add Products"),
    className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500 ",
    onClick: () => setIsAddModalOpen(true),
  };

  return (
    <div className="w-[95%] mx-auto my-4">
      <GenericTable
        rows={rows}
        columns={columns}
        rowKeys={rowKeys}
        filters={filters}
        addButton={isFinished ? undefined : addButton}
        title={t("Products")}
        isActionsActive={false}
        isPdf
      />
      {isAddModalOpen && (
        <AddFairItemsModal
          fairId={fair._id}
          close={() => setIsAddModalOpen(false)}
        />
      )}
      <ConfirmationDialog
        isOpen={isFinishDialogOpen}
        close={() => setIsFinishDialogOpen(false)}
        confirm={() => {
          finishFair(fair._id);
          setIsFinishDialogOpen(false);
        }}
        title={t("Finish Fair")}
        text={t("FinishFairMessage")}
      />
    </div>
  );
};

export default FairProductsTab;
