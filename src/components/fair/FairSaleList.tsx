import { addDays, format } from "date-fns";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { HiOutlineTrash } from "react-icons/hi2";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import { toast } from "react-toastify";
import { useDataContext } from "../../context/Data.context";
import { useDateContext } from "../../context/Date.context";
import { useGeneralContext } from "../../context/General.context";
import { useLocationContext } from "../../context/Location.context";
import { useOrderContext } from "../../context/Order.context";
import { useStableGroups } from "../../hooks/useStableGroups";
import {
  Order,
  OrderStatus,
  Table,
  TableStatus,
  TableTypes,
  TURKISHLIRA,
} from "../../types";
import { useGetTodayOrders } from "../../utils/api/order/order";
import { useGetTodayCollections } from "../../utils/api/order/orderCollection";
import { useGetTables, useTableMutations } from "../../utils/api/table";
import { formatDate, isToday, parseDate } from "../../utils/dateUtil";
import { getSaleSummary } from "../../utils/fairSale";
import { formatPrice } from "../../utils/formatPrice";
import { NO_ITEMS, tableIdOf } from "../../utils/tableGroups";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import { DateInput } from "../common/DateInput2";
import OrderPaymentModal from "../orders/orderPayment/OrderPaymentModal";
import GenericTable from "../panelComponents/Tables/GenericTable";
import OrderListForPanelTab from "../tables/OrderListForPanelTab";
import FairSaleForm from "./FairSaleForm";

type FairSaleRow = {
  _id: number;
  name: string;
  products: string;
  total: string;
  status: string;
  isPaid: boolean;
  collapsible: {
    collapsibleColumns: never[];
    collapsibleRows: { _id: number }[];
    collapsibleRowKeys: {
      key: string;
      node: (row: { _id: number }) => JSX.Element;
    }[];
  };
};

const FairSaleList = () => {
  const { t } = useTranslation();
  const { menuItems = [] } = useDataContext();
  const { selectedDate, setSelectedDate } = useDateContext();
  const { selectedLocationId } = useLocationContext();
  const { setExpandedRows } = useGeneralContext();
  const { resetOrderContext, setOrderCreateBulk, setSelectedNewOrders } =
    useOrderContext();
  const { createTable, deleteTable } = useTableMutations();
  const ordersBySale = useStableGroups(useGetTodayOrders(), tableIdOf);
  const collectionsBySale = useStableGroups(
    useGetTodayCollections(),
    tableIdOf
  );
  const sales = useGetTables().filter(
    (table) => table.status !== TableStatus.CANCELLED
  );
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [paymentSaleId, setPaymentSaleId] = useState<number | null>(null);
  const [saleIdToDelete, setSaleIdToDelete] = useState<number | null>(null);

  // Tablo açık satırı sırasıyla tutar; yeni satış gelince başka satışa kaymasın.
  useEffect(() => {
    setExpandedRows({});
  }, [sales.length]);

  const hasActiveOrders = (saleId: number) =>
    ordersBySale
      .get(saleId)
      ?.some((order) => order.status !== OrderStatus.CANCELLED) ?? false;

  // Sunucu cevabı gelmemiş satışın numarası yoktur, en yeni satış odur.
  const rows: FairSaleRow[] = [...sales]
    .sort((a, b) => (b._id ?? Infinity) - (a._id ?? Infinity))
    .map((sale) => {
      const { products, total } = getSaleSummary(
        ordersBySale.get(sale._id) ?? NO_ITEMS,
        menuItems
      );
      return {
        _id: sale._id,
        name: sale.name,
        products,
        total: `${formatPrice(total)} ${TURKISHLIRA}`,
        status: sale.finishHour ? t("Paid Sale") : t("Payment Pending"),
        isPaid: !!sale.finishHour,
        collapsible: {
          collapsibleColumns: [],
          collapsibleRows:
            sale._id && !sale.finishHour && hasActiveOrders(sale._id)
              ? [{ _id: sale._id }]
              : [],
          collapsibleRowKeys: [
            {
              key: "_id",
              node: (row) => (
                <OrderListForPanelTab
                  tableId={row._id}
                  tableOrdersProp={ordersBySale.get(row._id) ?? NO_ITEMS}
                  orderStatus={[OrderStatus.AUTOSERVED]}
                />
              ),
            },
          ],
        },
      };
    });

  const changeDate = (days: number) =>
    setSelectedDate(formatDate(addDays(parseDate(selectedDate), days)));

  const createSale = (orders: Partial<Order>[]) => {
    const now = new Date();
    setIsFormOpen(false);
    // Kayıt başarısız olursa ürünler formda durur.
    setOrderCreateBulk(orders);
    createTable(
      {
        tableDto: {
          name: format(now, "dd.MM.yyyy HH:mm"),
          date: formatDate(now),
          location: selectedLocationId,
          playerCount: 0,
          startHour: format(now, "HH:mm"),
          gameplays: [],
          type: TableTypes.TAKEOUT,
        },
        orders,
      },
      {
        // Aynı hesabı iki kişi kullanabilir: herkes kendi satışının ödemesini görür.
        onSuccess: (sale: Table) => {
          setOrderCreateBulk([]);
          setSelectedNewOrders([]);
          setPaymentSaleId(sale._id);
        },
      }
    );
  };

  const askToDelete = (saleId: number) => {
    if (hasActiveOrders(saleId)) {
      toast.error(t("Cancel the orders of this sale first"));
      return;
    }
    setSaleIdToDelete(saleId);
  };

  const columns = [
    { key: t("Date"), isSortable: false },
    { key: t("Products"), isSortable: false },
    { key: t("Total"), isSortable: false },
    { key: t("Status"), isSortable: false },
    { key: t("Actions"), isSortable: false },
  ];
  const rowKeys = [
    { key: "name", className: "min-w-32 pr-1" },
    { key: "products", className: "min-w-40 pr-1" },
    { key: "total", className: "min-w-24 pr-1" },
    {
      key: "status",
      node: (row: FairSaleRow) => (
        <p
          className={`min-w-28 font-medium ${
            row.isPaid ? "text-green-600" : "text-orange-500"
          }`}
        >
          {row.status}
        </p>
      ),
    },
  ];
  const actions = [
    {
      name: t("Payment"),
      isButton: true,
      buttonClassName: "whitespace-nowrap",
      isDisabled: (row: FairSaleRow) => !row._id,
      onClick: (row: FairSaleRow) => setPaymentSaleId(row._id),
    },
    {
      name: t("Delete"),
      icon: <HiOutlineTrash />,
      className: "text-red-500 cursor-pointer text-2xl",
      isDisabled: (row: FairSaleRow) => !row._id || row.isPaid,
      onClick: (row: FairSaleRow) => askToDelete(row._id),
    },
  ];
  const addButton = {
    name: t("Enter Order"),
    className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500 ",
    isDisabled: !isToday(selectedDate ?? ""),
    onClick: () => setIsFormOpen(true),
  };

  return (
    <div className="w-[95%] mx-auto my-6 flex flex-col gap-4">
      <div className="flex flex-row items-center text-3xl">
        <IoIosArrowBack
          className="text-xl cursor-pointer"
          onClick={() => changeDate(-1)}
        />
        <DateInput date={parseDate(selectedDate)} setDate={setSelectedDate} />
        <IoIosArrowForward
          className="text-xl cursor-pointer"
          onClick={() => changeDate(1)}
        />
      </div>
      <GenericTable
        rows={rows}
        columns={columns}
        rowKeys={rowKeys}
        actions={actions}
        isActionsActive={true}
        isCollapsible={true}
        addButton={addButton}
        title={t("Fair Sales")}
      />
      {isFormOpen && (
        <FairSaleForm
          close={() => setIsFormOpen(false)}
          onSubmit={createSale}
        />
      )}
      {paymentSaleId && sales.some((sale) => sale._id === paymentSaleId) && (
        <OrderPaymentModal
          tableId={paymentSaleId}
          tables={sales}
          isAddOrderActive={false}
          close={() => {
            setExpandedRows({});
            resetOrderContext();
            setPaymentSaleId(null);
          }}
          tableCollectionsProp={
            collectionsBySale.get(paymentSaleId) ?? NO_ITEMS
          }
        />
      )}
      <ConfirmationDialog
        isOpen={saleIdToDelete !== null}
        close={() => setSaleIdToDelete(null)}
        confirm={() => {
          if (saleIdToDelete !== null) deleteTable(saleIdToDelete);
          setSaleIdToDelete(null);
        }}
        title={t("Delete Sale")}
        text={t("This sale will be deleted. Are you sure?")}
      />
    </div>
  );
};

export default FairSaleList;
