import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { useDataContext } from "../../context/Data.context";
import { useGeneralContext } from "../../context/General.context";
import { useOrderContext } from "../../context/Order.context";
import { useOrderTaker } from "../../hooks/useOrderTaker";
import { Fair, Order, OrderDiscountStatus, TURKISHLIRA } from "../../types";
import { useGetAccountStocks } from "../../utils/api/account/stock";
import { useGetMemberships } from "../../utils/api/membership";
import { formatDate } from "../../utils/dateUtil";
import {
  buildFairOrder,
  FairOrderForm,
  getSellableStock,
} from "../../utils/fairSale";
import { getItem, menuItemHasDecrementStock } from "../../utils/getItem";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import OrderTakeawayPanel from "../tables/OrderTakeawayPanel";

const MEMBERDISCOUNTID = 8;

const initialOrderForm: FairOrderForm = {
  item: 0,
  quantity: 0,
  discount: undefined,
  discountNote: "",
  note: "",
};

type Props = {
  fair: Fair;
  close: () => void;
  onSubmit: (orders: Partial<Order>[]) => void;
};

// Tables sayfasındaki Gel Al formunun fuar hali: fuarın ürünleri, fiyatı ve stoğu.
const FairSaleForm = ({ fair, close, onSubmit }: Props) => {
  const { t } = useTranslation();
  const {
    menuItems = [],
    categories = [],
    discounts = [],
    orderNotes = [],
    user,
  } = useDataContext();
  const stocks = useGetAccountStocks();
  const memberships = useGetMemberships();
  const { setIsTabInputScreenOpen } = useGeneralContext();
  const {
    orderCreateBulk,
    setOrderCreateBulk,
    selectedNewOrders,
    setSelectedNewOrders,
  } = useOrderContext();
  const { isCounterUser, orderTakerInputs, orderTakerFormKeys } =
    useOrderTaker();
  const [orderForm, setOrderForm] = useState(initialOrderForm);

  const selectedItem = getItem(orderForm.item, menuItems);
  const selectedCategory = getItem(selectedItem?.category, categories);
  const selectedDiscount = getItem(orderForm.discount, discounts);
  const isMemberDiscount = orderForm.discount === MEMBERDISCOUNTID;

  const productOptions = fair.items.flatMap(({ item, price }) => {
    const menuItem = getItem(item, menuItems);
    if (!menuItem) return [];
    const remaining = getSellableStock(menuItem, stocks, fair.location._id);
    return {
      value: item,
      label: `${menuItem.name} (${price}${TURKISHLIRA}, ${t(
        "Remaining"
      )}: ${remaining})`,
      imageUrl: menuItem.imageUrl,
    };
  });

  const inputs = [
    ...orderTakerInputs,
    {
      type: InputTypes.TAB,
      formKey: "item",
      options: productOptions,
      invalidateKeys: [
        { key: "discount", defaultValue: undefined },
        { key: "discountNote", defaultValue: "" },
      ],
      placeholder: t("Product"),
      required: true,
      isTopFlexRow: true,
    },
    {
      type: InputTypes.NUMBER,
      formKey: "quantity",
      placeholder: t("Quantity"),
      minNumber: 0,
      required: true,
      isNumberButtonsActive: true,
      isOnClearActive: false,
      isTopFlexRow: true,
    },
    {
      type: InputTypes.TAB,
      formKey: "discount",
      options: discounts
        .filter(
          (discount) =>
            discount.isStoreOrder &&
            discount.status !== OrderDiscountStatus.DELETED &&
            selectedCategory?.discounts?.includes(discount._id)
        )
        .map((discount) => ({ value: discount._id, label: discount.name })),
      invalidateKeys: [{ key: "discountNote", defaultValue: "" }],
      placeholder: t("Discount"),
      isAutoFill: false,
      required: false,
      isTopFlexRow: true,
    },
    {
      type: InputTypes.TEXT,
      formKey: "discountNote",
      label: t("Discount Note"),
      placeholder:
        selectedDiscount?.note || t("What is the reason for the discount?"),
      required: !isMemberDiscount && !!selectedDiscount?.isNoteRequired,
      isDisabled: isMemberDiscount || !selectedDiscount?.isNoteRequired,
    },
    {
      type: InputTypes.SELECT,
      formKey: "discountNote",
      label: t("Discount Note"),
      placeholder: selectedDiscount?.note,
      options: memberships
        ?.filter((membership) => membership.endDate >= formatDate(new Date()))
        ?.map((membership) => ({
          value: membership.name,
          label: membership.name,
        })),
      isMultiple: true,
      required: isMemberDiscount,
      isDisabled: !isMemberDiscount,
      isOnClearActive: true,
    },
    {
      type: InputTypes.TEXTAREA,
      formKey: "note",
      label: t("Note"),
      placeholder: t("Note"),
      required: false,
      options: orderNotes
        .filter(
          (note) =>
            note?.items?.includes(Number(orderForm.item)) ||
            (selectedItem &&
              note?.categories?.includes(Number(selectedItem.category)))
        )
        .map((note) => ({ value: note.note, label: note.note })),
    },
  ];
  const formKeys = [
    ...orderTakerFormKeys,
    { key: "item", type: FormKeyTypeEnum.STRING },
    { key: "quantity", type: FormKeyTypeEnum.NUMBER },
    { key: "discount", type: FormKeyTypeEnum.NUMBER },
    { key: "discountNote", type: FormKeyTypeEnum.STRING },
    { key: "note", type: FormKeyTypeEnum.STRING },
  ];

  const getFormOrders = () =>
    user && selectedItem
      ? [
          buildFairOrder(
            orderForm,
            fair,
            selectedCategory,
            user._id,
            new Date()
          ),
        ]
      : [];

  return (
    <GenericAddEditPanel<FairOrderForm>
      isOpen={true}
      close={() => {
        setOrderCreateBulk([]);
        setSelectedNewOrders([]);
        setIsTabInputScreenOpen(false);
        close();
      }}
      inputs={inputs}
      formKeys={formKeys}
      stickyFooterButtons={true}
      submitItem={() => undefined}
      setForm={setOrderForm}
      isCreateCloseActive={false}
      optionalCreateButtonActive={orderCreateBulk.length > 0}
      allowOptionalSubmitForActivityTable={isCounterUser}
      constantValues={{ quantity: 1 }}
      onOpenTriggerTabInputFormKey="item"
      buttonName={t("Payment")}
      cancelButtonLabel="Close"
      anotherPanelTopClassName="h-full sm:h-auto flex flex-col   sm:grid grid-cols-1 md:grid-cols-2  w-[98%] md:w-[90%] md:h-[90%] overflow-scroll no-scrollbar sm:overflow-visible  "
      anotherPanel={<OrderTakeawayPanel />}
      isConfirmationDialogRequired={() =>
        !!selectedItem &&
        menuItemHasDecrementStock(selectedItem) &&
        getSellableStock(selectedItem, stocks, fair.location._id) <
          orderForm.quantity
      }
      confirmationDialogHeader={t("Stock Quantity Warning")}
      confirmationDialogText={t(
        "Stock Quantity is not enough. Do you want to continue?"
      )}
      additionalButtons={[
        {
          label: "Add",
          isInputRequirementCheck: true,
          isInputNeedToBeReset: true,
          preservedKeys: ["createdBy"],
          onClick: () => {
            setOrderCreateBulk([...orderCreateBulk, ...getFormOrders()]);
            setSelectedNewOrders([
              ...selectedNewOrders,
              orderCreateBulk.length,
            ]);
            setOrderForm(initialOrderForm);
          },
        },
      ]}
      submitFunction={() => {
        const orders = [...orderCreateBulk, ...getFormOrders()];
        if (orders.length === 0) {
          toast.error(t("Please add a product"));
          return;
        }
        setIsTabInputScreenOpen(false);
        onSubmit(orders);
      }}
      generalClassName=" md:rounded-l-none shadow-none overflow-scroll  no-scrollbar  "
      topClassName="flex flex-col gap-2  "
    />
  );
};

export default FairSaleForm;
