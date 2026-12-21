import { LockOpenIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/solid";
import { Tooltip } from "@material-tailwind/react";
import { format } from "date-fns";
import {
  FormEvent,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { BsWrenchAdjustableCircle } from "react-icons/bs";
import { IoCloseOutline, IoReceipt } from "react-icons/io5";
import {
  MdBorderColor,
  MdBrunchDining,
  MdFlashOn,
  MdOutlineAddCircleOutline,
} from "react-icons/md";
import { RiFileTransferFill } from "react-icons/ri";
import { toast } from "react-toastify";
import { useDataContext } from "../../context/Data.context";
import { useGeneralContext } from "../../context/General.context";
import { useLocationContext } from "../../context/Location.context";
import { useOrderContext } from "../../context/Order.context";
import { useOrderTaker } from "../../hooks/useOrderTaker";
import {
  Gameplay,
  MenuItem,
  Order,
  OrderCollection,
  OrderStatus,
  TURKISHLIRA,
  Table,
  TableTypes,
  User,
  UserGameUpdateType,
} from "../../types";
import { useGetActiveButtonCalls } from "../../utils/api/buttonCall";
import {
  useCombineTableMutation,
  useCreateMultipleOrderMutation,
  useGetPopularItemsLast30Days,
  useOrderMutations,
  useTransferTableMutations,
  useUpdateMultipleOrderMutation,
} from "../../utils/api/order/order";
import {
  useReopenTableMutation,
  useTableMutations,
} from "../../utils/api/table";
import {
  getItem,
  getMenuItemSubText,
  menuItemHasDecrementStock,
} from "../../utils/getItem";
import { getOrderStockLocations } from "../../utils/locationVisibility";
import { getOrderLocation } from "../../utils/orderLocation";
import { getDuration } from "../../utils/time";
import { CardAction } from "../common/CardAction";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import { InputWithLabel } from "../common/InputWithLabel";
import OrderPaymentModal from "../orders/orderPayment/OrderPaymentModal";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import ButtonTooltip from "../panelComponents/Tables/ButtonTooltip";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import {
  KnownGamePrompt,
  KnownGamePromptState,
  knowsGame,
} from "../user/KnownGamePrompt";
import { CreateGameplayDialog } from "./CreateGameplayDialog";
import { EditGameplayDialog } from "./EditGameplayDialog";
import {
  getActivityTableWithGmCall,
  getActivityTableWithOrderCall,
  getGameplayDefaultsFromCall,
} from "./gameplayDefaults";
import GameplayCard from "./GameplayCard";
import OrderCard from "./OrderCard";
import OrderListForPanel from "./OrderListForPanel";
import { useGetAccountProducts } from "../../utils/api/account/product";
import { useGetAccountStocks } from "../../utils/api/account/stock";
import { useGetMemberships } from "../../utils/api/membership";

export interface TableCardProps {
  table: Table;
  mentors: User[];
  showAllGameplays?: boolean;
  showAllOrders?: boolean;
  showServedOrders?: boolean;
  tables: Table[];
  // This table's orders and collections of the day.
  tableOrders: Order[];
  tableCollections: OrderCollection[];
}

// Memoized: with its own orders as props, a card re-renders when something
// of this table changes, not on every order of the cafe.
export const TableCard = memo(TableCardComponent);

function TableCardComponent({
  table,
  mentors,
  showAllGameplays = false,
  showAllOrders = false,
  showServedOrders = false,
  tables,
  tableOrders,
  tableCollections,
}: TableCardProps) {
  const {
    menuItems,
    categories,
    games,
    kitchens,
    stockLocations,
    storeLocations,
    orderNotes,
    user,
    visits = [],
  } = useDataContext();
  const products = useGetAccountProducts();
  const memberships = useGetMemberships();
  const stocks = useGetAccountStocks();
  const { t } = useTranslation();
  const [isGameplayDialogOpen, setIsGameplayDialogOpen] = useState(false);
  const [
    isTableNameEditConfirmationDialogOpen,
    setIsTableNameEditConfirmationDialogOpen,
  ] = useState(false);
  const [isEditGameplayDialogOpen, setIsEditGameplayDialogOpen] =
    useState(false);
  const [isDeleteConfirmationDialogOpen, setIsDeleteConfirmationDialogOpen] =
    useState(false);
  const [isOrderPaymentModalOpen, setIsOrderPaymentModalOpen] = useState(false);
  const [isAddActivityTableOpen, setIsAddActivityTableOpen] = useState(false);
  const [selectedGameplay, setSelectedGameplay] = useState<Gameplay>();
  // Explained a game that isn't on their "games I know" list.
  const [knownGamePrompt, setKnownGamePrompt] =
    useState<KnownGamePromptState | null>(null);
  const { mutate: createMultipleOrder } = useCreateMultipleOrderMutation();
  const { updateTable, deleteTable } = useTableMutations();
  const { mutate: reopenTable } = useReopenTableMutation();
  const { mutate: combineTable } = useCombineTableMutation();
  const { mutate: transferTable } = useTransferTableMutations();
  const { selectedLocationId } = useLocationContext();
  const { createOrder } = useOrderMutations();
  const { isCounterUser, orderTakerInputs, orderTakerFormKeys } =
    useOrderTaker();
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
  const initialOrderForm = {
    item: 0,
    quantity: 0,
    note: "",
    category: "",
    isOnlinePrice: false,
    location: getOrderLocation(table, selectedLocationId),
    stockLocation: selectedLocationId,
    activityTableName: "",
    activityPlayer: "",
  };
  const [
    isTableCardCreateOrderDialogOpen,
    setIsTableCardCreateOrderDialogOpen,
  ] = useState(false);
  const [isQuickOrderDialogOpen, setIsQuickOrderDialogOpen] = useState(false);
  const [isTableCombineOpen, setIsTableCombineOpen] = useState(false);
  const [isTableTransferOpen, setIsTableTransferOpen] = useState(false);
  const { orderCreateBulk, setOrderCreateBulk } = useOrderContext();
  const { resetOrderContext, setSelectedNewOrders, selectedNewOrders } =
    useOrderContext();
  const { setExpandedRows, setIsTabInputScreenOpen } = useGeneralContext();
  const { mutate: updateMultipleOrders } = useUpdateMultipleOrderMutation();
  const [orderForm, setOrderForm] = useState(initialOrderForm);
  const [quickOrderForm, setQuickOrderForm] = useState({
    item: 0,
    quantity: 1,
    isOnlinePrice: false,
    location: getOrderLocation(table, selectedLocationId),
    stockLocation: table?.isOnlineSale ? 6 : selectedLocationId,
    activityPlayer: "",
    activityTableName: "",
  });
  const [tableCombineForm, setTableCombineForm] = useState({
    table: "",
  });
  const [tableTransferForm, setTableTransferForm] = useState({
    table: "",
  });
  const [activityTableForm, setActivityTableForm] = useState({
    name: [],
  });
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

        if (
          table?.isOnlineSale &&
          !(categories
            ? getItem(menuItem.category, categories)?.isOnlineOrder
            : false)
        ) {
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
    orderForm.category,
    orderForm.isOnlinePrice,
    menuItems,
    selectedLocationId,
    table?.isOnlineSale,
    categories,
    inactiveCategoriesIds,
  ]);
  const popularOrderItems = useGetPopularItemsLast30Days();
  const quickOrderItemOptions = useMemo(() => {
    if (!menuItems) {
      return [];
    }

    return menuItems
      .filter((menuItem) => {
        if (inactiveCategoriesIds.includes(menuItem.category)) {
          return false;
        }

        if (!menuItem?.locations?.includes(selectedLocationId)) {
          return false;
        }

        if (
          table?.isOnlineSale &&
          !(categories
            ? getItem(menuItem.category, categories)?.isOnlineOrder
            : false)
        ) {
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
      .map((menuItem) => ({
        value: menuItem?._id,
        label: menuItem?.name,
      }));
  }, [
    menuItems,
    selectedLocationId,
    table?.isOnlineSale,
    categories,
    inactiveCategoriesIds,
  ]);
  const filteredPopularOrderItems = useMemo(() => {
    return popularOrderItems.filter((popularItem) =>
      quickOrderItemOptions.some((option) => option.value === popularItem.value)
    );
  }, [popularOrderItems, quickOrderItemOptions]);
  const activeTables = useMemo(
    () => tables.filter((t) => !t.finishHour),
    [tables]
  );
  const inactiveTableInputs = useMemo(() => {
    if (!storeLocations) return [];
    const loc = storeLocations.find((l) => l._id === selectedLocationId);
    return (
      loc?.tableNames
        ?.filter((name) => !activeTables.some((t) => t.name === name))
        .map((name) => ({ value: name, label: name })) ?? []
    );
  }, [storeLocations, selectedLocationId, activeTables]);

  const isOnlinePrice = useMemo(() => {
    if (!menuItems || !categories) return false;
    const menuItem = getItem(orderForm.item, menuItems);
    return Boolean(
      menuItem && getItem(menuItem.category, categories)?.isOnlineOrder
    );
  }, [orderForm.item, menuItems, categories]);
  const activityTableInputs = useMemo(
    () => [
      {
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
          ?.map((t, index) => {
            return {
              value: t,
              label: t,
            };
          }),
        placeholder: t("Name"),
        isSortDisabled: true,
        isMultiple: true,
        required: true,
      },
    ],
    [storeLocations, selectedLocationId, tables, t]
  );
  const activityTableFormKeys = [{ key: "name", type: FormKeyTypeEnum.STRING }];
  const isMobile = useMemo(() => window.innerWidth <= 768, []);

  const orderInputs = useMemo(
    () => [
      {
        type: InputTypes.TEXT,
        formKey: "activityPlayer",
        placeholder: t("Player Number"),
        required: table?.type === TableTypes.ACTIVITY,
        isDisabled: table?.type !== TableTypes.ACTIVITY,
        isTopFlexRow: isMobile,
        isOnClearActive: true,
      },
      {
        type: InputTypes.TAB,
        formKey: "category",
        options: categories
          ?.filter((category) => {
            return (
              category.active &&
              category?.locations?.includes(selectedLocationId)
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

              if (
                table?.isOnlineSale &&
                !(categories
                  ? getItem(menuItem.category, categories)?.isOnlineOrder
                  : false)
              ) {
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
            ?.map((menuItem) => {
              return {
                value: menuItem?._id,
                label:
                  menuItem?.name + " (" + menuItem.price + TURKISHLIRA + ")",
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
          { key: "isOnlinePrice", defaultValue: false },
          { key: "stockLocation", defaultValue: selectedLocationId },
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
        isTopFlexRow: true,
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
        required: isOnlinePrice,
        isDisabled: !isOnlinePrice,
        isTopFlexRow: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "activityTableName",
        label: t("Table"),
        options: table.tables?.map((tableName) => {
          return {
            value: tableName,
            label: tableName,
          };
        }),
        placeholder: t("Table"),
        required: table?.type === TableTypes.ACTIVITY,
        isDisabled: table?.type !== TableTypes.ACTIVITY,
        isTopFlexRow: isMobile,
      },
      {
        type: InputTypes.TEXTAREA,
        formKey: "note",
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
    ],
    [
      orderForm.category,
      orderForm.item,
      orderForm.stockLocation,
      orderForm.isOnlinePrice,
      selectedLocationId,
      menuItems,
      storeLocations,
      orderNotes,
      t,
    ]
  );
  const orderFormKeys = [
    { key: "category", type: FormKeyTypeEnum.STRING },
    { key: "item", type: FormKeyTypeEnum.STRING },
    { key: "quantity", type: FormKeyTypeEnum.NUMBER },
    { key: "stockLocation", type: FormKeyTypeEnum.NUMBER },
    { key: "isOnlinePrice", type: FormKeyTypeEnum.BOOLEAN },
    { key: "activityTableName", type: FormKeyTypeEnum.STRING },
    { key: "activityPlayer", type: FormKeyTypeEnum.STRING },
    { key: "note", type: FormKeyTypeEnum.STRING },
  ];
  const quickOrderInputs = useMemo(
    () => [
      {
        type: InputTypes.TEXT,
        formKey: "activityPlayer",
        placeholder: t("Player Number"),
        required: table?.type === TableTypes.ACTIVITY,
        isDisabled: table?.type !== TableTypes.ACTIVITY,
        isOnClearActive: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "activityTableName",
        label: t("Table"),
        options: table.tables?.map((tableName) => ({
          value: tableName,
          label: tableName,
        })),
        placeholder: t("Table"),
        required: table?.type === TableTypes.ACTIVITY,
        isDisabled: table?.type !== TableTypes.ACTIVITY,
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
        isTopFlexRow: true,
      },
      {
        type: InputTypes.QUICKSELECT,
        formKey: "item",
        placeholder: t("Product"),
        quickOptions: filteredPopularOrderItems,
        allOptions: quickOrderItemOptions,
        isSelectAbove: true,
        required: true,
        isSelectAlwaysVisible: true,
        gridRow: isMobile ? 5 : 3,
        gridCol: isMobile ? 3 : 5,
      },
    ],
    [t, filteredPopularOrderItems, quickOrderItemOptions, isMobile, table]
  );
  const quickOrderFormKeys = [
    { key: "quantity", type: FormKeyTypeEnum.NUMBER },
    { key: "item", type: FormKeyTypeEnum.NUMBER },
    { key: "activityPlayer", type: FormKeyTypeEnum.STRING },
    { key: "activityTableName", type: FormKeyTypeEnum.STRING },
  ];
  const tableCombineInputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "table",
        label: t("Table"),
        options: tables
          ?.filter(
            (filteredTable) =>
              filteredTable._id !== table._id && !filteredTable?.finishHour
          )
          ?.map((tableMap) => {
            return {
              value: tableMap?._id,
              label: tableMap?.name,
            };
          }),
        placeholder: t("Table"),
        required: true,
      },
    ],
    [tables, table, t]
  );
  const tableCombineFormKeys = [{ key: "table", type: FormKeyTypeEnum.STRING }];
  const tableTransferInputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "table",
        label: t("Table"),
        options: inactiveTableInputs,
        placeholder: t("Table"),
        required: true,
      },
    ],
    [inactiveTableInputs, t]
  );
  const tableTransferFormKeys = [
    { key: "table", type: FormKeyTypeEnum.STRING },
  ];
  const bgColor = useMemo(() => {
    if (table.finishHour) return "bg-gray-500";
    if (
      tableOrders?.some(
        (tableOrder) =>
          (tableOrder as Order)?.status === OrderStatus.READYTOSERVE
      )
    )
      return "bg-orange-200";
    return "bg-gray-200";
  }, [table.finishHour, tableOrders]);

  const createGameplay = useCallback(() => {
    setSelectedGameplay(undefined);
    setIsGameplayDialogOpen(true);
  }, []);

  const getGameName = useCallback(
    (id: number) => {
      if (!games) return "";
      const game = games.find((game) => game._id === id);
      return game?.name || "";
    },
    [games]
  );

  const reopenTableBack = useCallback(() => {
    reopenTable({
      id: table._id,
    });
    toast.success(
      t("Table {{tableName}} reopened", { tableName: table?.name })
    );
  }, [reopenTable, table, t]);

  const newClose = useCallback(() => {
    setIsOrderPaymentModalOpen(true);
  }, []);

  const activeButtonCalls = useGetActiveButtonCalls();
  const activityTableName = useMemo(
    () =>
      table.type === TableTypes.ACTIVITY
        ? getActivityTableWithGmCall(activeButtonCalls, table.tables ?? [])
        : undefined,
    [activeButtonCalls, table.type, table.tables]
  );
  // The order dialogs read it when they open; staff can still change it.
  const orderCallTableName =
    table.type === TableTypes.ACTIVITY
      ? getActivityTableWithOrderCall(
          activeButtonCalls,
          table.tables ?? [],
          user?._id
        )
      : undefined;
  const callDefaults = useMemo(
    () =>
      getGameplayDefaultsFromCall(
        activeButtonCalls,
        activityTableName ?? table.name
      ),
    [activeButtonCalls, activityTableName, table.name]
  );

  const gameplayTemplate = useMemo(() => {
    return {
      date: table.date,
      location: table.location as number,
      playerCount: table.playerCount,
      startHour: format(new Date(), "HH:mm"),
      mentor: callDefaults.mentor ?? mentors[0],
      ...(callDefaults.game && { game: callDefaults.game }),
      ...(activityTableName && { activityTableName }),
    };
  }, [
    table.date,
    table.location,
    table.playerCount,
    mentors,
    callDefaults,
    activityTableName,
  ]);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleInputChange = useCallback(
    (event: FormEvent<HTMLInputElement>) => {
      const target = event.target as HTMLInputElement;
      const { name, value } = target;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        if (!value) {
          return;
        }

        updateTable({
          id: table._id,
          updates: { [name]: value },
        });

        toast.success(
          t("Table {{tableName}} updated", { tableName: table.name })
        );
      }, 800);
    },
    [updateTable, table, t]
  );

  const editGameplay = useCallback((gameplay: Gameplay) => {
    setSelectedGameplay(gameplay);
    setIsEditGameplayDialogOpen(true);
  }, []);

  const handleTableCancel = useCallback(() => {
    if (!table._id) return;
    if (tableOrders) {
      const hasActiveOrders = tableOrders?.some((order) => {
        return (order as Order)?.status !== OrderStatus.CANCELLED;
      });
      if (hasActiveOrders) {
        toast.error(t("Table has active orders"));
        setIsDeleteConfirmationDialogOpen(false);
        return;
      }
    }
    console.log("About to call deleteTable with id:", table._id);
    deleteTable(table._id);

    setIsDeleteConfirmationDialogOpen(false);
  }, [table._id, tableOrders, deleteTable, t]);

  // Masa açılırken kart sunucu cevabından önce (_id'siz) görünür; o arada
  // sipariş girilirse masasız kaydolur, bu yüzden pencere açılmaz.
  const isTableCreated = useCallback(() => {
    if (table._id) return true;
    toast.error(t("Table is still being created, please try again shortly"));
    return false;
  }, [table._id, t]);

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
        location: getOrderLocation(
          table,
          orderForm?.location ?? selectedLocationId
        ),
        table: table._id,
        unitPrice: orderForm?.isOnlinePrice
          ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
          : selectedMenuItem.price,
        paidQuantity: 0,
        deliveredAt: new Date(),
        deliveredBy: user?._id,
        preparedAt: new Date(),
        preparedBy: user?._id,
        status: OrderStatus.AUTOSERVED,
        kitchen: selectedMenuItemCategory?.kitchen,
        stockLocation: orderForm?.stockLocation ?? selectedLocationId,
        tableDate: new Date(table.date),
      };
    }
    if (user && selectedMenuItem && selectedMenuItem?.isAutoPrepared) {
      return {
        ...orderForm,
        createdAt: new Date(),
        location: getOrderLocation(
          table,
          orderForm?.location ?? selectedLocationId
        ),
        table: table._id,
        unitPrice: orderForm?.isOnlinePrice
          ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
          : selectedMenuItem.price,
        paidQuantity: 0,
        status: OrderStatus.READYTOSERVE,
        kitchen: selectedMenuItemCategory?.kitchen,
        stockLocation: orderForm?.stockLocation ?? selectedLocationId,
        tableDate: new Date(table.date),
      };
    }

    // Check if the menu item is not automatically served
    if (selectedMenuItem && table && !selectedMenuItemCategory?.isAutoServed) {
      return {
        ...orderForm,
        location: getOrderLocation(
          table,
          orderForm?.location ?? selectedLocationId
        ),
        table: table._id,
        status: isOrderConfirmationRequired
          ? OrderStatus.CONFIRMATIONREQ
          : OrderStatus.PENDING,
        unitPrice: orderForm?.isOnlinePrice
          ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
          : selectedMenuItem.price,
        paidQuantity: 0,
        kitchen: selectedMenuItemCategory?.kitchen,
        stockLocation: orderForm?.stockLocation ?? selectedLocationId,
        tableDate: new Date(table.date),
      };
    }
    return null;
  };

  const handleQuickOrderObject = () => {
    if (!menuItems || !categories) return null;
    const selectedMenuItem = getItem(quickOrderForm?.item, menuItems);
    const selectedMenuItemCategory = getItem(
      selectedMenuItem?.category,
      categories
    );
    const selectedItemKitchen = kitchens
      ? getItem(selectedMenuItemCategory?.kitchen, kitchens)
      : undefined;
    const isOrderConfirmationRequired =
      selectedItemKitchen?.isConfirmationRequired;

    if (!selectedMenuItem) {
      return null;
    }

    if (
      user &&
      (selectedMenuItemCategory?.isAutoServed || selectedMenuItem?.isAutoServed)
    ) {
      return {
        ...quickOrderForm,
        createdAt: new Date(),
        location: getOrderLocation(
          table,
          quickOrderForm?.location ?? selectedLocationId
        ),
        table: table._id,
        unitPrice: quickOrderForm?.isOnlinePrice
          ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
          : selectedMenuItem.price,
        paidQuantity: 0,
        deliveredAt: new Date(),
        deliveredBy: user?._id,
        preparedAt: new Date(),
        preparedBy: user?._id,
        status: OrderStatus.AUTOSERVED,
        kitchen: selectedMenuItemCategory?.kitchen,
        stockLocation: quickOrderForm?.stockLocation ?? selectedLocationId,
        tableDate: new Date(table.date),
      };
    }

    if (user && selectedMenuItem?.isAutoPrepared) {
      return {
        ...quickOrderForm,
        createdAt: new Date(),
        location: getOrderLocation(
          table,
          quickOrderForm?.location ?? selectedLocationId
        ),
        table: table._id,
        unitPrice: quickOrderForm?.isOnlinePrice
          ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
          : selectedMenuItem.price,
        paidQuantity: 0,
        status: OrderStatus.READYTOSERVE,
        kitchen: selectedMenuItemCategory?.kitchen,
        stockLocation: quickOrderForm?.stockLocation ?? selectedLocationId,
        tableDate: new Date(table.date),
      };
    }

    return {
      ...quickOrderForm,
      location: getOrderLocation(
        table,
        quickOrderForm?.location ?? selectedLocationId
      ),
      table: table._id,
      status: isOrderConfirmationRequired
        ? OrderStatus.CONFIRMATIONREQ
        : OrderStatus.PENDING,
      unitPrice: quickOrderForm?.isOnlinePrice
        ? selectedMenuItem?.onlinePrice ?? selectedMenuItem.price
        : selectedMenuItem.price,
      paidQuantity: 0,
      kitchen: selectedMenuItemCategory?.kitchen,
      stockLocation: quickOrderForm?.stockLocation ?? selectedLocationId,
      tableDate: new Date(table.date),
    };
  };

  useEffect(() => {
    setOrderForm((prev) => ({
      ...prev,
      stockLocation: selectedLocationId,
    }));
    setQuickOrderForm((prev) => ({
      ...prev,
      stockLocation: table?.isOnlineSale ? 6 : selectedLocationId,
      location: getOrderLocation(table, selectedLocationId),
    }));
  }, [selectedLocationId, table?.isOnlineSale]);
  return (
    <div className="bg-white rounded-md shadow sm:h-auto break-inside-avoid mb-4 group __className_a182b8">
      <div
        className={`${bgColor} rounded-tl-md rounded-tr-md px-4 lg:px-6 lg:py-4 py-6 flex items-center justify-between mb-2 max-h-12`}
      >
        <p className="text-base font-semibold  w-full">{table.name}</p>
        <div className="justify-end w-3/4 gap-6 sm:gap-2  flex lg:hidden lg:group-hover:flex ">
          {!table.finishHour && !table?.isOnlineSale && (
            <Tooltip content={t("Add Gameplay")}>
              <span>
                <CardAction onClick={createGameplay} IconComponent={PlusIcon} />
              </span>
            </Tooltip>
          )}
          {!table.finishHour && (
            <Tooltip content={t("Quick Order")}>
              <span>
                <CardAction
                  onClick={() => {
                    if (!isTableCreated()) return;
                    setIsQuickOrderDialogOpen(true);
                  }}
                  IconComponent={MdFlashOn}
                />
              </span>
            </Tooltip>
          )}
          {!table.finishHour && (
            <Tooltip content={t("Add Order")}>
              <span>
                <CardAction
                  onClick={() => {
                    if (!isTableCreated()) return;
                    setIsTableCardCreateOrderDialogOpen(true);
                  }}
                  IconComponent={MdBorderColor}
                />
              </span>
            </Tooltip>
          )}

          <Tooltip content={t("Table Check")}>
            <span>
              <CardAction
                // onClick={() => setIsCloseConfirmationDialogOpen(true)}
                onClick={() => newClose()}
                IconComponent={IoReceipt}
              />
            </span>
          </Tooltip>

          {!table.finishHour &&
            tableOrders.some((tableOrder) => {
              return tableOrder.status === OrderStatus.READYTOSERVE;
            }) && (
              <Tooltip content={t("Served")}>
                <span>
                  <CardAction
                    onClick={() => {
                      if (!user) return;
                      const tableReadyToServeOrders = tableOrders
                        .filter(
                          (tableOrder) =>
                            tableOrder.status === OrderStatus.READYTOSERVE
                        )
                        .map((tableOrder) => tableOrder._id);
                      if (tableReadyToServeOrders.length === 0) return;
                      updateMultipleOrders({
                        ids: tableReadyToServeOrders,
                        updates: {
                          status: OrderStatus.SERVED,
                          deliveredAt: new Date(),
                          deliveredBy: user._id,
                        },
                      });
                    }}
                    IconComponent={MdBrunchDining}
                  />
                </span>
              </Tooltip>
            )}
          {table.finishHour && (
            <Tooltip content={t("Reopen")}>
              <span>
                <CardAction
                  onClick={() => reopenTableBack()}
                  IconComponent={LockOpenIcon}
                />
              </span>
            </Tooltip>
          )}
        </div>
      </div>
      <div className={`px-4 lg:px-3 md:pb-4 pb-8 gap-2`}>
        {/* start finish player count */}
        <div>
          <div className="flex gap-4 flex-row">
            <InputWithLabel
              name="startHour"
              label={t("Start Time")}
              type="time"
              value={table.startHour}
              onChange={handleInputChange}
            />
            {table?.finishHour && (
              <InputWithLabel
                name="finishHour"
                label={t("End Time")}
                type="time"
                value={table.finishHour}
                onChange={handleInputChange}
              />
            )}
          </div>
          <div className="flex flex-col gap-4">
            <InputWithLabel
              name="playerCount"
              label={t("Player Count")}
              type="number"
              value={table.playerCount}
              onChange={handleInputChange}
            />
          </div>
        </div>
        {/* table gameplays */}
        {showAllGameplays && table?.gameplays?.length > 0 && (
          <div
            className={`${
              tableOrders &&
              tableOrders?.length > 0 &&
              "pb-3 border-b-[1px] border-b-gray-300"
            }`}
          >
            <div className="flex flex-col space-y-2 mt-2">
              {table.gameplays.map((gameplay) => {
                return (
                  <GameplayCard
                    key={gameplay._id}
                    gameplay={gameplay}
                    editGameplay={editGameplay}
                    getGameName={getGameName}
                    getDuration={getDuration}
                  />
                );
              })}
            </div>
          </div>
        )}
        {/* table tables for activity table type */}
        {table?.type === TableTypes.ACTIVITY && table?.tables && (
          <div
            className={`${
              table?.tables &&
              table?.tables?.length > 0 &&
              "pb-3 border-b-[1px] border-b-gray-300"
            }`}
          >
            <p className="text-gray-800 text-[13px]">{t("Tables")}</p>
            {/* tables */}
            <div className="flex flex-row flex-wrap gap-2 mt-2">
              {table.tables.map((tableName) => {
                return (
                  <div
                    key={tableName}
                    className="flex flex-row  gap-2 px-2 py-1 bg-gray-200 rounded-md"
                  >
                    <p className="text-sm font-semibold">{tableName}</p>
                    <ButtonTooltip content={t("Delete")}>
                      <IoCloseOutline
                        className="cursor-pointer font-bold"
                        onClick={() => {
                          const updatedTables = table?.tables?.filter(
                            (foundTable) => foundTable !== tableName
                          );
                          updateTable({
                            id: table._id,
                            updates: {
                              tables: updatedTables,
                            },
                          });
                        }}
                      />
                    </ButtonTooltip>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {/* table orders */}
        {tableOrders && tableOrders?.length > 0 && showAllOrders && (
          <div className="flex flex-col gap-2 mt-2 ">
            {(tableOrders as Order[])
              ?.filter((order) => {
                return !(
                  order?.status === OrderStatus.CANCELLED ||
                  (!showServedOrders && order.status === OrderStatus.SERVED)
                );
              })
              ?.map((order) => {
                return (
                  <OrderCard key={order?._id} order={order} table={table} />
                );
              })}
          </div>
        )}
      </div>
      {isGameplayDialogOpen && (
        <CreateGameplayDialog
          isOpen={isGameplayDialogOpen}
          close={() => setIsGameplayDialogOpen(false)}
          gameplay={selectedGameplay || gameplayTemplate}
          table={table}
          mentors={mentors}
          games={games || []}
          visits={visits}
          onCreated={(mentorId, gameId, date) => {
            if (!user || mentorId !== user._id || knowsGame(user, gameId)) {
              return;
            }
            setKnownGamePrompt({
              type: UserGameUpdateType.ADD,
              gameId,
              gameName: games?.find((g) => g._id === gameId)?.name ?? "",
              learnDate: date,
            });
          }}
        />
      )}
      <KnownGamePrompt
        prompt={knownGamePrompt}
        close={() => setKnownGamePrompt(null)}
      />
      {selectedGameplay && isEditGameplayDialogOpen && (
        <EditGameplayDialog
          isOpen={isEditGameplayDialogOpen}
          close={() => {
            setIsEditGameplayDialogOpen(false);
          }}
          gameplay={selectedGameplay}
          table={table}
          mentors={mentors}
          games={games || []}
        />
      )}
      <ConfirmationDialog
        isOpen={isDeleteConfirmationDialogOpen}
        close={() => setIsDeleteConfirmationDialogOpen(false)}
        confirm={handleTableCancel}
        title={t("Delete Table")}
        text={t("DeleteTableMessage")}
      />

      {isTableCardCreateOrderDialogOpen && (
        <GenericAddEditPanel
          isOpen={isTableCardCreateOrderDialogOpen}
          close={() => {
            setOrderCreateBulk([]);
            setIsTableCardCreateOrderDialogOpen(false);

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
          stickyFooterButtons={true}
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
            table.type === TableTypes.ACTIVITY || isCounterUser
          }
          constantValues={{
            quantity: 1,
            stockLocation: table?.isOnlineSale ? 6 : selectedLocationId,
            location: getOrderLocation(table, selectedLocationId),
            table: table._id,
            isOnlineSale: table.isOnlineSale,
            ...(orderCallTableName && {
              activityTableName: orderCallTableName,
            }),
          }}
          cancelButtonLabel="Close"
          anotherPanelTopClassName="h-full sm:h-auto flex flex-col   sm:grid grid-cols-1 md:grid-cols-2  w-[98%] md:w-[90%] md:h-[90%] overflow-scroll no-scrollbar sm:overflow-visible  "
          anotherPanel={
            <OrderListForPanel table={table} tableOrdersProp={tableOrders} />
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
                createOrder(orderObject);
              }
            } else {
              const submitBulkOrders = () => {
                if (orderCreateBulk.length > 0) {
                  createMultipleOrder({
                    orders: orderCreateBulk.map((orderCreateBulkItem) => {
                      return {
                        ...orderCreateBulkItem,
                        tableDate: table ? new Date(table?.date) : new Date(),
                      };
                    }),
                    table: table,
                  });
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
                          tableDate: table ? new Date(table?.date) : new Date(),
                        };
                      }),
                      orderObject,
                    ],
                    table: table,
                  });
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
            setIsTableCardCreateOrderDialogOpen(false);
          }}
          onOpenTriggerTabInputFormKey={
            user?.settings?.orderCategoryOn ? "category" : "item"
          }
          generalClassName=" md:rounded-l-none shadow-none overflow-scroll  no-scrollbar   "
          topClassName="flex flex-col gap-0  "
        />
      )}

      {isQuickOrderDialogOpen && (
        <GenericAddEditPanel
          isOpen={isQuickOrderDialogOpen}
          close={() => setIsQuickOrderDialogOpen(false)}
          inputs={[...orderTakerInputs, ...quickOrderInputs]}
          formKeys={[...orderTakerFormKeys, ...quickOrderFormKeys]}
          submitItem={() => undefined}
          submitFunction={() => {
            const orderObject = handleQuickOrderObject();
            if (orderObject) {
              createOrder(orderObject);
              setIsQuickOrderDialogOpen(false);
            }
          }}
          setForm={(item) => {
            setQuickOrderForm((prev) => ({ ...prev, ...(item as object) }));
          }}
          constantValues={{
            quantity: 1,
            stockLocation: table?.isOnlineSale ? 6 : selectedLocationId,
            location: getOrderLocation(table, selectedLocationId),
            isOnlinePrice: false,
            isOnlineSale: table.isOnlineSale,
            ...(orderCallTableName && {
              activityTableName: orderCallTableName,
            }),
          }}
          topClassName="flex flex-col gap-0 "
          cancelButtonLabel="Cancel"
          generalClassName="overflow-scroll min-w-[60%] min-h-[60%]"
          buttonName={t("Create")}
          stickyFooterButtons={true}
        />
      )}

      {/* buttom buttons */}
      <div
        className={`${bgColor} rounded-bl-md rounded-br-md px-4 lg:px-6 lg:py-4 py-6 flex items-center justify-end mb-2  h-9`}
      >
        <div className="justify-end w-3/4 gap-6 sm:gap-2 flex lg:hidden lg:group-hover:flex ">
          {table.type !== TableTypes.ACTIVITY && (
            <Tooltip content={t("Table Combine")}>
              <span>
                <CardAction
                  onClick={() => setIsTableCombineOpen(true)}
                  IconComponent={BsWrenchAdjustableCircle}
                />
              </span>
            </Tooltip>
          )}
          {table.type !== TableTypes.ACTIVITY && (
            <Tooltip content={t("Table Transfer")}>
              <span>
                <CardAction
                  onClick={() => setIsTableTransferOpen(true)}
                  IconComponent={RiFileTransferFill}
                />
              </span>
            </Tooltip>
          )}
          {table.type === TableTypes.ACTIVITY && (
            <Tooltip content={t("Add Table")}>
              <span>
                <CardAction
                  onClick={() => setIsAddActivityTableOpen(true)}
                  IconComponent={MdOutlineAddCircleOutline}
                />
              </span>
            </Tooltip>
          )}
          <Tooltip content={t("Delete")}>
            <span>
              <CardAction
                onClick={() => setIsDeleteConfirmationDialogOpen(true)}
                IconComponent={TrashIcon}
              />
            </span>
          </Tooltip>
        </div>
      </div>

      {isOrderPaymentModalOpen && (
        <OrderPaymentModal
          tableId={table._id}
          tables={tables}
          close={() => {
            setExpandedRows({});
            resetOrderContext();
            setIsOrderPaymentModalOpen(false);
          }}
          tableOrdersProp={tableOrders}
          tableCollectionsProp={tableCollections}
        />
      )}
      {isTableCombineOpen && (
        <GenericAddEditPanel
          isOpen={isTableCombineOpen}
          close={() => setIsTableCombineOpen(false)}
          inputs={tableCombineInputs}
          formKeys={tableCombineFormKeys}
          submitItem={combineTable as any}
          submitFunction={() => {
            combineTable({
              orders: tableOrders,
              oldTableId: table._id,
              transferredTableId: Number(tableCombineForm.table),
            });
          }}
          isCreateConfirmationDialogExist={true}
          createConfirmationDialogHeader={t("Transfer Combine")}
          createConfirmationDialogText={t("Are you sure to combine the table?")}
          setForm={setTableCombineForm}
          topClassName="flex flex-col gap-2 "
        />
      )}
      {isTableTransferOpen && (
        <GenericAddEditPanel
          isOpen={isTableTransferOpen}
          close={() => setIsTableTransferOpen(false)}
          inputs={tableTransferInputs}
          formKeys={tableTransferFormKeys}
          submitItem={transferTable as any}
          submitFunction={() => {
            transferTable({
              orders: tableOrders,
              oldTableId: table._id,
              transferredTableName: tableTransferForm.table,
            });
          }}
          isCreateConfirmationDialogExist={true}
          createConfirmationDialogHeader={t("Transfer Transfer")}
          createConfirmationDialogText={t(
            "Are you sure to transfer the table?"
          )}
          setForm={setTableTransferForm}
          topClassName="flex flex-col gap-2 "
        />
      )}
      {isAddActivityTableOpen && (
        <GenericAddEditPanel
          isOpen={isAddActivityTableOpen}
          close={() => setIsAddActivityTableOpen(false)}
          inputs={activityTableInputs}
          formKeys={activityTableFormKeys}
          submitItem={updateTable as any}
          submitFunction={() => {
            const newTableNames = [
              ...(table?.tables || []),
              ...activityTableForm.name,
            ];
            updateTable({
              id: table._id,
              updates: {
                tables: newTableNames,
              },
            });
          }}
          setForm={setActivityTableForm}
          topClassName="flex flex-col gap-2 "
        />
      )}
      {isTableNameEditConfirmationDialogOpen && (
        <ConfirmationDialog
          isOpen={isTableNameEditConfirmationDialogOpen}
          close={() => setIsTableNameEditConfirmationDialogOpen(false)}
          confirm={() => {
            updateTable({
              id: table._id,
              updates: {
                name: table?.name,
              },
            });
            setIsTableNameEditConfirmationDialogOpen(false);
          }}
          title={t("Edit Table Name")}
          text={t("Are you sure to change the table name?")}
        />
      )}
    </div>
  );
}
