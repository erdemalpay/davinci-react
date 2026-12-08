import { useIsMutating } from "@tanstack/react-query";
import { format } from "date-fns";
import { debounce } from "lodash";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaHistory } from "react-icons/fa";
import { FaChevronDown, FaChevronUp } from "react-icons/fa6";
import { HiOutlineTrash } from "react-icons/hi2";
import { toast } from "react-toastify";
import bankTransfer from "../../../assets/order/bank_transfer.png";
import cash from "../../../assets/order/cash.png";
import creditCard from "../../../assets/order/credit_card.png";
import { useLocationContext } from "../../../context/Location.context";
import { useOrderContext } from "../../../context/Order.context";
import {
  AccountPaymentMethod,
  Order,
  OrderCollection,
  OrderCollectionItem,
  OrderCollectionStatus,
  Table,
  TableTypes,
} from "../../../types";
import { useGetAccountPaymentMethods } from "../../../utils/api/account/paymentMethod";
import { useGetAllMenuItems } from "../../../utils/api/menu/menu-item";
import { useOrderCollectionMutations } from "../../../utils/api/order/orderCollection";
import { closeTable } from "../../../utils/api/table";
import { MinimalUser } from "../../../utils/api/user";
import { getItem } from "../../../utils/getItem";
import { isCollectableAmount } from "../../../utils/collectionAmount";
import { advanceSplitPayment } from "../../../utils/splitPayment";
import PointUserSelectionModal from "./PointUserSelectionModal";
import { formatQuantity, roundQuantity } from "../../../utils/quantity";

type Props = {
  tableOrders: Order[];
  collectionsTotalAmount: number;
  table: Table;
  givenDateOrders?: Order[];
  givenDateCollections?: OrderCollection[];
  user: MinimalUser;
  selectedActivityUser: string;
  allCollectionsTotalAmount: number;
  allTotalAmount: number;
  allTableOrders: Order[];
  isTableItemsPaid: boolean;
  totalMoneySpend: number;
  totalAmount: number;
  discountAmount: number;
  allTotalMoneySpend: number;
  allDiscountAmount: number;
  refundAmount: number;
  unpaidAmount: number;
};
const OrderPaymentTypes = ({
  tableOrders,
  collectionsTotalAmount,
  table,
  givenDateCollections,
  givenDateOrders,
  user,
  selectedActivityUser,
  allCollectionsTotalAmount,
  allTotalAmount,
  allTableOrders,
  isTableItemsPaid,
  totalMoneySpend,
  totalAmount,
  discountAmount,
  allTotalMoneySpend,
  allDiscountAmount,
  refundAmount,
  unpaidAmount,
}: Props) => {
  const { t } = useTranslation();
  const paymentTypes = useGetAccountPaymentMethods();
  const { selectedLocationId } = useLocationContext();
  const isMutating = useIsMutating();
  const paymentMethods = useGetAccountPaymentMethods();
  const items = useGetAllMenuItems();
  const { setIsCollectionModalOpen } = useOrderContext();
  const [componentKey, setComponentKey] = useState(0);
  const [expandedCollections, setExpandedCollections] = useState<number[]>([]);
  const [isPointModalOpen, setIsPointModalOpen] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<AccountPaymentMethod | null>(null);
  function getPaymentMethodName(paymentType: string) {
    return paymentMethods.find((method) => method?._id === paymentType);
  }
  const tableNotCancelledCollections = givenDateCollections?.filter(
    (collection) =>
      ((collection?.table as Table)?._id === table?._id ||
        collection?.table === table?._id) &&
      collection?.status !== OrderCollectionStatus.CANCELLED &&
      (selectedActivityUser === "" ||
        collection?.activityPlayer === selectedActivityUser)
  );

  const {
    paymentAmount,
    temporaryOrders,
    resetOrderContext,
    setPaymentAmount,
    splitPayment,
    setSplitPayment,
  } = useOrderContext();
  const paymentTypeImage = (paymentType: string) => {
    switch (paymentType) {
      case "cash":
        return cash;
      case "credit_card":
        return creditCard;
      case "bank_transfer":
        return bankTransfer;
      default:
        return cash;
    }
  };
  let collectionOrders =
    totalMoneySpend >= totalAmount - discountAmount
      ? tableOrders
          ?.filter((order) => order?.paidQuantity !== order?.quantity)
          ?.map((order) => {
            return {
              order: order?._id,
              paidQuantity: roundQuantity(
                order?.quantity - order?.paidQuantity
              ),
            };
          })
      : temporaryOrders?.map((order) => ({
          order: order?.order?._id,
          paidQuantity: order?.quantity,
        }));
  if (allTotalMoneySpend >= allTotalAmount - allDiscountAmount) {
    collectionOrders = allTableOrders
      ?.filter((order) => order?.paidQuantity !== order?.quantity)
      ?.map((order) => {
        return {
          order: order?._id,
          paidQuantity: roundQuantity(order?.quantity - order?.paidQuantity),
        };
      });
  }
  const { createOrderCollection, updateOrderCollection } =
    useOrderCollectionMutations(table?._id);

  const filteredPaymentTypes = paymentTypes?.filter((paymentType) =>
    table?.isOnlineSale
      ? paymentType?.isOnlineOrder
      : !paymentType?.isOnlineOrder
  );

  const handlePayment = (
    paymentMethod: AccountPaymentMethod,
    pointUser?: string,
    pointConsumer?: number,
    pointAmount?: number
  ) => {
    // Prepare new orders
    let newOrders: Order[] = [];
    if (
      temporaryOrders?.length !== 0 ||
      totalMoneySpend >= totalAmount - discountAmount
    ) {
      if (allTotalMoneySpend >= allTotalAmount - allDiscountAmount) {
        newOrders = allTableOrders?.map((order) => {
          return {
            ...order,
            paidQuantity: order?.quantity,
          };
        });
      } else if (totalMoneySpend >= totalAmount - discountAmount) {
        newOrders = tableOrders?.map((order) => {
          return {
            ...order,
            paidQuantity: order?.quantity,
          };
        });
      } else {
        newOrders = tableOrders?.map((order) => {
          const temporaryOrder = temporaryOrders?.find(
            (temporaryOrder) => temporaryOrder.order?._id === order?._id
          );
          if (!temporaryOrder) {
            return order;
          }
          return {
            ...order,
            paidQuantity: order?.paidQuantity + temporaryOrder.quantity,
          };
        });
      }
    }

    // Determine the actual amount to be paid
    const requiredAmount =
      Number(paymentAmount) - (refundAmount > 0 ? refundAmount : 0);
    const actualAmount = pointAmount ? pointAmount : requiredAmount;

    // If points are insufficient, send empty orders array and no newOrders
    const isPointsInsufficient = pointAmount && pointAmount < requiredAmount;
    const finalCollectionOrders = isPointsInsufficient ? [] : collectionOrders;
    const finalNewOrders = isPointsInsufficient ? [] : newOrders;

    // A negative amount means the payments on screen are out of date.
    if (
      !isCollectableAmount(actualAmount, finalCollectionOrders?.length ?? 0)
    ) {
      toast.error(
        t(
          "The amount to collect must be greater than 0. Refresh the page and try again."
        )
      );
      return;
    }

    const createdCollection = {
      table: table?._id,
      location: table?.type === TableTypes.ONLINE ? 4 : selectedLocationId,
      paymentMethod: paymentMethod?._id,
      amount: actualAmount,
      status: OrderCollectionStatus.PAID,
      orders: finalCollectionOrders,
      ...(finalNewOrders.length > 0 && { newOrders: finalNewOrders }),
      createdBy: user?._id,
      tableDate: table ? new Date(table?.date) : new Date(),
      activityPlayer: selectedActivityUser,
      ...(pointUser && { pointUser: pointUser }),
      ...(pointConsumer && { pointConsumer: pointConsumer }),
    };

    createOrderCollection(createdCollection);

    const totalMoney = collectionsTotalAmount + actualAmount;

    if (table && !table?.finishHour && table?.type === TableTypes.TAKEOUT) {
      if (totalMoney === totalAmount - discountAmount) {
        closeTable({
          id: table?._id,
          updates: { finishHour: format(new Date(), "HH:mm") },
        });
      }
    }
    resetOrderContext();
    // ürün seçilerek tahsilat alındıysa bölüşme sonlanır
    if (splitPayment && temporaryOrders?.length === 0) {
      const nextSplitPayment = advanceSplitPayment(
        splitPayment,
        unpaidAmount - actualAmount
      );
      if (nextSplitPayment) {
        setSplitPayment(nextSplitPayment.splitPayment);
        setPaymentAmount(nextSplitPayment.amount.toFixed(2));
      }
    }
  };

  const handlePointUserConfirm = (
    pointUser: string | undefined,
    pointConsumer: number | undefined,
    amount: number
  ) => {
    if (selectedPaymentMethod) {
      handlePayment(selectedPaymentMethod, pointUser, pointConsumer, amount);
      setSelectedPaymentMethod(null);
    }
  };

  useEffect(() => {
    setComponentKey((prev) => prev + 1);
  }, [items?.length]);
  return (
    <div
      key={componentKey}
      className="flex h-full min-h-0 flex-col border border-gray-200 rounded-md bg-white shadow-lg p-1 gap-4 __className_a182b8"
    >
      {/*main header part */}
      <div className="flex flex-row justify-between border-b border-gray-200 items-center pb-1 font-semibold px-2 py-1">
        <h1>{t("Payment Types")}</h1>
      </div>
      {/* payment types */}
      <div className="grid grid-cols-3 gap-2 h-[13rem] overflow-auto">
        {filteredPaymentTypes?.map((paymentType) => (
          <div
            key={paymentType?._id}
            onClick={debounce(
              () => {
                if (isMutating) {
                  return;
                }
                // all items are paid
                if (isTableItemsPaid) {
                  toast.error(t("There is no order to pay"));
                  return;
                }
                // if payment amount is empty
                if (
                  temporaryOrders?.length === 0 &&
                  (paymentAmount === "" || paymentAmount === "0")
                ) {
                  toast.error(
                    t("Please enter the amount or select order to pay")
                  );
                  return;
                }

                // Check if this is a point payment method
                if (paymentType?.isPointPayment) {
                  setSelectedPaymentMethod(paymentType);
                  setIsPointModalOpen(true);
                  return;
                }

                // Regular payment flow
                handlePayment(paymentType);
              },
              1000,
              { leading: true, trailing: false }
            )}
            className="max-h-24 flex flex-col justify-center items-center border border-gray-200 p-2 rounded-md cursor-pointer hover:bg-gray-100 gap-2"
          >
            <img
              className="w-12 h-12"
              src={paymentTypeImage(paymentType?._id)}
              alt={paymentType?.name}
            />
            <p className="font-medium text-center">{paymentType?.name}</p>
          </div>
        ))}
      </div>

      {/* Point User Selection Modal */}
      <PointUserSelectionModal
        isOpen={isPointModalOpen}
        close={() => {
          setIsPointModalOpen(false);
          setSelectedPaymentMethod(null);
        }}
        onConfirm={handlePointUserConfirm}
        requiredAmount={
          Number(paymentAmount) - (refundAmount > 0 ? refundAmount : 0)
        }
      />

      {/*collection history */}
      <div className="flex flex-row justify-between border-b border-gray-200 items-center pb-1  px-2 py-2 mt-4 ">
        <div className="flex flex-row gap-1 justify-center items-center">
          <FaHistory
            className="text-red-600 font-semibold cursor-pointer relative"
            onClick={() => {
              setIsCollectionModalOpen(true);
            }}
          />
          <p className="font-semibold">{t("Collection History")}</p>
        </div>
        <p className="text-sm font-semibold">
          {collectionsTotalAmount.toFixed(2) ?? "0.00"} ₺
        </p>
      </div>
      {/* collection summary */}
      <div className="flex flex-col  gap-1 overflow-auto">
        {tableNotCancelledCollections?.map((collection) => (
          <div
            key={collection?._id + "collection summary"}
            className="flex flex-col gap-1"
          >
            <div className="flex flex-row justify-between px-4 border-b text-sm font-medium pb-1">
              {/* left part */}
              <div className="flex flex-row gap-2 items-center">
                {collection?.orders?.length !== 0 && (
                  <div
                    onClick={() => {
                      setExpandedCollections((prev) =>
                        prev.includes(collection?._id)
                          ? prev.filter((id) => id !== collection?._id)
                          : [...prev, collection?._id]
                      );
                    }}
                    className="w-6 h-6 mx-auto p-1 cursor-pointer text-gray-500 hover:bg-gray-50 hover:rounded-full"
                  >
                    {expandedCollections.includes(collection?._id) ? (
                      <FaChevronUp />
                    ) : (
                      <FaChevronDown />
                    )}
                  </div>
                )}

                <div className="flex flex-row gap-2 justify-center items-center">
                  <p className="min-w-9">{collection?.amount.toFixed(2)} ₺</p>
                  <p>
                    {collection?.paymentMethod
                      ? getPaymentMethodName(collection?.paymentMethod)?.name ||
                        ""
                      : ""}
                  </p>
                  {collection?.activityPlayer && (
                    <p className="text-gray-600">
                      {"(" + collection?.activityPlayer + ")"}
                    </p>
                  )}
                </div>
              </div>

              {/* right part */}
              {!table?.finishHour && (
                <HiOutlineTrash
                  className="text-red-600 cursor-pointer text-lg"
                  onClick={debounce(() => {
                    if (isMutating) {
                      return;
                    }
                    let newOrders: Order[] = [];
                    if (
                      collection?.orders?.length &&
                      collection?.orders?.length > 0
                    ) {
                      newOrders = collection?.orders
                        ?.map((orderCollectionItem: OrderCollectionItem) => {
                          const order = givenDateOrders?.find(
                            (orderItem) =>
                              orderItem?._id === orderCollectionItem?.order
                          );
                          if (order !== undefined) {
                            return {
                              ...order,
                              paidQuantity:
                                order?.paidQuantity -
                                  orderCollectionItem?.paidQuantity <
                                1e-6
                                  ? 0
                                  : order?.paidQuantity -
                                    orderCollectionItem?.paidQuantity,
                            };
                          }
                          return null;
                        })
                        ?.filter((item): item is Order => item !== null);
                    }
                    if (
                      collection?.amount === totalMoneySpend &&
                      collection?.table
                    ) {
                      newOrders = tableOrders?.map((tableOrder) => {
                        return {
                          ...tableOrder,
                          paidQuantity: 0,
                        };
                      });
                    }
                    updateOrderCollection({
                      id: collection?._id,
                      updates: {
                        cancelledAt: new Date(),
                        cancelledBy: user?._id,
                        status: OrderCollectionStatus.CANCELLED,
                        ...(newOrders && { newOrders: newOrders }),
                        table: table?._id,
                      } as Partial<OrderCollection>,
                    });
                    resetOrderContext();
                  }, 250)}
                />
              )}
            </div>
            {/* expanded part */}
            {expandedCollections.includes(collection?._id) &&
              collection?.orders?.length !== 0 && (
                <div className="flex flex-col gap-1 px-4">
                  {collection?.orders?.map((orderCollectionItem) => {
                    const order = givenDateOrders?.find(
                      (orderItem) =>
                        orderItem?._id === orderCollectionItem?.order
                    );
                    if (!order) return null;
                    const item = getItem(order?.item, items);
                    return (
                      <div
                        key={
                          orderCollectionItem?.order + "order collection item"
                        }
                        className="flex flex-row justify-between items-center border-b border-gray-200 px-2 py-1"
                      >
                        <p className="text-sm">{item?.name}</p>
                        <p className="text-sm">
                          {formatQuantity(orderCollectionItem?.paidQuantity)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default OrderPaymentTypes;
