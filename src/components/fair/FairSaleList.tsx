import { format } from "date-fns";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiMinusCircle } from "react-icons/fi";
import { GoPlusCircle } from "react-icons/go";
import { HiOutlineTrash } from "react-icons/hi2";
import { toast } from "react-toastify";
import { useDataContext } from "../../context/Data.context";
import { useGeneralContext } from "../../context/General.context";
import { useOrderContext } from "../../context/Order.context";
import { useUserContext } from "../../context/User.context";
import { useQuantityUpdateQueue } from "../../hooks/useQuantityUpdateQueue";
import { useStableGroups } from "../../hooks/useStableGroups";
import {
  Fair,
  FairStatus,
  FormElementsState,
  Order,
  OrderCollectionStatus,
  OrderStatus,
  Table,
  TableStatus,
  TableTypes,
  TURKISHLIRA,
} from "../../types";
import { useGetAccountPaymentMethods } from "../../utils/api/account/paymentMethod";
import { useGetFairCollections, useGetFairOrders } from "../../utils/api/fair";
import {
  useOrderMutations,
  useUpdateOrderForCancelMutation,
} from "../../utils/api/order/order";
import { useTableMutations } from "../../utils/api/table";
import { formatDate } from "../../utils/dateUtil";
import { getOrderAmount, isSoldOrder } from "../../utils/fairSale";
import { formatPrice } from "../../utils/formatPrice";
import { getItem } from "../../utils/getItem";
import { formatQuantity } from "../../utils/quantity";
import { NO_ITEMS, tableIdOf } from "../../utils/tableGroups";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import { QuickDateRangeFilter } from "../common/QuickDateRangeFilter";
import OrderPaymentModal from "../orders/orderPayment/OrderPaymentModal";
import SwitchButton from "../panelComponents/common/SwitchButton";
import { InputTypes } from "../panelComponents/shared/types";
import GenericTable from "../panelComponents/Tables/GenericTable";
import FairSaleForm from "./FairSaleForm";

type SaleLine = {
  order: Order;
  product: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  note: string;
};

type FairSaleRow = {
  _id: number;
  name: string;
  products: string;
  productNames: string;
  total: string;
  paymentMethods: string;
  status: string;
  isPaid: boolean;
  collapsible: {
    collapsibleHeader: string;
    collapsibleColumns: { key: string; isSortable: boolean }[];
    collapsibleRows: SaleLine[];
    collapsibleRowKeys: { key: string }[];
  };
};

const initialFilters: FormElementsState = {
  item: "",
  paymentMethod: "",
  after: "",
  before: "",
};

const toLira = (amount: number) => `${formatPrice(amount)} ${TURKISHLIRA}`;

const FairSaleList = ({ fair }: { fair: Fair }) => {
  const { t } = useTranslation();
  const isFinished = fair.status === FairStatus.FINISHED;
  const { menuItems = [] } = useDataContext();
  const { user } = useUserContext();
  const { setExpandedRows } = useGeneralContext();
  const { resetOrderContext, setOrderCreateBulk, setSelectedNewOrders } =
    useOrderContext();
  const { createTable, deleteTable } = useTableMutations();
  const { updateOrder } = useOrderMutations();
  const { mutate: cancelOrder, isPending: isCancelling } =
    useUpdateOrderForCancelMutation();
  const orders = useGetFairOrders(fair.location._id);
  const { getQuantityBase, queueQuantityUpdate } = useQuantityUpdateQueue(
    orders,
    updateOrder
  );
  const ordersBySale = useStableGroups(orders, tableIdOf);
  const collectionsBySale = useStableGroups(
    useGetFairCollections(fair.location._id),
    tableIdOf
  );
  const paymentMethods = useGetAccountPaymentMethods().filter(
    (method) => !method.isOnlineOrder
  );
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [paymentSaleId, setPaymentSaleId] = useState<number | null>(null);
  const [saleIdToDelete, setSaleIdToDelete] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filterFormElements, setFilterFormElements] = useState(initialFilters);

  // Her satışın siparişi vardır; satışın kendisi siparişin masasından okunur
  const sales = Array.from(ordersBySale.values())
    .map((saleOrders) => saleOrders[0].table as Table)
    .filter((sale) => sale.status !== TableStatus.CANCELLED)
    .sort((a, b) => b._id - a._id);
  const ordersOf = (saleId: number) =>
    (ordersBySale.get(saleId) ?? NO_ITEMS).filter(isSoldOrder);
  const paymentMethodsOf = (saleId: number) =>
    Array.from(
      new Set(
        (collectionsBySale.get(saleId) ?? NO_ITEMS)
          .filter(({ status }) => status === OrderCollectionStatus.PAID)
          .map(({ paymentMethod }) => paymentMethod)
      )
    );

  const { item, paymentMethod, after, before } = filterFormElements;
  const visibleSales = sales.filter(
    (sale) =>
      (!item || ordersOf(sale._id).some((order) => order.item === item)) &&
      (!paymentMethod || paymentMethodsOf(sale._id).includes(paymentMethod)) &&
      (!after || sale.date >= after) &&
      (!before || sale.date <= before)
  );

  // Tablo açık satırı sırasıyla tutar; liste değişince başka satışa kaymasın,
  // bütün ürünleri iptal edilen satış da boş açık kalmasın.
  const openableRows = visibleSales
    .map((sale) => ordersOf(sale._id).length > 0 && sale._id)
    .join();
  useEffect(() => {
    setExpandedRows({});
  }, [openableRows]);

  const rows: FairSaleRow[] = visibleSales.map((sale) => {
    const lines = ordersOf(sale._id).map((order) => {
      const current = { ...order, quantity: getQuantityBase(order).quantity };
      return {
        order: current,
        product: getItem(order.item, menuItems)?.name ?? "",
        quantity: formatQuantity(current.quantity),
        unitPrice: toLira(order.unitPrice),
        amount: toLira(getOrderAmount(current)),
        note: [order.note, order.discountNote]
          .flat()
          .filter(Boolean)
          .join(", "),
      };
    });
    return {
      _id: sale._id,
      name: sale.name,
      products: `${lines.length} ${t("items")}`,
      productNames: lines.map((line) => line.product).join(", "),
      total: toLira(
        lines.reduce((total, line) => total + getOrderAmount(line.order), 0)
      ),
      paymentMethods:
        paymentMethodsOf(sale._id)
          .map((id) => t(getItem(id, paymentMethods)?.name ?? id))
          .join(", ") || "-",
      status: sale.finishHour ? t("Paid Sale") : t("Payment Pending"),
      isPaid: !!sale.finishHour,
      collapsible: {
        collapsibleHeader: t("Products"),
        collapsibleColumns: [
          { key: t("Product"), isSortable: false },
          { key: t("Quantity"), isSortable: false },
          { key: t("Unit Price"), isSortable: false },
          { key: t("Total"), isSortable: false },
          { key: t("Note"), isSortable: false },
          { key: "", isSortable: false },
        ],
        collapsibleRows: lines,
        collapsibleRowKeys: [
          { key: "product" },
          { key: "quantity" },
          { key: "unitPrice" },
          { key: "amount" },
          { key: "note" },
        ],
      },
    };
  });

  const createSale = (newOrders: Partial<Order>[]) => {
    // Form açıkken fuar bitirilmiş olabilir
    if (isFinished) {
      toast.error(t("Fair finished"));
      return;
    }
    const now = new Date();
    setIsFormOpen(false);
    // Kayıt başarısız olursa ürünler formda durur.
    setOrderCreateBulk(newOrders);
    createTable(
      {
        tableDto: {
          name: format(now, "dd.MM.yyyy HH:mm"),
          date: formatDate(now),
          location: fair.location._id,
          playerCount: 0,
          startHour: format(now, "HH:mm"),
          gameplays: [],
          type: TableTypes.TAKEOUT,
        },
        orders: newOrders,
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
    if (ordersOf(saleId).length > 0) {
      toast.error(t("Cancel the orders of this sale first"));
      return;
    }
    setSaleIdToDelete(saleId);
  };

  const changeQuantity = ({ order }: SaleLine, change: 1 | -1) => {
    if (change === -1 && order.quantity <= 1) {
      toast.error(t("Order quantity cannot be less than 1"));
      return;
    }
    if (change === 1 && order.discount) {
      toast.error(t("Discounted orders cannot be increased."));
      return;
    }
    queueQuantityUpdate(order._id, {
      quantity: order.quantity + change,
      paidQuantity: order.paidQuantity,
    });
  };

  const columns = [
    { key: t("Date"), isSortable: false },
    { key: t("Products"), isSortable: false },
    { key: t("Total"), isSortable: false },
    { key: t("Payment Method"), isSortable: false },
    { key: t("Status"), isSortable: false },
    { key: t("Actions"), isSortable: false },
  ];
  const rowKeys = [
    { key: "name", className: "min-w-32 pr-1" },
    { key: "products", className: "min-w-20 pr-1" },
    { key: "total", className: "min-w-24 pr-1" },
    { key: "paymentMethods", className: "min-w-28 pr-1" },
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
      onClick: (row: FairSaleRow) => setPaymentSaleId(row._id),
    },
    {
      name: t("Delete"),
      icon: <HiOutlineTrash />,
      className: "text-red-500 cursor-pointer text-2xl",
      isDisabled: (row: FairSaleRow) => row.isPaid,
      onClick: (row: FairSaleRow) => askToDelete(row._id),
    },
  ];
  // Ödemesi alınan ürün değiştirilemez; biten fuarda iptal edilen ürünün stoğu
  // da kapanmış lokasyonda kalırdı
  const isLineLocked = (row: FairSaleRow & SaleLine) =>
    isFinished || row.isPaid || row.order.paidQuantity > 0;
  const collapsibleActions = [
    {
      name: t("Decrease"),
      icon: <FiMinusCircle />,
      className: "text-red-500 cursor-pointer text-xl",
      isDisabled: isLineLocked,
      onClick: (row: SaleLine) => changeQuantity(row, -1),
    },
    {
      name: t("Increase"),
      icon: <GoPlusCircle />,
      className: "text-green-500 cursor-pointer text-xl",
      isDisabled: isLineLocked,
      onClick: (row: SaleLine) => changeQuantity(row, 1),
    },
    {
      name: t("Cancel"),
      icon: <HiOutlineTrash />,
      className: "text-red-500 cursor-pointer text-xl",
      isDisabled: isLineLocked,
      onClick: ({ order }: SaleLine) => {
        if (!user || isCancelling) return;
        cancelOrder({
          id: order._id,
          updates: {
            status: OrderStatus.CANCELLED,
            cancelledAt: new Date(),
            cancelledBy: user._id,
          },
          tableId: tableIdOf(order),
        });
      },
    },
  ];
  const addButton = {
    name: t("Enter Order"),
    className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500 ",
    onClick: () => setIsFormOpen(true),
  };

  const soldItemIds = Array.from(
    new Set(orders.filter(isSoldOrder).map((order) => order.item))
  );
  const filterPanel = {
    isFilterPanelActive: showFilters,
    inputs: [
      {
        type: InputTypes.SELECT,
        formKey: "item",
        label: t("Product"),
        options: soldItemIds.map((id) => ({
          value: id,
          label: getItem(id, menuItems)?.name ?? "",
        })),
        placeholder: t("Product"),
        required: false,
      },
      {
        type: InputTypes.SELECT,
        formKey: "paymentMethod",
        label: t("Payment Method"),
        options: paymentMethods.map((method) => ({
          value: method._id,
          label: t(method.name),
        })),
        placeholder: t("Payment Method"),
        required: false,
      },
      {
        type: InputTypes.DATE,
        formKey: "after",
        label: t("Start Date"),
        placeholder: t("Start Date"),
        required: false,
        isDatePicker: true,
      },
      {
        type: InputTypes.DATE,
        formKey: "before",
        label: t("End Date"),
        placeholder: t("End Date"),
        required: false,
        isDatePicker: true,
      },
    ],
    formElements: filterFormElements,
    setFormElements: setFilterFormElements,
    closeFilters: () => setShowFilters(false),
  };
  const filters = [
    {
      isUpperSide: true,
      node: (
        <QuickDateRangeFilter
          startDate={after}
          endDate={before}
          onChange={(start: string, end: string) =>
            setFilterFormElements({
              ...filterFormElements,
              after: start,
              before: end,
            })
          }
        />
      ),
    },
    {
      label: t("Show Filters"),
      isUpperSide: true,
      node: (
        <SwitchButton
          checked={showFilters}
          onChange={() => setShowFilters(!showFilters)}
        />
      ),
    },
  ];

  return (
    <div className="w-[95%] mx-auto my-4">
      <GenericTable
        rows={rows}
        columns={columns}
        rowKeys={rowKeys}
        searchRowKeys={[...rowKeys, { key: "productNames" }]}
        actions={actions}
        collapsibleActions={collapsibleActions}
        isActionsActive={true}
        isCollapsible={true}
        filters={filters}
        filterPanel={filterPanel}
        addButton={isFinished ? undefined : addButton}
        title={t("Fair Sales")}
      />
      {isFormOpen && (
        <FairSaleForm
          fair={fair}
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
