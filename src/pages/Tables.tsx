import { Tooltip } from "@material-tailwind/react";
import { format, subDays } from "date-fns";
import { isEqual } from "lodash";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaChevronDown, FaChevronUp } from "react-icons/fa";
import { GiBowlOfRice, GiHamburger } from "react-icons/gi";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import { useNavigate } from "react-router-dom";
import { ActiveButtonCallsList } from "../components/buttonCalls/ActiveButtonCallsList";
import { DateInput } from "../components/common/DateInput2";
import { GenericButton } from "../components/common/GenericButton";
import { Header } from "../components/header/Header";
import OrderPaymentModal from "../components/orders/orderPayment/OrderPaymentModal";
import GenericAddEditPanel from "../components/panelComponents/FormElements/GenericAddEditPanel";
import { H5 } from "../components/panelComponents/Typography";
import SwitchButton from "../components/panelComponents/common/SwitchButton";
import {
  FormKeyTypeEnum,
  InputTypes,
} from "../components/panelComponents/shared/types";
import { ActiveVisitList } from "../components/tables/ActiveVisitList";
import OrderListForPanel from "../components/tables/OrderListForPanel";
import OrderTakeawayPanel from "../components/tables/OrderTakeawayPanel";
import { PreviousVisitList } from "../components/tables/PreviousVisitList";
import ShiftList from "../components/tables/ShiftList";
import { TableCard } from "../components/tables/TableCard";
import { useDataContext } from "../context/Data.context";
import { useDateContext } from "../context/Date.context";
import { useGeneralContext } from "../context/General.context";
import { GameWhereaboutsModal } from "../components/tables/GameWhereaboutsModal";
import { useLocationContext } from "../context/Location.context";
import { useOrderContext } from "../context/Order.context";
import { useIsLgScreen } from "../hooks/useMediaQuery";
import { useOrderTaker } from "../hooks/useOrderTaker";
import { useStableGroups } from "../hooks/useStableGroups";
import { Routes } from "../navigation/constants";
import {
  MenuItem,
  Order,
  OrderDiscountStatus,
  OrderStatus,
  ReservationStatusEnum,
  StockHistoryStatusEnum,
  TURKISHLIRA,
  Table,
  TableStatus,
  TableTypes,
  User,
} from "../types";
import { useGetAccountProducts } from "../utils/api/account/product";
import {
  ConsumptStockPayload,
  useConsumptStockMutation,
  useGetAccountStocks,
} from "../utils/api/account/stock";
import { useGetBreaksByDate } from "../utils/api/break";
import { useGetCafeActivitys } from "../utils/api/cafeActivity";
import { useGetGameplayTimesByDate } from "../utils/api/gameplaytime";
import {
  useGetInventoryLinkableGames,
  useGetInventoryLocations,
} from "../utils/api/inventory";
import { useGetAllLocations } from "../utils/api/location";
import { useGetMemberships } from "../utils/api/membership";
import { useGetActiveCustomerPopups } from "../utils/api/menu/customer-popup";
import { useGetMiddlemanByDate } from "../utils/api/middleman";
import {
  useCreateMultipleOrderMutation,
  useGetTodayOrders,
  useOrderMutations,
} from "../utils/api/order/order";
import { useGetTodayCollections } from "../utils/api/order/orderCollection";
import { useGetReservations } from "../utils/api/reservations";
import {
  getOpenTableDates,
  useGetTables,
  useTableMutations,
} from "../utils/api/table";
import { MinimalUser } from "../utils/api/user";
import {
  formatDate,
  isFutureDate,
  isToday,
  parseDate,
} from "../utils/dateUtil";
import {
  getItem,
  getMenuItemSubText,
  menuItemHasDecrementStock,
} from "../utils/getItem";
import {
  getActiveLocations,
  getOrderStockLocations,
} from "../utils/locationVisibility";
import { getOrderLocation } from "../utils/orderLocation";
import { getComingReservedTableNames } from "../utils/reservedTables";
import { sortTable } from "../utils/sort";
import { NO_ITEMS, tableIdOf } from "../utils/tableGroups";

type ConsumptionForm = {
  product?: string;
  quantity?: number;
  location?: number | string;
  addToInventory?: boolean;
  inventoryLocation?: number;
  inventoryShortCode?: string;
};

const Tables = () => {
  const { t } = useTranslation();
  const [isCreateTableDialogOpen, setIsCreateTableDialogOpen] = useState(false);
  const { setSelectedDate, selectedDate } = useDateContext();
  const {
    menuItems,
    categories,
    games,
    kitchens,
    discounts,
    stockLocations,
    storeLocations,
    orderNotes,
    users,
    user,
    visits = [],
  } = useDataContext();
  const todayOrders = useGetTodayOrders();
  const todayCollections = useGetTodayCollections();
  const products = useGetAccountProducts();
  const memberships = useGetMemberships();
  const stocks = useGetAccountStocks();
  const isLgScreen = useIsLgScreen();
  // Each table card gets its own orders; a card re-renders only when they
  // change.
  const tableCollectionsMap = useStableGroups(todayCollections, tableIdOf);
  const [tableOrderPaymentTableId, setTableOrderPaymentTableId] = useState<
    number | null
  >(null);
  const reservations = useGetReservations();
  const cafeActivities = useGetCafeActivitys();
  const [isTableOrderPaymentModalOpen, setIsTableOrderPaymentModalOpen] =
    useState(false);
  const { resetOrderContext } = useOrderContext();
  const {
    setExpandedRows,
    showAllOrders,
    setShowAllOrders,
    showServedOrders,
    setShowServedOrders,
    showAllTables,
    setShowAllTables,
    showAllGameplays,
    setShowAllGameplays,
  } = useGeneralContext();
  const [isTakeAwayPaymentModalOpen, setIsTakeAwayPaymentModalOpen] =
    useState(false);
  const [isTakeAwayOrderModalOpen, setIsTakeAwayOrderModalOpen] =
    useState(false);

  const [isConsumptModalOpen, setIsConsumptModalOpen] = useState(false);
  const [isLossProductModalOpen, setIsLossProductModalOpen] = useState(false);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);
  const [isAutoPrintEnabled, setIsAutoPrintEnabled] = useState(
    () => localStorage.getItem("davinci_auto_print") !== "false"
  );
  const { selectedLocationId } = useLocationContext();
  const [isGameWhereaboutsOpen, setIsGameWhereaboutsOpen] = useState(false);
  const { isCounterUser, orderTakerInputs, orderTakerFormKeys } =
    useOrderTaker();
  const todayActivePopups = useGetActiveCustomerPopups(
    selectedLocationId
  ).filter((popup) => !popup.buttonUrl);
  const [openTableDates, setOpenTableDates] = useState<string[]>([]);

  const handleCalendarMonthChange = async (month: Date) => {
    if (!selectedLocationId) return;
    const year = month.getFullYear();
    const m = String(month.getMonth() + 1).padStart(2, "0");
    const lastDay = new Date(year, month.getMonth() + 1, 0).getDate();
    const dateFrom = `${year}-${m}-01`;
    const dateTo = `${year}-${m}-${String(lastDay).padStart(2, "0")}`;
    try {
      const dates = await getOpenTableDates(
        selectedLocationId,
        dateFrom,
        dateTo
      );
      setOpenTableDates(dates);
    } catch (error) {
      console.error("Failed to fetch open table dates:", error);
    }
  };

  useEffect(() => {
    if (!selectedLocationId || !selectedDate) return;
    handleCalendarMonthChange(parseDate(selectedDate));
  }, [selectedLocationId, selectedDate]);

  // Time tracker for icon animation after 2 minutes
  const [currentTime, setCurrentTime] = useState(Date.now());
  const { setIsTabInputScreenOpen } = useGeneralContext();

  // Check if there are any CONFIRMATIONREQ orders that need time tracking
  const hasConfirmationReqOrders = useMemo(() => {
    if (!todayOrders || !menuItems || !categories || !kitchens) return false;

    return todayOrders.some((order) => {
      if (order.status !== OrderStatus.CONFIRMATIONREQ) return false;

      const menuItem = menuItems.find((item) => item._id === order.item);
      if (!menuItem) return false;

      const category = categories.find((cat) => cat._id === menuItem.category);
      if (!category) return false;

      const kitchen = kitchens.find((k) => k._id === category.kitchen);
      if (!kitchen) return false;

      return kitchen.isConfirmationRequired === true;
    });
  }, [todayOrders, menuItems, categories, kitchens]);
  const { mutate: consumptStock } = useConsumptStockMutation();
  const { createTable } = useTableMutations();
  const allLocations = useGetAllLocations();
  const navigate = useNavigate();
  const { createOrder } = useOrderMutations();
  const { mutate: createMultipleOrder } = useCreateMultipleOrderMutation();

  // Get breaks for the selected date, only if selectedDate exists
  const todayBreaks = useGetBreaksByDate(
    selectedDate || formatDate(new Date())
  );

  // Get active gameplay times for today
  const activeGameplayTimes = useGetGameplayTimesByDate(
    selectedDate || formatDate(new Date())
  );

  // Get active middlemen for today
  const activeMiddlemen = useGetMiddlemanByDate(
    selectedDate || formatDate(new Date())
  );

  const comingReservedTableNames = useMemo(
    () => getComingReservedTableNames(reservations, selectedLocationId),
    [reservations, selectedLocationId]
  );

  const inactiveCategories = useMemo(() => {
    return categories?.filter((category) => !category.active) || [];
  }, [categories]);
  const inactiveCategoriesWithKitchens = useMemo(() => {
    if (!kitchens) return [];
    return (
      inactiveCategories?.filter(
        (category) =>
          category.kitchen &&
          kitchens.some(
            (k) =>
              k._id === category.kitchen &&
              k?.selectedUsers &&
              k?.selectedUsers?.length > 0
          )
      ) || []
    );
  }, [inactiveCategories, kitchens]);
  const inactiveCategoriesIds = useMemo(() => {
    return inactiveCategories.map((c) => c._id);
  }, [inactiveCategories]);
  const {
    orderCreateBulk,
    setOrderCreateBulk,
    takeawayTableId,
    setTakeawayTableId,
    setSelectedNewOrders,
    selectedNewOrders,
  } = useOrderContext();
  const tables = useGetTables()
    .filter((table) => !table?.isOnlineSale)
    .filter((table) => table?.status !== TableStatus.CANCELLED);

  const initialOrderForm = {
    item: 0,
    quantity: 0,
    note: "",
    category: "",
    discount: undefined,
    discountNote: "",
    isOnlinePrice: false,
    stockLocation: selectedLocationId,
  };
  const [tableForm, setTableForm] = useState({
    name: "",
    startHour: format(new Date(), "HH:mm"),
    playerCount: 2,
    location: selectedLocationId,
    type: TableTypes.NORMAL,
    isAutoEntryAdded: false,
    isOnlineSale: false,
    tables: [],
  });
  const tableTypeOptions = Object.values(TableTypes)
    .filter((value) => [TableTypes.ACTIVITY, TableTypes.NORMAL].includes(value))
    .map((value) => ({
      value,
      label: t(value.charAt(0).toUpperCase() + value.slice(1)),
    }));
  const menuItemStockQuantity = useCallback(
    (item: MenuItem, location: number) => {
      if (item?.itemProduction && item.itemProduction.length > 0) {
        const minItemProductionStock = item.itemProduction.map((production) => {
          const stock = stocks?.find((stock) => {
            return (
              stock.product === production.product &&
              stock.location === location
            );
          });
          return stock?.quantity ?? 0;
        });
        return Math.min(...minItemProductionStock);
      } else if (item?.matchedProduct) {
        const stock = stocks?.find((stock) => {
          return (
            stock.product === item.matchedProduct && stock.location === location
          );
        });
        return stock?.quantity ?? 0;
      }
      return 0;
    },
    [stocks]
  );
  const [orderForm, setOrderForm] = useState(initialOrderForm);
  const [consumptForm, setConsumptForm] = useState<ConsumptionForm>({
    product: undefined,
    quantity: 1,
    location: selectedLocationId,
  });
  const inventoryLinkableGames = useGetInventoryLinkableGames();
  const inventoryLocations = useGetInventoryLocations();
  const consumptionGame = consumptForm.product
    ? inventoryLinkableGames.find(
        (game) => game.product === consumptForm.product
      )
    : undefined;
  const isAddingConsumptionToInventory =
    !!consumptionGame && !!consumptForm.addToInventory;
  const needsConsumptionShortCode =
    isAddingConsumptionToInventory && !consumptionGame?.shortCode;
  const consumptInputs = [
    {
      type: InputTypes.TAB,
      formKey: "product",
      label: t("Product"),
      options: products?.map((product) => {
        const matchedItem = menuItems?.find(
          (item) => item.matchedProduct === product._id
        );
        return {
          value: product._id,
          label: product.name,
          keywords: [matchedItem?.sku ?? "", matchedItem?.barcode ?? ""],
        };
      }),
      placeholder: t("Product"),
      required: true,
      isTopFlexRow: true,
      invalidateKeys: [
        { key: "addToInventory", defaultValue: false },
        { key: "inventoryShortCode", defaultValue: "" },
      ],
    },
    {
      type: InputTypes.NUMBER,
      formKey: "quantity",
      label: t("Quantity"),
      placeholder: t("Quantity"),
      minNumber: 0,
      required: true,
      isNumberButtonsActive: true,
      isOnClearActive: false,
    },
    {
      type: InputTypes.SELECT,
      formKey: "location",
      label: t("Location"),
      options: getActiveLocations(allLocations).map((input) => {
        const stockQuantity =
          stocks?.find(
            (stock) =>
              stock.product === consumptForm.product &&
              stock.location === input._id
          )?.quantity ?? 0;
        return {
          value: input._id,
          label: input.name + ` (${t("Stock")}: ${stockQuantity})`,
        };
      }),
      isTopFlexRow: true,
      required: true,
    },
    {
      type: InputTypes.CHECKBOX,
      formKey: "addToInventory",
      label: t("Add to inventory"),
      placeholder: t("Add to inventory"),
      required: false,
      isDisabled: !consumptionGame,
    },
    {
      type: InputTypes.SELECT,
      formKey: "inventoryLocation",
      label: t("Inventory Location"),
      options: inventoryLocations
        .filter((location) => location.active)
        .map((location) => ({ value: location._id, label: location.name })),
      placeholder: t("Inventory Location"),
      required: isAddingConsumptionToInventory,
      isDisabled: !isAddingConsumptionToInventory,
    },
    {
      type: InputTypes.TEXT,
      formKey: "inventoryShortCode",
      label: t("Game short code"),
      placeholder: t("Game short code"),
      required: needsConsumptionShortCode,
      isDisabled: !needsConsumptionShortCode,
    },
  ];

  const consumptFormKeys = [
    { key: "product", type: FormKeyTypeEnum.STRING },
    { key: "quantity", type: FormKeyTypeEnum.NUMBER },
    { key: "location", type: FormKeyTypeEnum.NUMBER },
    { key: "addToInventory", type: FormKeyTypeEnum.BOOLEAN },
    { key: "inventoryLocation", type: FormKeyTypeEnum.NUMBER },
    { key: "inventoryShortCode", type: FormKeyTypeEnum.STRING },
  ];
  const menuItemOptions = useMemo(() => {
    if (!menuItems) {
      return [];
    }

    return menuItems
      .filter((menuItem) => {
        if (
          orderForm.category &&
          menuItem.category !== Number(orderForm.category)
        ) {
          return false;
        }

        if (inactiveCategoriesIds.includes(menuItem.category)) {
          return false;
        }

        if (!menuItem?.locations?.includes(selectedLocationId)) {
          return false;
        }

        const category = categories
          ? getItem(menuItem.category, categories)
          : undefined;
        if (category?.isLimitedTime && menuItem.endDate) {
          const today = new Date();
          const endDate = new Date(menuItem.endDate);
          if (today > endDate) {
            return false;
          }
        }

        return true;
      })
      .map((menuItem) => {
        const category = categories
          ? getItem(menuItem.category, categories)
          : undefined;
        const subText = getMenuItemSubText(menuItem, category, menuItems);

        return {
          value: menuItem?._id,
          label:
            menuItem?.name +
            " (" +
            (orderForm.isOnlinePrice && menuItem?.onlinePrice
              ? menuItem.onlinePrice
              : menuItem.price) +
            TURKISHLIRA +
            ")",
          imageUrl: menuItem?.imageUrl,
          keywords: [
            menuItem?.name,
            ...(menuItem?.sku ? [menuItem.sku] : []),
            ...(menuItem?.barcode ? [menuItem.barcode] : []),
            category?.name || "",
          ],
          triggerExtraModal: menuItem?.suggestedDiscount ? true : false,
          subText,
        };
      });
  }, [
    menuItems,
    orderForm.category,
    orderForm.isOnlinePrice,
    inactiveCategoriesIds,
    selectedLocationId,
    categories,
  ]);
  const [isAddOrderModalOpen, setIsAddOrderModalOpen] = useState(false);
  const [selectedTableIdForOrder, setSelectedTableIdForOrder] = useState<
    number | null
  >(null);

  const selectedTable = useMemo(() => {
    return tables.find((t) => t._id === selectedTableIdForOrder);
  }, [tables, selectedTableIdForOrder]);

  const pressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const highlightTimerRef = useRef<number | null>(null);
  const [highlightedTableTargetId, setHighlightedTableTargetId] = useState<
    string | null
  >(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const makePressHandlers = (tableId: number, targetId: string) => {
    const LONG_MS = 600;

    const clear = () => {
      if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    };

    const start = () => {
      longPressFiredRef.current = false;
      clear();
      pressTimerRef.current = window.setTimeout(() => {
        longPressFiredRef.current = true;
        setSelectedTableIdForOrder(tableId);
        setIsAddOrderModalOpen(true);
      }, LONG_MS);
    };

    const end = () => {
      clear();
      if (!longPressFiredRef.current) {
        // If targetId is for mobile (table-{id}) but screen is lg or larger,
        // use desktop ID (table-large-{id}) instead
        const screenWidth = window.innerWidth;
        const lgBreakpoint = 1024; // Tailwind's lg breakpoint
        let finalTargetId = targetId;

        if (
          targetId.startsWith("table-") &&
          !targetId.startsWith("table-large-") &&
          screenWidth >= lgBreakpoint
        ) {
          finalTargetId = targetId.replace("table-", "table-large-");
        }

        scrollToSection(finalTargetId);
      }
    };

    return {
      onMouseDown: start,
      onMouseUp: end,
      onMouseLeave: clear,
      onTouchStart: start,
      onTouchEnd: (e: React.TouchEvent) => {
        if (longPressFiredRef.current && e.cancelable) e.preventDefault();
        end();
      },
      onTouchCancel: clear,
    };
  };

  const MEMBERDISCOUNTID = 8;
  const memberDiscount = useMemo(() => {
    return discounts?.find((discount) => discount._id === MEMBERDISCOUNTID);
  }, [discounts]);

  const filteredDiscounts = useMemo(() => {
    if (!discounts) return [];
    return discounts.filter(
      (discount) =>
        discount?.status !== OrderDiscountStatus.DELETED &&
        (selectedTable?.isOnlineSale
          ? discount?.isOnlineOrder
          : discount?.isStoreOrder)
    );
  }, [discounts, selectedTable?.isOnlineSale]);

  const orderInputs = [
    {
      type: InputTypes.TAB,
      formKey: "category",
      options: categories
        ?.filter((category) => {
          return (
            category.active && category?.locations?.includes(selectedLocationId)
          );
        })
        ?.sort((a, b) => a.orderCategoryOrder - b.orderCategoryOrder)
        ?.map((category) => {
          return {
            value: category._id,
            label: category.name,
            imageUrl: category?.imageUrl,
          };
        }),
      isSortDisabled: true,
      invalidateKeys: [
        { key: "item", defaultValue: 0 },
        { key: "discount", defaultValue: undefined },
        { key: "discountNote", defaultValue: "" },
        { key: "isOnlinePrice", defaultValue: false },
        { key: "stockLocation", defaultValue: selectedLocationId },
      ],
      placeholder: t("Category"),
      required: false,
      isDisabled: !user?.settings?.orderCategoryOn,
      triggerTabOpenOnChangeFor: "item",
      handleTriggerTabOptions: (value: any) => {
        if (!menuItems) {
          return [];
        }

        return menuItems
          .filter((menuItem) => {
            if (
              !menuItem.additionalCategories?.includes(value) &&
              menuItem.category !== value
            ) {
              return false;
            }

            if (inactiveCategoriesIds.includes(menuItem.category)) {
              return false;
            }

            if (!menuItem?.locations?.includes(selectedLocationId)) {
              return false;
            }

            const category = categories
              ? getItem(menuItem.category, categories)
              : undefined;
            if (category?.isLimitedTime && menuItem.endDate) {
              const today = new Date();
              const endDate = new Date(menuItem.endDate);
              if (today > endDate) {
                return false;
              }
            }

            return true;
          })
          .map((menuItem) => {
            const category = categories
              ? getItem(menuItem.category, categories)
              : undefined;
            const subText = getMenuItemSubText(menuItem, category, menuItems);

            return {
              value: menuItem?._id,
              label: menuItem?.name + " (" + menuItem.price + TURKISHLIRA + ")",
              imageUrl: menuItem?.imageUrl,
              subText,
            };
          });
      },
      isTopFlexRow: true,
    },
    {
      type: InputTypes.TAB,
      formKey: "item",
      options: menuItemOptions?.map((option) => {
        return {
          value: option.value,
          label: option.label,
          imageUrl: option?.imageUrl,
          keywords: option?.keywords,
          subText: option?.subText,
          triggerExtraModal: option?.triggerExtraModal,
        };
      }),
      invalidateKeys: [
        { key: "discount", defaultValue: undefined },
        { key: "discountNote", defaultValue: "" },
        { key: "isOnlinePrice", defaultValue: false },
      ],
      placeholder: t("Product"),
      required: orderCreateBulk.length > 0 ? false : true,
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
    },
    {
      type: InputTypes.TAB,
      formKey: "discount",
      options:
        orderForm?.item && filteredDiscounts
          ? filteredDiscounts
              .filter((discount) => {
                const menuItem = menuItems?.find(
                  (item) => item._id === orderForm.item
                );
                return categories
                  ? getItem(
                      menuItem?.category,
                      categories
                    )?.discounts?.includes(discount._id)
                  : false;
              })
              ?.map((option) => {
                return {
                  value: option?._id,
                  label: option?.name,
                };
              })
          : [],
      suggestedOption:
        orderForm?.item && menuItems
          ? getItem(orderForm.item, menuItems)?.suggestedDiscount?.length
            ? getItem(orderForm.item, menuItems)?.suggestedDiscount?.map(
                (discountId: number) => ({
                  value: discountId as any,
                  label:
                    filteredDiscounts?.find(
                      (discount) => discount._id === discountId
                    )?.name || "",
                })
              )
            : []
          : [],
      invalidateKeys: [{ key: "discountNote", defaultValue: "" }],
      placeholder: t("Discount"),
      isAutoFill: false,
      required: false,
      isDisabled: isLossProductModalOpen || isConsumptModalOpen,
      isTopFlexRow: true,
    },
    {
      type: InputTypes.TEXT,
      formKey: "discountNote",
      label: t("Discount Note"),
      placeholder:
        orderForm?.discount &&
        discounts?.find((discount) => discount._id === orderForm.discount)?.note
          ? discounts?.find((discount) => discount._id === orderForm.discount)
              ?.note
          : t("What is the reason for the discount?"),
      required:
        (orderForm?.discount &&
          orderForm?.discount !== MEMBERDISCOUNTID &&
          discounts?.find((discount) => discount._id === orderForm.discount)
            ?.isNoteRequired) ??
        false,
      isDisabled:
        (orderForm?.discount === MEMBERDISCOUNTID ||
          (orderForm?.discount &&
            !discounts?.find((discount) => discount._id === orderForm.discount)
              ?.isNoteRequired)) ??
        true,
    },

    {
      type: InputTypes.SELECT,
      formKey: "discountNote",
      label: t("Discount Note"),
      placeholder: memberDiscount?.note,
      options: memberships
        ?.filter((membership) => membership.endDate >= formatDate(new Date()))
        ?.map((membership) => ({
          value: membership.name,
          label: membership.name,
        })),
      isMultiple: true,
      required: orderForm?.discount === MEMBERDISCOUNTID,
      isDisabled: orderForm?.discount !== MEMBERDISCOUNTID,
      isOnClearActive: true,
    },
    {
      type: InputTypes.SELECT,
      formKey: "stockLocation",
      options: getOrderStockLocations(
        stockLocations,
        orderForm?.stockLocation
      ).map((input) => {
        const menuItem = menuItems
          ? getItem(orderForm?.item, menuItems)
          : undefined;
        const stockQuantity = menuItem
          ? menuItemStockQuantity(menuItem, input._id)
          : null;
        return {
          value: input._id,
          label:
            input.name +
            (menuItem?.itemProduction && menuItem.itemProduction.length > 0
              ? ` (${t("Stock")}: ${stockQuantity})`
              : ""),
        };
      }),
      placeholder: t("Stock Location"),
      required:
        (menuItems
          ? getItem(orderForm?.item, menuItems)?.itemProduction?.length ?? 0
          : 0) > 0,
      isDisabled: !(
        (menuItems
          ? getItem(orderForm?.item, menuItems)?.itemProduction?.length ?? 0
          : 0) > 0
      ),
    },
    {
      type: InputTypes.TEXTAREA,
      formKey: "note",
      label: t("Note"),
      placeholder: t("Note"),
      required: false,
      options:
        orderNotes
          ?.filter((note) => {
            const foundItem = menuItems
              ? getItem(orderForm.item, menuItems)
              : undefined;
            return (
              note?.categories?.includes(Number(orderForm?.category)) ||
              note?.items?.includes(Number(orderForm?.item)) ||
              (foundItem &&
                note?.categories?.includes(Number(foundItem?.category)))
            );
          })
          ?.map((note) => ({
            value: note.note,
            label: note.note,
          })) ?? [],
    },
    {
      type: InputTypes.SELECT,
      formKey: "activityTableName",
      label: t("Table"),
      options: selectedTable?.tables?.map((tableName) => {
        return {
          value: tableName,
          label: tableName,
        };
      }),
      placeholder: t("Table"),
      required: selectedTable?.type === TableTypes.ACTIVITY,
      isDisabled: selectedTable?.type !== TableTypes.ACTIVITY,
    },
    {
      type: InputTypes.TEXT,
      formKey: "activityPlayer",
      label: t("Player Number"),
      placeholder: t("Player Number"),
      required: selectedTable?.type === TableTypes.ACTIVITY,
      isDisabled: selectedTable?.type !== TableTypes.ACTIVITY,
      isOnClearActive: true,
    },
  ];
  const orderFormKeys = [
    { key: "category", type: FormKeyTypeEnum.STRING },
    { key: "item", type: FormKeyTypeEnum.STRING },
    { key: "quantity", type: FormKeyTypeEnum.NUMBER },
    { key: "stockLocation", type: FormKeyTypeEnum.NUMBER },
    { key: "note", type: FormKeyTypeEnum.STRING },
    { key: "activityTableName", type: FormKeyTypeEnum.STRING },
    { key: "activityPlayer", type: FormKeyTypeEnum.STRING },
  ];
  const isOnlinePrice = () => {
    if (!categories) return false;
    const menuItem = menuItems?.find((item) => item._id === orderForm.item);
    if (getItem(menuItem?.category, categories)?.isOnlineOrder) {
      return true;
    }
    return false;
  };

  const orderInputsForTakeAway = [
    ...orderTakerInputs,
    {
      type: InputTypes.TAB,
      formKey: "category",
      options: categories
        ?.filter((category) => {
          return (
            category.active && category?.locations?.includes(selectedLocationId)
          );
        })
        ?.sort((a, b) => a.orderCategoryOrder - b.orderCategoryOrder)
        ?.map((category) => {
          return {
            value: category._id,
            label: category.name,
            imageUrl: category?.imageUrl,
          };
        }),
      isSortDisabled: true,
      invalidateKeys: [
        { key: "item", defaultValue: 0 },
        { key: "discount", defaultValue: undefined },
        { key: "discountNote", defaultValue: "" },
        { key: "isOnlinePrice", defaultValue: false },
        { key: "stockLocation", defaultValue: selectedLocationId },
      ],
      placeholder: t("Category"),
      required: false,
      isDisabled: !user?.settings?.orderCategoryOn,
      triggerTabOpenOnChangeFor: "item",
      handleTriggerTabOptions: (value: any) => {
        if (!menuItems) {
          return [];
        }

        return menuItems
          .filter((menuItem) => {
            if (menuItem.category !== value) {
              return false;
            }

            if (inactiveCategoriesIds.includes(menuItem.category)) {
              return false;
            }

            if (!menuItem?.locations?.includes(selectedLocationId)) {
              return false;
            }

            const category = categories
              ? getItem(menuItem.category, categories)
              : undefined;
            if (category?.isLimitedTime && menuItem.endDate) {
              const today = new Date();
              const endDate = new Date(menuItem.endDate);
              if (today > endDate) {
                return false;
              }
            }

            return true;
          })
          .map((menuItem) => {
            return {
              value: menuItem?._id,
              label:
                menuItem?.name +
                " (" +
                (orderForm.isOnlinePrice && menuItem?.onlinePrice
                  ? menuItem.onlinePrice
                  : menuItem.price) +
                TURKISHLIRA +
                ")",
              imageUrl: menuItem?.imageUrl,
            };
          });
      },
      isTopFlexRow: true,
    },
    {
      type: InputTypes.TAB,
      formKey: "item",
      options: menuItemOptions,
      invalidateKeys: [
        { key: "discount", defaultValue: undefined },
        { key: "discountNote", defaultValue: "" },
        { key: "isOnlinePrice", defaultValue: false },
        { key: "stockLocation", defaultValue: selectedLocationId },
      ],
      // isExtraModalOpen: isExtraModalOpen,
      // setIsExtraModalOpen: setIsExtraModalOpen as any,
      // extraModal: (
      //   <SuggestedDiscountModal
      //     isOpen={isExtraModalOpen}
      //     items={menuItems}
      //     itemId={orderForm.item as number}
      //     closeModal={() => {
      //       setIsExtraModalOpen(false);
      //       setIsTabInputScreenOpen(false);
      //       setTabInputScreenOptions([]);
      //     }}
      //     orderForm={orderForm}
      //     setOrderForm={setOrderForm}
      //   />
      // ),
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
      options:
        orderForm?.item && discounts
          ? discounts
              .filter((discount) => {
                const menuItem = menuItems?.find(
                  (item) => item._id === orderForm.item
                );
                return categories
                  ? getItem(
                      menuItem?.category,
                      categories
                    )?.discounts?.includes(discount._id)
                  : false;
              })
              ?.map((option) => {
                return {
                  value: option?._id,
                  label: option?.name,
                };
              })
          : [],
      suggestedOption:
        orderForm?.item && menuItems
          ? getItem(orderForm.item, menuItems)?.suggestedDiscount?.length
            ? getItem(orderForm.item, menuItems)?.suggestedDiscount?.map(
                (discountId: number) => ({
                  value: discountId as any,
                  label:
                    discounts?.find((discount) => discount._id === discountId)
                      ?.name || "",
                })
              )
            : []
          : [],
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
        orderForm?.discount &&
        discounts?.find((discount) => discount._id === orderForm.discount)?.note
          ? discounts?.find((discount) => discount._id === orderForm.discount)
              ?.note
          : t("What is the reason for the discount?"),
      required:
        (orderForm?.discount &&
          orderForm?.discount !== MEMBERDISCOUNTID &&
          discounts?.find((discount) => discount._id === orderForm.discount)
            ?.isNoteRequired) ??
        false,
      isDisabled:
        (orderForm?.discount === MEMBERDISCOUNTID ||
          (orderForm?.discount &&
            !discounts?.find((discount) => discount._id === orderForm.discount)
              ?.isNoteRequired)) ??
        true,
    },
    {
      type: InputTypes.SELECT,
      formKey: "discountNote",
      label: t("Discount Note"),
      placeholder: memberDiscount?.note,
      options: memberships
        ?.filter((membership) => membership.endDate >= formatDate(new Date()))
        ?.map((membership) => ({
          value: membership.name,
          label: membership.name,
        })),
      isMultiple: true,
      required: orderForm?.discount === MEMBERDISCOUNTID,
      isDisabled: orderForm?.discount !== MEMBERDISCOUNTID,
      isOnClearActive: true,
    },
    {
      type: InputTypes.SELECT,
      formKey: "stockLocation",
      options: getOrderStockLocations(
        stockLocations,
        orderForm?.stockLocation
      ).map((input) => {
        const menuItem = menuItems
          ? getItem(orderForm.item, menuItems)
          : undefined;
        const foundProduct = products
          ? getItem(menuItem?.matchedProduct, products)
          : undefined;
        const stockQuantity = menuItem
          ? menuItemStockQuantity(menuItem, input._id)
          : null;
        const shelfInfo = foundProduct?.shelfInfo?.find(
          (shelf) => shelf.location === input._id
        );
        return {
          value: input._id,
          label:
            input.name +
            (menuItem?.itemProduction && menuItem.itemProduction.length > 0
              ? ` (${t("Stock")}: ${stockQuantity})`
              : "") +
            (shelfInfo?.shelf ? ` (${t("Shelf")}: ${shelfInfo?.shelf})` : ""),
        };
      }),
      placeholder: t("Stock Location"),
      required:
        (menuItems
          ? getItem(orderForm.item, menuItems)?.itemProduction?.length ?? 0
          : 0) > 0,
      isDisabled: !(
        (menuItems
          ? getItem(orderForm.item, menuItems)?.itemProduction?.length ?? 0
          : 0) > 0
      ),
    },
    {
      type: InputTypes.CHECKBOX,
      formKey: "isOnlinePrice",
      label: t("Online Price"),
      placeholder: t("Online Price"),
      required: isOnlinePrice(),
      isDisabled: !isOnlinePrice(),
      isTopFlexRow: true,
    },
    {
      type: InputTypes.TEXTAREA,
      formKey: "note",
      label: t("Note"),
      placeholder: t("Note"),
      required: false,
      options:
        orderNotes
          ?.filter((note) => {
            const foundItem = menuItems
              ? getItem(orderForm.item, menuItems)
              : undefined;
            return (
              note?.categories?.includes(Number(orderForm?.category)) ||
              note?.items?.includes(Number(orderForm?.item)) ||
              (foundItem &&
                note?.categories?.includes(Number(foundItem?.category)))
            );
          })
          ?.map((note) => ({
            value: note.note,
            label: note.note,
          })) ?? [],
    },
  ];
  const orderFormKeysForTakeAway = [
    ...orderTakerFormKeys,
    { key: "category", type: FormKeyTypeEnum.STRING },
    { key: "item", type: FormKeyTypeEnum.STRING },
    { key: "quantity", type: FormKeyTypeEnum.NUMBER },
    { key: "discount", type: FormKeyTypeEnum.NUMBER },
    { key: "discountNote", type: FormKeyTypeEnum.STRING },
    { key: "stockLocation", type: FormKeyTypeEnum.NUMBER },
    { key: "isOnlinePrice", type: FormKeyTypeEnum.BOOLEAN },
    { key: "note", type: FormKeyTypeEnum.STRING },
  ];
  tables.sort(sortTable);
  users?.sort((a: MinimalUser, b: MinimalUser) => {
    if (a.name > b.name) {
      return 1;
    } else if (a.name < b.name) {
      return -1;
    } else {
      return 0;
    }
  });
  visits?.sort((a, b) => {
    if (!users) return 0;
    const aUser = getItem(a.user, users);
    const bUser = getItem(b.user, users);
    const aUserRole = aUser?.role?.name as string;
    const bUserRole = bUser?.role?.name as string;
    if (aUserRole > bUserRole) {
      return 1;
    } else if (aUserRole < bUserRole) {
      return -1;
    } else if ((aUser?.name as string) > (bUser?.name as string)) {
      return 1;
    } else if ((aUser?.name as string) < (bUser?.name as string)) {
      return -1;
    } else {
      return 0;
    }
  });
  const defaultUser: User | undefined = users?.find(
    (user) => user._id === "dv"
  ) as User | undefined;
  const [mentors, setMentors] = useState<User[]>(
    defaultUser ? [defaultUser] : []
  );
  const activeTables = tables?.filter((table) => !table?.finishHour);
  const activeTableCount =
    (tables?.filter(
      (table) => !table?.finishHour && table.type === TableTypes.NORMAL
    ).length || 0) +
    (tables
      ?.filter(
        (table) => !table?.finishHour && table.type === TableTypes.ACTIVITY
      )
      .reduce((prev, curr) => {
        return Number(prev) + Number(curr.tables?.length || 0);
      }, 0) || 0);
  const waitingReservations = reservations?.filter(
    (reservation) => reservation.status === ReservationStatusEnum.WAITING
  )?.length;
  const comingReservations = reservations?.filter(
    (reservation) => reservation.status === ReservationStatusEnum.COMING
  )?.length;
  const emptyTableCount =
    (storeLocations
      ? getItem(selectedLocationId, storeLocations)?.tableCount ?? 0
      : 0) - activeTableCount;
  const totalTableCount =
    tables?.filter(
      (table) =>
        ![TableTypes.TAKEOUT, TableTypes.ONLINE]?.includes(
          table.type as TableTypes
        )
    )?.length ?? 0;

  const activeCustomerCount =
    activeTables?.reduce((prev: number, curr: Table) => {
      return Number(prev) + Number(curr.playerCount || 0);
    }, 0) || 0;
  const totalCustomerCount =
    tables?.reduce((prev: number, curr: Table) => {
      return Number(prev) + Number(curr.playerCount || 0);
    }, 0) || 0;
  const tableColumns: Table[][] = [[], [], [], []];
  (showAllTables ? tables : activeTables)?.forEach((table, index) => {
    tableColumns[index % 4].push(table);
  });
  useEffect(() => {
    const newMentors = defaultUser ? [defaultUser] : [];
    if (visits) {
      if (!users) return;

      // Helper: Check if user is on break
      const isUserOnBreak = (userId: string) => {
        if (!todayBreaks) return false;
        return todayBreaks.some(
          (breakItem) =>
            (typeof breakItem.user === "string"
              ? breakItem.user
              : breakItem.user._id) === userId &&
            breakItem.location === selectedLocationId &&
            !breakItem.finishHour
        );
      };

      // Helper: Check if user is in active gameplay time
      const isUserInGameplayTime = (userId: string) => {
        if (!activeGameplayTimes) return false;
        return activeGameplayTimes.some(
          (gameplayTime) =>
            (typeof gameplayTime.user === "string"
              ? gameplayTime.user
              : gameplayTime.user._id) === userId &&
            (typeof gameplayTime.location === "number"
              ? gameplayTime.location
              : gameplayTime.location._id) === selectedLocationId &&
            !gameplayTime.finishHour
        );
      };

      // Helper: Check if user is an active middleman
      const isUserMiddleman = (userId: string) => {
        if (!activeMiddlemen) return false;
        return activeMiddlemen.some(
          (m) =>
            (typeof m.user === "string" ? m.user : m.user._id) === userId &&
            m.location === selectedLocationId &&
            !m.finishHour
        );
      };

      users.forEach((listedUser) => {
        const user = listedUser as User;
        if (
          user.isVisitDisabled &&
          !newMentors.includes(user) &&
          !isUserOnBreak(user._id) &&
          !isUserInGameplayTime(user._id) &&
          !isUserMiddleman(user._id)
        ) {
          newMentors.push(user);
        }
      });

      visits.forEach((visit) => {
        const user = getItem(visit.user, users) as User;
        if (user && !visit?.finishHour && !newMentors.includes(user)) {
          // Filter out users who are on break, in gameplay time, or are middleman
          if (
            !isUserOnBreak(user._id) &&
            !isUserInGameplayTime(user._id) &&
            !isUserMiddleman(user._id)
          ) {
            newMentors.push(user);
          }
        }
      });
    }
    setMentors((mentors) => {
      if (isEqual(mentors, newMentors)) {
        return mentors;
      } else {
        return newMentors;
      }
    });
  }, [
    defaultUser,
    visits,
    todayBreaks,
    activeGameplayTimes,
    activeMiddlemen,
    selectedLocationId,
    users,
  ]);

  // Update time every 10 seconds for 2-minute icon animation check
  // Only run interval when there are CONFIRMATIONREQ orders to avoid unnecessary re-renders
  useEffect(() => {
    if (!hasConfirmationReqOrders) {
      // No confirmation required orders, no need to update time
      return;
    }

    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 10000); // 10 seconds

    return () => clearInterval(interval);
  }, [hasConfirmationReqOrders]);

  const handleDecrementDate = (prevDate: string) => {
    const date = parseDate(prevDate);
    const newDate = subDays(date, 1);
    setSelectedDate(formatDate(newDate));
  };

  const handleIncrementDate = (prevDate: string) => {
    const date = parseDate(prevDate);
    const newDate = new Date(date);
    newDate.setDate(date.getDate() + 1);
    setSelectedDate(formatDate(newDate));
  };

  const tableOrdersMap = useStableGroups(todayOrders, tableIdOf);

  const isConfirmationRequiredOrder = useCallback(
    (order: Order) => {
      if (!menuItems || !categories || !kitchens) return false;

      const menuItem = menuItems.find((item) => item._id === order.item);
      if (!menuItem) return false;

      const category = categories.find((cat) => cat._id === menuItem.category);
      if (!category) return false;

      const kitchen = kitchens.find((k) => k._id === category.kitchen);
      if (!kitchen) return false;

      return kitchen.isConfirmationRequired === true;
    },
    [menuItems, categories, kitchens]
  );

  const getKitchenIcon = useCallback(
    (order: Order) => {
      if (!menuItems || !categories || !kitchens) return null;

      const menuItem = menuItems.find((item) => item._id === order.item);
      if (!menuItem) return null;

      const category = categories.find((cat) => cat._id === menuItem.category);
      if (!category) return null;

      const kitchen = kitchens.find((k) => k._id === category.kitchen);
      if (!kitchen) return null;

      const kitchenName = kitchen.name.toLowerCase();

      // Check if 2 minutes have passed
      const waitTime = currentTime - new Date(order.createdAt).getTime();
      const isOverTwoMinutes = waitTime > 120000; // 2 minutes

      const animationClass = isOverTwoMinutes ? "animate-bounce" : "";

      if (kitchenName.includes("farm") || kitchenName.includes("burger")) {
        return (
          <GiHamburger className={`inline-block ml-2 ${animationClass}`} />
        );
      }

      if (kitchenName.includes("kovada") || kitchenName.includes("pilav")) {
        return (
          <GiBowlOfRice className={`inline-block ml-2 ${animationClass}`} />
        );
      }

      return null;
    },
    [menuItems, categories, kitchens, currentTime]
  );

  const handleOrderObject = () => {
    if (!menuItems || !categories) return null;
    const selectedMenuItem = getItem(orderForm?.item, menuItems);
    const selectedMenuItemCategory = getItem(
      selectedMenuItem?.category,
      categories
    );
    const selectedItemKitchen = kitchens
      ? getItem(selectedMenuItemCategory?.kitchen, kitchens)
      : undefined;
    const isOrderConfirmationRequired =
      selectedItemKitchen?.isConfirmationRequired;
    if (
      user &&
      selectedMenuItem &&
      (selectedMenuItemCategory?.isAutoServed || selectedMenuItem?.isAutoServed)
    ) {
      return {
        ...orderForm,
        createdAt: new Date(),
        location: selectedLocationId,
        unitPrice: orderForm?.isOnlinePrice
          ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
          : selectedMenuItem.price,
        paidQuantity: 0,
        deliveredAt: new Date(),
        deliveredBy: user?._id,
        status: OrderStatus.AUTOSERVED,
        kitchen: selectedMenuItemCategory?.kitchen,
        stockLocation: orderForm?.stockLocation ?? selectedLocationId,
      };
    }
    if (user && selectedMenuItem && selectedMenuItem?.isAutoPrepared) {
      return {
        ...orderForm,
        createdAt: new Date(),
        location: selectedLocationId,
        unitPrice: orderForm?.isOnlinePrice
          ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
          : selectedMenuItem.price,
        paidQuantity: 0,
        status: OrderStatus.READYTOSERVE,
        kitchen: selectedMenuItemCategory?.kitchen,
        stockLocation: orderForm?.stockLocation ?? selectedLocationId,
      };
    }
    // Check if the menu item is not automatically served
    if (selectedMenuItem && !selectedMenuItemCategory?.isAutoServed) {
      return {
        ...orderForm,
        location: selectedLocationId,
        status: isOrderConfirmationRequired
          ? OrderStatus.CONFIRMATIONREQ
          : OrderStatus.PENDING,
        unitPrice: orderForm?.isOnlinePrice
          ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
          : selectedMenuItem.price,
        paidQuantity: 0,
        kitchen: selectedMenuItemCategory?.kitchen,
        stockLocation: orderForm?.stockLocation ?? selectedLocationId,
      };
    }
    return null;
  };
  const scrollToSection = (id: string, offset = 100) => {
    const element = document.getElementById(id);
    if (!element) return;

    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedTableTargetId(id);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedTableTargetId(null);
      highlightTimerRef.current = null;
    }, 4000);

    const elementPosition =
      element.getBoundingClientRect().top + window.pageYOffset;
    const offsetPosition = elementPosition - offset;

    window.scrollTo({
      top: offsetPosition,
      behavior: "smooth",
    });
  };

  const cafeInfos: {
    title: string;
    value: any;
    tooltip?: string;
  }[] = [
    {
      title: "Total Table",
      value: totalTableCount,
    },
    {
      title: "Total Customer",
      value: totalCustomerCount,
    },
    {
      title: "Empty Table",
      value: emptyTableCount,
    },

    {
      title: "Active Table",
      value: activeTableCount,
    },
    {
      title: "Active Customer",
      value: activeCustomerCount,
    },
    {
      title: "Reservations",
      value: `${waitingReservations} / ${comingReservations}`,
      tooltip: t("Waiting / Coming"),
    },
  ];

  const renderCafeInfos = (
    className: string,
    keyPrefix: string,
    alwaysShow = false
  ) => {
    if (
      !alwaysShow &&
      !(
        activeTableCount > 0 ||
        totalTableCount > 0 ||
        activeCustomerCount > 0 ||
        totalCustomerCount > 0
      )
    ) {
      return null;
    }

    return (
      <div
        className={`border w-fit min-w-fit border-gray-400 rounded-md ${className}`}
      >
        <div className="grid grid-cols-3 grid-rows-2 divide-x divide-y divide-gray-200">
          {cafeInfos.map((info, index) =>
            info?.tooltip ? (
              <Tooltip
                key={`${keyPrefix}-${index}`}
                content={info.tooltip}
                placement="top"
                className="!z-[999999999999999999999]"
              >
                <div className="flex flex-col items-center justify-center p-2 min-w-fit">
                  <h4 className="text-center text-[14px]">{t(info.title)}</h4>
                  <p className="font-thin">{info.value}</p>
                </div>
              </Tooltip>
            ) : (
              <div
                key={`${keyPrefix}-${index}`}
                className="flex flex-col items-center justify-center p-2 min-w-fit"
              >
                <h4 className="text-center text-[14px]">{t(info.title)}</h4>
                <p className="font-thin">{info.value}</p>
              </div>
            )
          )}
        </div>
      </div>
    );
  };

  //optimization for time based color
  const getColorByWaitTime = useCallback(
    (orders: Order[]) => {
      if (!orders || orders.length === 0) return null;

      const oldestOrder = orders.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )[0];

      const waitTime = currentTime - new Date(oldestOrder.createdAt).getTime();
      const isOverTwoMinutes = waitTime > 120000; // 2 minutes

      return isOverTwoMinutes ? "gradient-pulse-urgent" : "bg-purple-300";
    },
    [currentTime]
  );

  const bgColorForUpperButtons = useCallback(
    (table: Table, tableName?: string) => {
      const tableOrders = tableOrdersMap.get(table?._id) || [];

      const confirmationReqOrders = tableOrders.filter(
        (order) =>
          order.status === OrderStatus.CONFIRMATIONREQ &&
          isConfirmationRequiredOrder(order)
      );

      if (confirmationReqOrders.length > 0) {
        if (table.type === TableTypes.ACTIVITY && tableName) {
          const relevantOrders = confirmationReqOrders.filter(
            (order) =>
              !(order as Order)?.activityTableName ||
              (order as Order)?.activityTableName === tableName
          );

          if (relevantOrders.length > 0) {
            return getColorByWaitTime(relevantOrders);
          }
        } else {
          return getColorByWaitTime(confirmationReqOrders);
        }
      }

      if (table.type === TableTypes.ACTIVITY && tableName) {
        const ordersWithoutActivityTable = tableOrders?.some(
          (tableOrder) =>
            (tableOrder as Order)?.status === OrderStatus.READYTOSERVE &&
            !(tableOrder as Order)?.activityTableName
        );

        if (ordersWithoutActivityTable) {
          return "bg-orange-200";
        }

        const hasReadyToServeForTable = tableOrders?.some((tableOrder) => {
          const isReadyToServe =
            (tableOrder as Order)?.status === OrderStatus.READYTOSERVE;
          const matchesTableName =
            (tableOrder as Order)?.activityTableName === tableName;
          return isReadyToServe && matchesTableName;
        });

        return hasReadyToServeForTable ? "bg-orange-200" : "bg-red-300";
      } else if (table.type !== TableTypes.ACTIVITY) {
        return tableOrders?.some(
          (tableOrder) =>
            (tableOrder as Order)?.status === OrderStatus.READYTOSERVE
        )
          ? "bg-orange-200"
          : "bg-red-300";
      }

      return "bg-red-300";
    },
    [tableOrdersMap, isConfirmationRequiredOrder, getColorByWaitTime]
  );

  const getTableButtonProps = useCallback(
    (table: Table, tableName?: string) => {
      const buttonColor = bgColorForUpperButtons(table, tableName);
      const isPurpleOrGradient =
        buttonColor === "bg-purple-300" ||
        buttonColor === "gradient-pulse-urgent";
      const hoverClass = isPurpleOrGradient
        ? "hover:opacity-90"
        : "hover:bg-red-500";

      const tableOrders = tableOrdersMap.get(table?._id) || [];
      const confirmationOrder = tableOrders.find(
        (order) =>
          order.status === OrderStatus.CONFIRMATIONREQ &&
          isConfirmationRequiredOrder(order)
      );
      const kitchenIcon = confirmationOrder
        ? getKitchenIcon(confirmationOrder)
        : null;

      return { buttonColor, hoverClass, kitchenIcon };
    },
    [
      bgColorForUpperButtons,
      tableOrdersMap,
      isConfirmationRequiredOrder,
      getKitchenIcon,
    ]
  );

  const reservedTableClass = "bg-purple-400 text-white hover:bg-purple-500";

  const todayActiveActivities = useMemo(() => {
    if (!cafeActivities || !selectedDate || !selectedLocationId) return [];
    return cafeActivities
      .filter(
        (a) =>
          a.date === selectedDate &&
          !a.isCompleted &&
          !a.isCancelled &&
          a.location === selectedLocationId
      )
      .sort((a, b) => a.hour.localeCompare(b.hour));
  }, [cafeActivities, selectedDate, selectedLocationId]);

  const buttons: {
    label: string;
    onClick: () => void;
    hideOnMobile?: boolean;
  }[] = [
    {
      label: t("Take Away"),
      onClick: () => {
        setIsTakeAwayOrderModalOpen(true);
      },
      hideOnMobile: false,
    },
    {
      label: t("Loss Product"),
      onClick: () => {
        setIsLossProductModalOpen(true);
      },
      hideOnMobile: true,
    },
    {
      label: t("Product Consumption"),
      onClick: () => {
        setIsConsumptModalOpen(true);
      },
      hideOnMobile: true,
    },
    {
      label: `${t(
        "Open Reservations"
      )} ${waitingReservations} / ${comingReservations}`,
      onClick: () => {
        navigate(Routes.Reservations);
      },
    },
    {
      label: t("Add table"),
      onClick: () => {
        setTableForm({
          ...tableForm,
          name: "",
        });
        setIsCreateTableDialogOpen(true);
      },
    },
    {
      label: t("Where is the game?"),
      onClick: () => setIsGameWhereaboutsOpen(true),
    },
  ];
  const switchFilters: {
    label: string;
    checked: boolean;
    onChange: (value: boolean) => void;
  }[] = [
    {
      label: t("Show All Orders"),
      checked: showAllOrders,
      onChange: setShowAllOrders,
    },
    {
      label: t("Show Served Orders"),
      checked: showServedOrders,
      onChange: setShowServedOrders,
    },
    {
      label: t("Show All Gameplays"),
      checked: showAllGameplays,
      onChange: setShowAllGameplays,
    },
    {
      label: t("Show Closed Tables"),
      checked: showAllTables,
      onChange: setShowAllTables,
    },
    {
      label: t("Auto Print"),
      checked: isAutoPrintEnabled,
      onChange: (value: boolean) => {
        setIsAutoPrintEnabled(value);
        localStorage.setItem("davinci_auto_print", String(value));
      },
    },
  ];
  const tableInputs = [
    tableForm.type !== TableTypes.ACTIVITY
      ? {
          type: InputTypes.SELECT,
          formKey: "name",
          label: t("Name"),
          options: storeLocations
            ?.find((location) => location._id === selectedLocationId)
            ?.tableNames?.filter((t) => {
              return !tables.find(
                (table) =>
                  (table.name === t || table?.tables?.includes(t)) &&
                  !table?.finishHour
              );
            })
            ?.sort((a, b) => Number(a) - Number(b))
            ?.map((name) => {
              return {
                value: name,
                label: comingReservedTableNames.has(name)
                  ? `${name} ${t("(reserved)")}`
                  : name,
              };
            }),
          isSortDisabled: true,
          placeholder: t("Name"),
          required: true,
        }
      : {
          type: InputTypes.TEXT,
          formKey: "name",
          label: t("Name"),
          required: true,
        },
    {
      type: InputTypes.HOUR,
      formKey: "startHour",
      label: t("Start Time"),
      required: true,
    },
    {
      type: InputTypes.NUMBER,
      formKey: "playerCount",
      label: t("Player Count"),
      placeholder: t("Player Count"),
      required: false,
      minNumber: 0,
      isNumberButtonsActive: true,
      isOnClearActive: false,
    },
    {
      type: InputTypes.SELECT,
      formKey: "type",
      label: t("Type"),
      options: tableTypeOptions,
      placeholder: t("Type"),
      invalidateKeys: [
        { key: "name", defaultValue: "" },
        { key: "tables", defaultValue: "" },
      ],
      isDisabled: false,
      required: true,
    },
    {
      type: InputTypes.SELECT,
      formKey: "tables",
      label: t("Tables"),
      options: storeLocations
        ?.find((location) => location._id === selectedLocationId)
        ?.tableNames?.filter((t) => {
          return !tables.find(
            (table) =>
              (table.name === t ||
                table?.tables?.includes(t) ||
                tableForm.name === t) &&
              !table?.finishHour
          );
        })
        ?.sort((a, b) => Number(a) - Number(b))
        ?.map((name) => {
          return {
            value: name,
            label: comingReservedTableNames.has(name)
              ? `${name} ${t("(reserved)")}`
              : name,
          };
        }),
      placeholder: t("Tables"),
      isSortDisabled: true,
      isMultiple: true,
      isDisabled: tableForm.type !== TableTypes.ACTIVITY,
      required: tableForm.type === TableTypes.ACTIVITY,
    },
  ];
  const tableFormKeys = [
    { key: "name", type: FormKeyTypeEnum.STRING },
    { key: "type", type: FormKeyTypeEnum.STRING },
    { key: "startHour", type: FormKeyTypeEnum.STRING },
    { key: "isAutoEntryAdded", type: FormKeyTypeEnum.BOOLEAN },
    { key: "isOnlineSale", type: FormKeyTypeEnum.BOOLEAN },
    { key: "playerCount", type: FormKeyTypeEnum.NUMBER },
    { key: "location", type: FormKeyTypeEnum.NUMBER },
    { key: "tables", type: FormKeyTypeEnum.STRING },
  ];
  return (
    <>
      <Header
        dateProps={{
          date: parseDate(selectedDate),
          setDate: setSelectedDate,
        }}
      />
      <div className="py-2 sm:py-4 px-2 lg:px-6 w-[95%] sm:w-[90%] mx-auto tables-main-content">
        <div className="h-full flex w-full flex-wrap flex-col">
          <div className="flex lg:justify-between justify-center flex-col lg:flex-row">
            <div className="hidden sm:flex flex-row items-center w-full text-3xl">
              <IoIosArrowBack
                className="text-xl"
                onClick={() => {
                  handleDecrementDate(selectedDate ?? "");
                }}
              />
              <DateInput
                date={parseDate(selectedDate)}
                setDate={setSelectedDate}
                onMonthChange={handleCalendarMonthChange}
                openTableDates={openTableDates}
              />
              <IoIosArrowForward
                className="text-xl"
                onClick={() => {
                  handleIncrementDate(selectedDate ?? "");
                }}
              />
            </div>
            {/* Table name buttons for small screen */}
            <div
              key={activeTableCount + "small"}
              className="flex flex-col gap-2 mt-1 sm:hidden"
            >
              <div className="mb-2 sm:mb-0 flex-row w-full text-lg">
                <ActiveButtonCallsList />
              </div>
              <div
                key={selectedLocationId + "tables-small"}
                className="grid grid-cols-6 gap-1.5"
              >
                {storeLocations
                  ?.find((location) => location._id === selectedLocationId)
                  ?.tableNames?.map((tableName, index) => {
                    const table = tables?.find(
                      (table) =>
                        table.name === tableName ||
                        table?.tables?.includes(tableName)
                    );
                    if (table && !table?.finishHour) {
                      const { buttonColor, hoverClass, kitchenIcon } =
                        getTableButtonProps(table, tableName);
                      const isActivity = table?.type === TableTypes.ACTIVITY;

                      return (
                        <a
                          key={`${table._id}-${tableName}-tableselector-small`}
                          className={`py-2 rounded-lg focus:outline-none select-none ${hoverClass} text-white font-medium ${buttonColor} text-center text-sm ${
                            isActivity ? "col-span-2" : ""
                          }`}
                          {...makePressHandlers(
                            table._id,
                            `table-${table._id}`
                          )}
                        >
                          {isActivity
                            ? `${tableName} (${table?.name})`
                            : table?.name}
                          {kitchenIcon}
                        </a>
                      );
                    }
                    const isReservedComing =
                      comingReservedTableNames.has(tableName);
                    return (
                      <a
                        key={tableName + "-tableselector-small"}
                        onClick={() => {
                          setTableForm({
                            ...tableForm,
                            name: tableName,
                          });
                          setIsCreateTableDialogOpen(true);
                        }}
                        className={`py-2 rounded-lg focus:outline-none font-medium cursor-pointer text-center text-sm ${
                          isReservedComing
                            ? reservedTableClass
                            : "bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-black"
                        }`}
                      >
                        {tableName}
                      </a>
                    );
                  })}
              </div>
            </div>
            {/* activity badge + buttons row */}
            <div className="flex flex-col mt-2 md:mt-0 gap-2">
              <div className="flex flex-col md:flex-row md:items-start gap-2">
                {/* campaigns - mobile only in this position */}
                {todayActivePopups.length > 0 && (
                  <div
                    className="md:hidden flex flex-col items-center gap-1 border-2 bg-white rounded-lg px-3 py-2 select-none"
                    style={{ borderColor: "#1b2a6b" }}
                  >
                    <span
                      className="font-semibold text-xs text-center"
                      style={{ color: "#1b2a6b" }}
                    >
                      {t("Today's Campaigns")}
                    </span>
                    {todayActivePopups.map((popup) => (
                      <span
                        key={popup._id}
                        className="text-sm text-center"
                        style={{ color: "#1b2a6b" }}
                      >
                        {todayActivePopups.length > 1 && "• "}
                        {popup.title}
                      </span>
                    ))}
                  </div>
                )}
                {todayActiveActivities.length > 0 && (
                  <div className="sm:hidden flex flex-col gap-1 border-2 border-red-500 bg-white rounded-lg px-3 py-2 select-none">
                    <span className="text-red-500 font-semibold text-xs text-center">
                      {t("Today's Activities")}
                    </span>
                    {todayActiveActivities.map((activity) => (
                      <span
                        key={activity._id}
                        className="text-red-500 text-sm text-center"
                      >
                        {todayActiveActivities.length > 1 && "• "}
                        {activity.hour} - {activity.groupName} (
                        {activity.personCount} {t("people")})
                      </span>
                    ))}
                  </div>
                )}
                {/* buttons */}
                <div className="flex flex-col md:flex-row justify-between gap-2 md:gap-4 md:mr-40 flex-1 mt-4 sm:mt-0">
                  {buttons.map((button, index) => (
                    <GenericButton
                      key={index}
                      onClick={button.onClick}
                      variant="ghost"
                      className={`min-w-fit transition duration-150 ease-in-out hover:translate-y-0.5 active:translate-y-1 rounded-lg border border-gray-800 text-gray-800 hover:text-gray-800 px-4 py-2 text-sm ${
                        button.hideOnMobile
                          ? "hidden md:block"
                          : "w-full md:w-auto"
                      }`}
                    >
                      {button.label}
                    </GenericButton>
                  ))}
                </div>
              </div>
            </div>
          </div>
          {/* campaigns + activities - desktop only, above table buttons */}
          {(todayActivePopups.length > 0 ||
            todayActiveActivities.length > 0) && (
            <div className="hidden sm:flex flex-row gap-4 mt-4">
              {todayActivePopups.length > 0 && (
                <div
                  className="flex-1 flex flex-col items-center justify-center gap-1 border-2 bg-white rounded-lg px-3 py-1 select-none"
                  style={{ borderColor: "#1b2a6b" }}
                >
                  <span
                    className="font-semibold text-xs text-center"
                    style={{ color: "#1b2a6b" }}
                  >
                    {t("Today's Campaigns")}
                  </span>
                  <div
                    className="text-base text-center leading-tight"
                    style={{ color: "#1b2a6b" }}
                  >
                    {todayActivePopups.map((popup, i) => (
                      <span key={popup._id}>
                        {i > 0 && " • "}
                        {popup.title}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {todayActiveActivities.length > 0 && (
                <div className="flex-1 flex flex-col items-center justify-center gap-1 border-2 border-red-500 bg-white rounded-lg px-3 py-1 select-none">
                  <span className="text-red-500 font-semibold text-xs text-center">
                    {t("Today's Activities")}
                  </span>
                  {todayActiveActivities.map((activity) => (
                    <span
                      key={activity._id}
                      className="text-red-500 text-sm text-center"
                    >
                      {todayActiveActivities.length > 1 && "• "}
                      {activity.hour} - {activity.groupName} (
                      {activity.personCount} {t("people")})
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* Table name buttons for tablet and desktop screen */}
          <div
            key={activeTableCount + "big"}
            className="sm:flex-col gap-4 hidden sm:flex mt-4"
          >
            <div className="flex-wrap gap-2">
              {/* active buttons */}
              <div className="mb-5 sm:mb-0 flex-row w-full text-lg">
                <ActiveButtonCallsList />
              </div>
            </div>

            <div className="flex flex-row gap-2">
              {/* inactive tables */}
              <div className="flex gap-2 flex-wrap">
                {storeLocations
                  ?.find((location) => location._id === selectedLocationId)
                  ?.tableNames?.map((tableName) => {
                    const table = tables?.find(
                      (t) =>
                        t.name === tableName || t.tables?.includes(tableName)
                    );

                    if (table && !table.finishHour) {
                      // ✅ Use helper function (OPTIMIZATION 1 - eliminates code duplication)
                      const { buttonColor, hoverClass, kitchenIcon } =
                        getTableButtonProps(table, tableName);

                      return (
                        <a
                          key={`${table._id}-${tableName}-tableselector-large`}
                          className={`px-4 py-2 rounded-lg cursor-pointer focus:outline-none select-none ${hoverClass} text-white font-medium ${buttonColor}`}
                          {...makePressHandlers(
                            table._id,
                            `table-${table._id}`
                          )}
                        >
                          {table.type === TableTypes.ACTIVITY
                            ? `${tableName} (${table.name})`
                            : table.name}
                          {kitchenIcon}
                        </a>
                      );
                    }

                    const isReservedComing =
                      comingReservedTableNames.has(tableName);
                    return (
                      <a
                        key={tableName}
                        onClick={() => {
                          setTableForm({ ...tableForm, name: tableName });
                          setIsCreateTableDialogOpen(true);
                        }}
                        className={`px-4 py-2 rounded-lg focus:outline-none font-medium cursor-pointer ${
                          isReservedComing
                            ? reservedTableClass
                            : "bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-black"
                        }`}
                      >
                        {tableName}
                      </a>
                    );
                  })}
              </div>
            </div>
          </div>

          <div className="flex flex-col  md:flex-row  items-center  mt-4 md:mt-2">
            {/*Cafe info opentables ...  */}
            {renderCafeInfos("hidden md:block", "cafeinfo-desktop", true)}
            <div className="flex flex-col md:ml-8 justify-between w-full px-2 md:px-0 mt-2 md:mt-0">
              {/* who is/was at the cafe */}
              {selectedDate && isToday(selectedDate) ? (
                <div className="flex flex-col gap-2">
                  <ActiveVisitList
                    name="employees"
                    label={t("I checked in")}
                    visits={visits}
                    breaks={todayBreaks}
                    tables={tables}
                  />
                  <ShiftList
                    key={selectedDate + selectedLocationId + "active"}
                    visits={visits}
                  />
                </div>
              ) : selectedDate && isFutureDate(selectedDate) ? (
                <ShiftList
                  key={selectedDate + selectedLocationId + "future"}
                  visits={visits}
                />
              ) : (
                <>
                  <PreviousVisitList visits={visits} />
                </>
              )}
              {/* filters */}
              {/* Desktop: Original layout */}
              <div className="hidden lg:flex lg:flex-row lg:gap-4 justify-start mt-4">
                {switchFilters.map((filter, index) => (
                  <div key={index} className="flex gap-2 items-center">
                    <H5>{filter.label}</H5>
                    <SwitchButton
                      checked={filter.checked}
                      onChange={filter.onChange as any}
                    />
                  </div>
                ))}
              </div>

              {/* Mobile: Collapsible filters */}
              <div className="lg:hidden mt-4">
                <button
                  onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
                  className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-300 rounded-md transition-colors"
                >
                  <span className="font-medium text-sm text-gray-700">
                    {t("Filters")}
                  </span>
                  {isFiltersExpanded ? (
                    <FaChevronUp className="text-gray-600" size={14} />
                  ) : (
                    <FaChevronDown className="text-gray-600" size={14} />
                  )}
                </button>
                {isFiltersExpanded && (
                  <div className="mt-2 border border-gray-300 rounded-md bg-white">
                    <div className="flex flex-col divide-y divide-gray-200">
                      {switchFilters.map((filter, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between px-3 py-2.5"
                        >
                          <H5 className="text-sm font-medium text-gray-700">
                            {filter.label}
                          </H5>
                          <SwitchButton
                            checked={filter.checked}
                            onChange={filter.onChange as any}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        {/* One grid only: the other one, hidden by CSS, used to render
            every table card a second time. */}
        {isLgScreen && (
          <div className="h-full hidden lg:grid grid-cols-4 mt-6 gap-x-8 ">
            {tableColumns?.map((tablesColumns, idx) => (
              <div key={idx + "tablecolumns"}>
                {tablesColumns.map((table) => {
                  return (
                    <div
                      id={`table-large-${table?._id}`}
                      key={table?._id || table?.startHour}
                      className={`rounded-md transition-shadow duration-300 ${
                        highlightedTableTargetId === `table-large-${table?._id}`
                          ? "ring-4 ring-amber-400 ring-offset-2"
                          : ""
                      }`}
                    >
                      <TableCard
                        table={table}
                        mentors={mentors}
                        showAllGameplays={showAllGameplays}
                        showAllOrders={showAllOrders}
                        showServedOrders={showServedOrders}
                        tables={tables}
                        tableOrders={tableOrdersMap.get(table._id) ?? NO_ITEMS}
                        tableCollections={
                          tableCollectionsMap.get(table._id) ?? NO_ITEMS
                        }
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
        {!isLgScreen && (
          <div className="h-full grid lg:hidden grid-cols-1 mt-4 gap-x-8">
            {tables?.map((table) => (
              <div
                id={`table-${table?._id}`}
                key={table?._id || table?.startHour}
                className={`rounded-md transition-shadow duration-300 ${
                  highlightedTableTargetId === `table-${table?._id}`
                    ? "ring-4 ring-amber-400 ring-offset-2"
                    : ""
                }`}
              >
                <TableCard
                  table={table}
                  mentors={mentors}
                  showAllGameplays={showAllGameplays}
                  showAllOrders={showAllOrders}
                  showServedOrders={showServedOrders}
                  tables={tables}
                  tableOrders={tableOrdersMap.get(table._id) ?? NO_ITEMS}
                  tableCollections={
                    tableCollectionsMap.get(table._id) ?? NO_ITEMS
                  }
                />
              </div>
            ))}
          </div>
        )}
      </div>
      {isCreateTableDialogOpen && (
        <GenericAddEditPanel
          isOpen={isCreateTableDialogOpen}
          close={() => setIsCreateTableDialogOpen(false)}
          inputs={tableInputs}
          setForm={setTableForm}
          formKeys={tableFormKeys}
          constantValues={{
            startHour: format(new Date(), "HH:mm"),
            name: tableForm.name,
            location: selectedLocationId,
            playerCount: 2,
            type: TableTypes.NORMAL,
            isOnlineSale: false,
            isAutoEntryAdded: false,
          }}
          additionalButtons={
            tableForm?.type !== TableTypes.ACTIVITY
              ? [
                  {
                    label: "Create Without Entry",
                    isInputRequirementCheck: true,
                    isInputNeedToBeReset: false,
                    onClick: () => {
                      createTable({
                        tableDto: {
                          ...tableForm,
                          date: format(new Date(), "yyyy-MM-dd"),
                          isAutoEntryAdded: false,
                        },
                      } as any);
                      setIsCreateTableDialogOpen(false);
                    },
                  },
                ]
              : []
          }
          submitItem={createTable as any}
          submitFunction={() => {
            createTable({
              tableDto: {
                ...tableForm,
                date: format(new Date(), "yyyy-MM-dd"),
                isAutoEntryAdded: tableForm.type !== TableTypes.ACTIVITY,
              },
            } as any);
          }}
          buttonName={
            tableForm.type !== TableTypes.ACTIVITY
              ? t("Create With Entry")
              : t("Create")
          }
          topClassName="flex flex-col gap-2 "
        />
      )}
      {isConsumptModalOpen && (
        <GenericAddEditPanel<ConsumptionForm>
          close={() => {
            setIsConsumptModalOpen(false);
            setIsTabInputScreenOpen(false);
          }}
          inputs={consumptInputs}
          constantValues={{
            location: selectedLocationId,
            quantity: 1,
          }}
          setForm={setConsumptForm}
          isOpen={isConsumptModalOpen}
          formKeys={consumptFormKeys}
          submitItem={(form) => {
            const {
              addToInventory,
              inventoryLocation,
              inventoryShortCode,
              ...rest
            } = "updates" in form ? form.updates : form;
            const payload = rest as ConsumptStockPayload;
            if (addToInventory && inventoryLocation !== undefined) {
              payload.inventory = {
                location: inventoryLocation,
                ...(inventoryShortCode
                  ? { shortCode: inventoryShortCode.trim().toUpperCase() }
                  : {}),
              };
            }
            consumptStock(payload);
          }}
          buttonName={t("Submit")}
          generalClassName="  shadow-none overflow-scroll  no-scrollbar sm:h-[60%] sm:min-w-[60%]  "
          topClassName="flex flex-col gap-2  "
        />
      )}
      {isAddOrderModalOpen && selectedTable && (
        <GenericAddEditPanel
          isOpen={isAddOrderModalOpen}
          close={() => {
            setOrderCreateBulk([]);
            setIsAddOrderModalOpen(false);
            setSelectedTableIdForOrder(null);
            setSelectedNewOrders([]);
            setIsTabInputScreenOpen(false);
          }}
          inputs={[...orderTakerInputs, ...orderInputs]}
          formKeys={[...orderTakerFormKeys, ...orderFormKeys]}
          {...(inactiveCategoriesWithKitchens?.length > 0
            ? {
                upperMessage: inactiveCategoriesWithKitchens.map((category) =>
                  t("{{categoryName}} is not active", {
                    categoryName: category.name,
                  })
                ),
              }
            : {})}
          submitItem={createOrder as any}
          isConfirmationDialogRequired={() => {
            const menuItem = menuItems?.find(
              (item) => item._id === orderForm.item
            );
            const stockQuantity = menuItem
              ? menuItemStockQuantity(menuItem, orderForm.stockLocation)
              : null;
            if (!menuItemHasDecrementStock(menuItem)) {
              return false;
            }
            return !stockQuantity || stockQuantity < orderForm.quantity;
          }}
          confirmationDialogHeader={t("Stock Quantity Warning")}
          confirmationDialogText={t(
            "Stock Quantity is not enough. Do you want to continue?"
          )}
          setForm={setOrderForm}
          isCreateCloseActive={false}
          optionalCreateButtonActive={orderCreateBulk?.length > 0}
          allowOptionalSubmitForActivityTable={
            selectedTable?.type === TableTypes.ACTIVITY || isCounterUser
          }
          constantValues={{
            quantity: 1,
            stockLocation: selectedTable?.isOnlineSale ? 6 : selectedLocationId,
            location: getOrderLocation(selectedTable, selectedLocationId),
          }}
          cancelButtonLabel="Close"
          anotherPanelTopClassName="h-full sm:h-auto flex flex-col   sm:grid grid-cols-1 md:grid-cols-2  w-[98%] md:w-[90%] md:h-[90%] overflow-scroll no-scrollbar sm:overflow-visible  "
          anotherPanel={
            <OrderListForPanel
              table={selectedTable}
              tableOrdersProp={tableOrdersMap.get(selectedTable._id) ?? []}
            />
          }
          additionalButtons={[
            {
              label: "Add",
              isInputRequirementCheck: true,
              isInputNeedToBeReset: true,
              preservedKeys: [
                "activityTableName",
                "activityPlayer",
                "createdBy",
              ],
              onClick: () => {
                const orderObject = handleOrderObject();
                if (orderObject) {
                  setOrderCreateBulk([...orderCreateBulk, orderObject]);
                }
                setSelectedNewOrders([
                  ...selectedNewOrders,
                  orderCreateBulk.length,
                ]);
              },
            },
          ]}
          submitFunction={() => {
            // creating single order
            if (orderCreateBulk === null || orderCreateBulk.length === 0) {
              const orderObject = handleOrderObject();
              if (orderObject) {
                createOrder({
                  ...orderObject,
                  table: selectedTable?._id,
                } as any);
              }
            } else {
              const submitBulkOrders = () => {
                if (orderCreateBulk.length > 0) {
                  createMultipleOrder({
                    orders: orderCreateBulk.map((orderCreateBulkItem) => {
                      return {
                        ...orderCreateBulkItem,
                        tableDate: selectedTable
                          ? new Date(selectedTable?.date)
                          : new Date(),
                      };
                    }),
                    table: selectedTable,
                  } as any);
                }
              };

              if (!orderForm?.item) {
                submitBulkOrders();
              } else if (orderForm?.item) {
                const orderObject = handleOrderObject();
                if (orderObject) {
                  createMultipleOrder({
                    orders: [
                      ...orderCreateBulk.map((orderCreateBulkItem) => {
                        return {
                          ...orderCreateBulkItem,
                          tableDate: selectedTable
                            ? new Date(selectedTable?.date)
                            : new Date(),
                        };
                      }),
                      orderObject,
                    ],
                    table: selectedTable,
                  } as any);
                } else {
                  submitBulkOrders();
                }
              } else {
                submitBulkOrders();
              }
            }
            setOrderForm(initialOrderForm);
            setSelectedNewOrders([]);
            setOrderCreateBulk([]);
            setIsAddOrderModalOpen(false);
            setSelectedTableIdForOrder(null);
          }}
          onOpenTriggerTabInputFormKey={
            user?.settings?.orderCategoryOn ? "category" : "item"
          }
          generalClassName=" md:rounded-l-none shadow-none overflow-scroll  no-scrollbar   "
          topClassName="flex flex-col gap-2  "
        />
      )}
      {isLossProductModalOpen && (
        <GenericAddEditPanel
          isOpen={isLossProductModalOpen}
          close={() => {
            setIsTabInputScreenOpen(false);
            setIsLossProductModalOpen(false);
          }}
          inputs={orderInputs}
          onOpenTriggerTabInputFormKey={
            user?.settings?.orderCategoryOn ? "category" : "item"
          }
          formKeys={orderFormKeys}
          submitItem={createOrder as any}
          setForm={setOrderForm}
          isCreateCloseActive={false}
          constantValues={{
            quantity: 1,
            stockLocation: selectedLocationId,
          }}
          cancelButtonLabel="Close"
          submitFunction={() => {
            if (!menuItems || !categories) return;
            const selectedMenuItem = getItem(orderForm?.item, menuItems);
            const selectedMenuItemCategory = getItem(
              selectedMenuItem?.category,
              categories
            );
            if (selectedMenuItem && user) {
              createOrder({
                ...orderForm,
                location: Number(orderForm?.stockLocation),
                unitPrice: selectedMenuItem.price,
                paidQuantity: 0,
                status: OrderStatus.WASTED,
                kitchen: selectedMenuItemCategory?.kitchen,
                stockLocation: Number(orderForm?.stockLocation),
                stockNote: StockHistoryStatusEnum.LOSSPRODUCT,
                tableDate: new Date(),
              });
            }
            setOrderForm(initialOrderForm);
          }}
          generalClassName="  shadow-none overflow-scroll  no-scrollbar sm:h-[90%] sm:min-w-[80%]  "
          topClassName="flex flex-col gap-2  "
        />
      )}
      {isTableOrderPaymentModalOpen && tableOrderPaymentTableId && (
        <OrderPaymentModal
          tableId={tableOrderPaymentTableId}
          tables={tables}
          close={() => {
            setExpandedRows({});
            resetOrderContext();
            setIsTableOrderPaymentModalOpen(false);
            setTableOrderPaymentTableId(null);
          }}
          tableCollectionsProp={todayCollections?.filter(
            (collection) =>
              (collection.table as Table)?._id === tableOrderPaymentTableId
          )}
        />
      )}

      {isTakeAwayOrderModalOpen && (
        <GenericAddEditPanel
          isOpen={isTakeAwayOrderModalOpen}
          close={() => {
            setOrderCreateBulk([]); //this can be removed if we do not want to loose the bulk order data at close
            setIsTakeAwayOrderModalOpen(false);
            setSelectedNewOrders([]);
            setIsTabInputScreenOpen(false);
          }}
          {...(inactiveCategoriesWithKitchens?.length > 0
            ? {
                upperMessage: inactiveCategoriesWithKitchens.map((category) =>
                  t("{{categoryName}} is not active", {
                    categoryName: category.name,
                  })
                ),
              }
            : {})}
          inputs={orderInputsForTakeAway}
          formKeys={orderFormKeysForTakeAway}
          stickyFooterButtons={true}
          submitItem={createTable as any}
          setForm={setOrderForm}
          isCreateCloseActive={false}
          optionalCreateButtonActive={orderCreateBulk?.length > 0}
          allowOptionalSubmitForActivityTable={isCounterUser}
          constantValues={{
            quantity: 1,
            stockLocation: selectedLocationId,
          }}
          onOpenTriggerTabInputFormKey={
            user?.settings?.orderCategoryOn ? "category" : "item"
          }
          buttonName={t("Payment")}
          cancelButtonLabel="Close"
          anotherPanelTopClassName="h-full sm:h-auto flex flex-col   sm:grid grid-cols-1 md:grid-cols-2  w-[98%] md:w-[90%] md:h-[90%] overflow-scroll no-scrollbar sm:overflow-visible  "
          anotherPanel={<OrderTakeawayPanel />}
          isConfirmationDialogRequired={() => {
            const menuItem = menuItems?.find(
              (item) => item._id === orderForm.item
            );
            const stockQuantity = menuItem
              ? menuItemStockQuantity(menuItem, orderForm.stockLocation)
              : null;
            if (!menuItemHasDecrementStock(menuItem)) {
              return false;
            }
            return !stockQuantity || stockQuantity < orderForm.quantity;
          }}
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
                const orderObject = handleOrderObject();
                if (orderObject) {
                  setOrderCreateBulk([...orderCreateBulk, orderObject]);
                }
                setSelectedNewOrders([
                  ...selectedNewOrders,
                  orderCreateBulk.length,
                ]);
                setOrderForm(initialOrderForm);
              },
            },
          ]}
          submitFunction={() => {
            const currentDate = new Date();
            const hours = currentDate.getHours().toString().padStart(2, "0");
            const minutes = currentDate
              .getMinutes()
              .toString()
              .padStart(2, "0");
            const formattedTime = `${hours}:${minutes}`;
            const orderObject = handleOrderObject();
            const tableData = {
              name: "Takeaway",
              date: format(new Date(), "yyyy-MM-dd"),
              location: selectedLocationId,
              playerCount: 0,
              startHour: formattedTime,
              gameplays: [],
              type: TableTypes.TAKEOUT,
            };
            const ordersData = orderObject
              ? [...orderCreateBulk, orderObject]
              : orderCreateBulk;
            createTable({
              tableDto: tableData,
              orders: ordersData,
            } as any);
            setIsTakeAwayPaymentModalOpen(true);
            setIsTakeAwayOrderModalOpen(false);
            setSelectedNewOrders([]);
          }}
          generalClassName=" md:rounded-l-none shadow-none overflow-scroll  no-scrollbar  "
          topClassName="flex flex-col gap-2  "
        />
      )}
      {isTakeAwayPaymentModalOpen && takeawayTableId !== 0 && (
        <OrderPaymentModal
          tableId={takeawayTableId}
          tables={tables}
          close={() => {
            setIsTakeAwayPaymentModalOpen(false);
            setTakeawayTableId(0);
            setIsTabInputScreenOpen(false);
          }}
          tableCollectionsProp={todayCollections?.filter(
            (collection) => (collection.table as Table)?._id === takeawayTableId
          )}
        />
      )}
      <GameWhereaboutsModal
        isOpen={isGameWhereaboutsOpen}
        close={() => setIsGameWhereaboutsOpen(false)}
      />
    </>
  );
};

export default Tables;
