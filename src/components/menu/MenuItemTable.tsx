import { format } from "date-fns";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CiCirclePlus } from "react-icons/ci";
import { FaRegStar, FaStar } from "react-icons/fa";
import { FiEdit } from "react-icons/fi";
import { HiOutlineTrash } from "react-icons/hi2";
import {
  IoCheckmark,
  IoChevronDown,
  IoChevronUp,
  IoCloseOutline,
} from "react-icons/io5";
import { useFilterContext } from "../../context/Filter.context";
import { useGeneralContext } from "../../context/General.context";
import { useUserContext } from "../../context/User.context";
import { NO_IMAGE_URL } from "../../navigation/constants";
import { ItemGroup } from "../../pages/Menu";
import {
  AccountProduct,
  ActionEnum,
  DisabledConditionEnum,
  MenuItem,
  MenuPopular,
  TURKISHLIRA,
} from "../../types";
import { UpdatePayload } from "../../utils/api";
import { useGetAccountBrands } from "../../utils/api/account/brand";
import { useGetAccountExpenseTypes } from "../../utils/api/account/expenseType";
import {
  useAccountProductMutations,
  useGetAllAccountProducts,
} from "../../utils/api/account/product";
import { useGetAccountVendors } from "../../utils/api/account/vendor";
import { useMatchHepsiburadaItemsByBarcodeMutation } from "../../utils/api/hepsiburada";
import { AMAZON_CHANNEL } from "../../utils/api/amazon";
import { IDEFIX_CHANNEL } from "../../utils/api/idefix";
import { useGetStoreLocations } from "../../utils/api/location";
import { useMatchMarketplaceItemsByBarcodeMutation } from "../../utils/api/marketplace";
import { useGetAllCategories } from "../../utils/api/menu/category";
import {
  useCreateMultipleShopifyProductMutation,
  useGetAllMenuItems,
  useMenuItemMutations,
  useUpdateBulkItemsMutation,
  useUpdateItemsOrderMutation,
  useUpdateItemsSlugsMutation,
} from "../../utils/api/menu/menu-item";
import { usePopularMutations } from "../../utils/api/menu/popular";
import { N11_CHANNEL } from "../../utils/api/n11";
import { useGetOrderDiscounts } from "../../utils/api/order/orderDiscount";
import { useGetDisabledConditions } from "../../utils/api/panelControl/disabledCondition";
import { formatPrice } from "../../utils/formatPrice";
import { getItem } from "../../utils/getItem";
import { itemBelongsToMenuCategory } from "../../utils/menuItemCategories";
import { CheckSwitch } from "../common/CheckSwitch";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import ButtonTooltip from "../panelComponents/Tables/ButtonTooltip";
import GenericTable from "../panelComponents/Tables/GenericTable";
import ButtonFilter from "../panelComponents/common/ButtonFilter";
import SwitchButton from "../panelComponents/common/SwitchButton";
import {
  FormKeyTypeEnum,
  InputTypes,
  RowKeyType,
} from "../panelComponents/shared/types";

type Props = {
  singleItemGroup: ItemGroup;
  popularItems: MenuPopular[];
};

const MenuItemTable = ({ singleItemGroup, popularItems }: Props) => {
  const { t } = useTranslation();
  const { user } = useUserContext();
  const { selectedRows, setSelectedRows, setIsSelectionActive } =
    useGeneralContext();
  const products = useGetAllAccountProducts();
  const {
    setSelectedMenuItem,
    isShownInMenu,
    setIsShownInMenu,
    // isMenuShowIkasCategories,
    // setIsMenuShowIkasCategories,
    isMenuLocationEdit,
    setIsMenuLocationEdit,
  } = useGeneralContext();
  const { deleteItem, updateItem, updateItemAsync, createItem } =
    useMenuItemMutations();
  const expenseTypes = useGetAccountExpenseTypes();
  const brands = useGetAccountBrands();
  const discounts = useGetOrderDiscounts();
  const categories = useGetAllCategories();
  const locations = useGetStoreLocations();
  const items = useGetAllMenuItems();
  const {
    showDeletedItems,
    setShowDeletedItems,
    showMenuBarcodeInfo,
    setShowMenuBarcodeInfo,
    showMenuCostPrices,
    setShowMenuCostPrices,
  } = useFilterContext();
  const { mutate: updateBulkItems } = useUpdateBulkItemsMutation();
  const { mutate: updateItemsSlugs } = useUpdateItemsSlugsMutation();
  const [isEditSelectionCompeted, setIsEditSelectionCompeted] = useState(false);
  // const productCategories = useGetIkasCategories();
  const vendors = useGetAccountVendors();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isProductAddModalOpen, setIsProductAddModalOpen] = useState(false);
  // const ikasCategories = useGetIkasCategories();
  const { mutate: updateItemsOrder } = useUpdateItemsOrderMutation();
  const { createPopular, deletePopular } = usePopularMutations();
  // const { mutate: createMultipleIkasProduct } =
  //   useCreateMultipleIkasProductMutation();
  const { mutate: createMultipleShopifyProduct } =
    useCreateMultipleShopifyProductMutation();
  const { mutateAsync: matchHepsiburadaByBarcodeAsync } =
    useMatchHepsiburadaItemsByBarcodeMutation();
  const { mutateAsync: matchN11ByBarcodeAsync } =
    useMatchMarketplaceItemsByBarcodeMutation(N11_CHANNEL);
  const { mutateAsync: matchIdefixByBarcodeAsync } =
    useMatchMarketplaceItemsByBarcodeMutation(IDEFIX_CHANNEL);
  const { mutateAsync: matchAmazonByBarcodeAsync } =
    useMatchMarketplaceItemsByBarcodeMutation(AMAZON_CHANNEL);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const initialBulkInputForm = {
    productCategories: [],
    price: 0,
    isDaVinciGame: false,
    bulkEditSelection: [],
  };
  const [bulkInputForm, setBulkInputForm] = useState({
    ...initialBulkInputForm,
  });
  const [isAddCollapsibleOpen, setIsAddCollapsibleOpen] = useState(false);
  const [openDescriptionId, setOpenDescriptionId] = useState<number | null>(
    null
  );
  const [form, setForm] = useState({
    product: "",
    quantity: 0,
  });
  const [
    isCloseAllConfirmationDialogOpen,
    setIsCloseAllConfirmationDialogOpen,
  ] = useState(false);
  const [rowToAction, setRowToAction] = useState<MenuItem>();
  const { createAccountProduct } = useAccountProductMutations();
  const [productInputForm, setProductInputForm] = useState({
    brand: [],
    vendor: [],
    expenseType: [],
  });
  const disabledConditions = useGetDisabledConditions();

  const menuPageDisabledCondition = useMemo(() => {
    return getItem(DisabledConditionEnum.MENU, disabledConditions);
  }, [disabledConditions]);

  const usedItems = useMemo(() => {
    return showDeletedItems
      ? items.filter((item) =>
          itemBelongsToMenuCategory(item, singleItemGroup.category._id)
        )
      : singleItemGroup?.items;
  }, [showDeletedItems, items, singleItemGroup]);

  const rows = useMemo(() => {
    return usedItems?.map((item) => {
      const suggestedDiscountName = item?.suggestedDiscount
        ?.map(
          (suggestedDiscount) =>
            discounts.find((discount) => discount._id === suggestedDiscount)
              ?.name
        )
        .filter(Boolean)
        .join(", ");
      return {
        ...item,
        suggestedDiscountName: suggestedDiscountName
          ? suggestedDiscountName
          : "",
        createdAt: item?.createdAt ? item?.createdAt : "",
        formattedCreatedAt: item?.createdAt
          ? format(item?.createdAt, "dd/MM/yyyy")
          : "",
        matchedProductName: getItem(item?.matchedProduct, products)?.name,
        collapsible: {
          collapsibleHeader: t("Ingredients"),
          collapsibleColumns: [
            { key: t("Product"), isSortable: true },
            { key: t("Quantity"), isSortable: true },
            ...(!showMenuCostPrices ||
            menuPageDisabledCondition?.actions?.some(
              (ac) =>
                ac.action === ActionEnum.SHOWPRICES &&
                user?.role?._id &&
                !ac?.permissionsRoles?.includes(user?.role?._id)
            )
              ? []
              : [{ key: t("Cost"), isSortable: true }]),
            { key: t("Decrement Stock"), isSortable: false },
            {
              key: t("Action"),
              isSortable: false,
              className: "text-center",
            },
          ],
          collapsibleRows: item?.itemProduction?.map((itemProduction) => ({
            product: itemProduction.product,
            name: products?.find(
              (product: AccountProduct) =>
                product._id === itemProduction.product
            )?.name,
            ...(!showMenuCostPrices ||
            menuPageDisabledCondition?.actions?.some(
              (ac) =>
                ac.action === ActionEnum.SHOWPRICES &&
                user?.role?._id &&
                !ac?.permissionsRoles?.includes(user?.role?._id)
            )
              ? {}
              : {
                  price: formatPrice(
                    (products?.find(
                      (product) => product._id === itemProduction.product
                    )?.unitPrice ?? 0) * itemProduction.quantity
                  ),
                }),
            quantity: itemProduction.quantity,
            ...(menuPageDisabledCondition?.actions?.some(
              (ac) =>
                ac.action === ActionEnum.SHOWPRICES &&
                user?.role?._id &&
                !ac?.permissionsRoles?.includes(user?.role?._id)
            )
              ? {}
              : {
                  isDecrementStock: itemProduction?.isDecrementStock,
                }),
          })),
          collapsibleRowKeys: [
            { key: "name" },
            { key: "quantity" },
            ...(!showMenuCostPrices ||
            menuPageDisabledCondition?.actions?.some(
              (ac) =>
                ac.action === ActionEnum.SHOWPRICES &&
                user?.role?._id &&
                !ac?.permissionsRoles?.includes(user?.role?._id)
            )
              ? []
              : [{ key: "price" }]),
            {
              key: "isDecrementStock",
              node: (row: any) => {
                return (
                  <div className="ml-6">
                    <CheckSwitch
                      checked={row?.isDecrementStock}
                      onChange={() => {
                        updateItem({
                          id: item?._id,
                          updates: {
                            ...item,
                            itemProduction: item?.itemProduction?.map(
                              (itemProduction) => {
                                if (itemProduction.product === row?.product) {
                                  return {
                                    ...itemProduction,
                                    isDecrementStock:
                                      !itemProduction.isDecrementStock,
                                  };
                                } else {
                                  return itemProduction;
                                }
                              }
                            ),
                          },
                        });
                      }}
                    />
                  </div>
                );
              },
            },
          ],
        },
      };
    });
  }, [
    usedItems,
    discounts,
    products,
    t,
    menuPageDisabledCondition,
    user,
    updateItem,
    showMenuCostPrices,
  ]);

  const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState(false);

  function handleLocationUpdate(item: MenuItem, location: number) {
    const newLocations = item?.locations || [];
    // Add if it doesn't exist, remove otherwise
    const index = newLocations.indexOf(location);
    if (index === -1) {
      newLocations.push(location);
    } else {
      newLocations.splice(index, 1);
    }
    updateItem({
      id: item?._id,
      updates: {
        ...item,
        locations: newLocations,
      },
    });
  }

  const collapsibleInputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "product",
        label: t("Product"),
        options: products
          .filter(
            (product) =>
              !rowToAction?.itemProduction?.find(
                (item) => item?.product === product._id
              )
          )
          .map((product) => ({
            value: product._id,
            label: product.name,
          })),
        placeholder: t("Product"),
        required: true,
      },
      {
        type: InputTypes.NUMBER,
        formKey: "quantity",
        label: t("Quantity"),
        placeholder: t("Quantity"),
        required: true,
      },
      {
        type: InputTypes.CHECKBOX,
        formKey: "isDecrementStock",
        label: t("Decrement Stock"),
        placeholder: t("Decrement Stock"),
        required: true,
        isTopFlexRow: true,
      },
    ],
    [t, products, rowToAction]
  );

  const collapsibleFormKeys = useMemo(
    () => [
      { key: "product", type: FormKeyTypeEnum.STRING },
      { key: "quantity", type: FormKeyTypeEnum.NUMBER },
      { key: "isDecrementStock", type: FormKeyTypeEnum.BOOLEAN },
    ],
    []
  );

  const bulkEditSelectionsOptions = useMemo(
    () => [
      // {
      //   _id: "productCategories",
      //   label: t("Ikas Category"),
      // },
      {
        _id: "price",
        label: t("Price"),
      },
      {
        _id: "isDaVinciGame",
        label: t("Da Vinci Game"),
      },
    ],
    [t]
  );

  const bulkEditInputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "bulkEditSelection",
        label: t("Edit Option Selection"),
        options: bulkEditSelectionsOptions.map((selection) => ({
          value: selection._id,
          label: selection.label,
        })),
        placeholder: t("Edit Option Selection"),
        required: true,
        isMultiple: true,
        isDisabled: isEditSelectionCompeted,
      },
      // {
      //   type: InputTypes.SELECT,
      //   formKey: "productCategories",
      //   label: t("Ikas Category"),
      //   options: ikasCategories?.map((category) => ({
      //     value: category._id,
      //     label: category.name,
      //   })),
      //   placeholder: t("Ikas Category"),
      //   required: false,
      //   isMultiple: true,
      //   isDisabled:
      //     !isEditSelectionCompeted ||
      //     !(bulkInputForm?.bulkEditSelection as string[])?.includes(
      //       "productCategories"
      //     ),
      // },
      {
        type: InputTypes.NUMBER,
        formKey: "price",
        label: `${t("Price")}`,
        placeholder: `${t("Price")}`,
        isDisabled:
          !isEditSelectionCompeted ||
          !(bulkInputForm?.bulkEditSelection as string[])?.includes("price"),
        required: false,
      },
      {
        type: InputTypes.CHECKBOX,
        formKey: "isDaVinciGame",
        label: t("Da Vinci Game"),
        placeholder: t("Da Vinci Game"),
        isDisabled:
          !isEditSelectionCompeted ||
          !(bulkInputForm?.bulkEditSelection as string[])?.includes(
            "isDaVinciGame"
          ),
        required: false,
      },
    ],
    [
      t,
      bulkEditSelectionsOptions,
      // ikasCategories,
      isEditSelectionCompeted,
      bulkInputForm,
    ]
  );

  const bulkEditFormKeys = useMemo(
    () => [
      { key: "bulkEditSelection", type: FormKeyTypeEnum.STRING },
      // { key: "productCategories", type: FormKeyTypeEnum.STRING },
      { key: "price", type: FormKeyTypeEnum.NUMBER },
      { key: "isDaVinciGame", type: FormKeyTypeEnum.BOOLEAN },
    ],
    []
  );

  const productInputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "expenseType",
        label: t("Expense Type"),
        options: expenseTypes.map((expenseType) => ({
          value: expenseType._id,
          label: expenseType.name,
        })),
        placeholder: t("Expense Type"),
        isMultiple: true,
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "vendor",
        label: t("Vendor"),
        options: vendors.map((vendor) => ({
          value: vendor._id,
          label: vendor.name,
        })),
        placeholder: t("Vendor"),
        isMultiple: true,
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "brand",
        label: t("Brand"),
        options: brands.map((brand) => ({
          value: brand._id,
          label: brand.name,
        })),
        placeholder: t("Brand"),
        isMultiple: true,
        required: false,
      },
    ],
    [t, expenseTypes, vendors, brands]
  );

  const productFormKeys = useMemo(
    () => [
      { key: "expenseType", type: FormKeyTypeEnum.STRING },
      { key: "vendor", type: FormKeyTypeEnum.STRING },
      { key: "brand", type: FormKeyTypeEnum.STRING },
    ],
    []
  );

  // these are the inputs for the add item modal
  const inputs = useMemo(
    () => [
      {
        type: InputTypes.TEXT,
        formKey: "name",
        label: t("Name"),
        placeholder: t("Name"),
        required: true,
      },
      {
        type: InputTypes.TEXTAREA,
        formKey: "description",
        label: t("Description"),
        placeholder: t("Description"),
        required: false,
      },
      {
        type: InputTypes.NUMBER,
        formKey: "price",
        label: `${t("Price")}`,
        placeholder: `${t("Price")}`,
        required: true,
      },
      {
        type: InputTypes.NUMBER,
        formKey: "onlinePrice",
        label: `${t("Online Price")}`,
        placeholder: `${t("Online Price")}`,
        required: singleItemGroup?.category?.isOnlineOrder ?? false,
        isDisabled: !singleItemGroup?.category?.isOnlineOrder,
      },
      {
        type: InputTypes.NUMBER,
        formKey: "referencePrice",
        label: t("Reference Price"),
        placeholder: rowToAction?.price
          ? t("referencePricePlaceholder", { price: rowToAction.price })
          : t("Reference Price"),
        required: false,
      },
      {
        type: InputTypes.SELECT,
        formKey: "category",
        label: t("Category"),
        options: categories.map((category) => ({
          value: category._id,
          label: category.name,
        })),
        placeholder: t("Category"),
        required: false,
        isDisabled: isAddModalOpen,
      },
      {
        type: InputTypes.SELECT,
        formKey: "additionalCategories",
        label: t("Additional categories"),
        options: categories.map((category) => ({
          value: category._id,
          label: category.name,
        })),
        placeholder: t("Additional categories"),
        required: false,
        isMultiple: true,
      },
      // {
      //   type: InputTypes.NUMBER,
      //   formKey: "ikasDiscountedPrice",
      //   label: `${t("Ikas Discounted Price")}`,
      //   placeholder: `${t("Ikas Discounted Price")}`,
      //   required: false,
      //   isDisabled: !singleItemGroup?.category?.isOnlineOrder,
      // },
      {
        type: InputTypes.IMAGE,
        formKey: "imageUrl",
        label: "Image",
        required: false,
        folderName: "menu",
      },
      {
        type: InputTypes.SELECT,
        formKey: "suggestedDiscount",
        label: t("Suggested Discount"),
        options: discounts.map((discount) => ({
          value: discount._id,
          label: discount.name,
        })),
        isMultiple: true,
        placeholder: t("Suggested Discount"),
        required: false,
      },
      {
        type: InputTypes.SELECT,
        formKey: "matchedProduct",
        label: t("Matched Product"),
        options: products.map((product) => ({
          value: product._id,
          label: product.name,
        })),
        placeholder: t("Matched Product"),
        required: false,
      },
      // {
      //   type: InputTypes.SELECT,
      //   formKey: "productCategories",
      //   label: t("Product Categories"),
      //   options: productCategories.map((productCategory) => ({
      //     value: productCategory._id,
      //     label: productCategory.name,
      //   })),
      //   placeholder: t("Product Categories"),
      //   isMultiple: true,
      //   required: false,
      // },
      // {
      //   type: InputTypes.TEXT,
      //   formKey: "ikasId",
      //   label: "Ikas ID",
      //   placeholder: "Ikas ID",
      //   required: false,
      // },
      {
        type: InputTypes.TEXT,
        formKey: "shopifyId",
        label: "Shopify ID",
        placeholder: "Shopify ID",
        required: false,
      },
      {
        type: InputTypes.TEXT,
        formKey: "trendyolBarcode",
        label: "Trendyol Barkodu",
        placeholder: "Trendyol Barkodu",
        required: false,
      },
      {
        type: InputTypes.TEXT,
        formKey: "hepsiBuradaSku",
        label: "Hepsi Burada Sku",
        placeholder: "Hepsi Burada Sku",
        required: false,
      },
      {
        type: InputTypes.TEXT,
        formKey: "n11StockCode",
        label: "n11 Stok Kodu",
        placeholder: "n11 Stok Kodu",
        required: false,
      },
      {
        type: InputTypes.TEXT,
        formKey: "idefixBarcode",
        label: "idefix Barkodu",
        placeholder: "idefix Barkodu",
        required: false,
      },
      {
        type: InputTypes.TEXT,
        formKey: "amazonSku",
        label: t("Amazon Sku"),
        placeholder: t("Amazon Sku"),
        required: false,
      },
      {
        type: InputTypes.TEXT,
        formKey: "sku",
        label: "Sku",
        placeholder: "Sku",
        required: false,
      },

      {
        type: InputTypes.TEXT,
        formKey: "barcode",
        label: t("Barcode"),
        placeholder: t("Barcode"),
        required: false,
      },
      {
        type: InputTypes.CHECKBOX,
        formKey: "isDaVinciGame",
        label: t("Da Vinci Game"),
        placeholder: t("Da Vinci Game"),
        required: false,
      },
      {
        type: InputTypes.CHECKBOX,
        formKey: "isNeotroyGame",
        label: t("Neotroy Game"),
        placeholder: t("Neotroy Game"),
        required: false,
      },
      {
        type: InputTypes.CHECKBOX,
        formKey: "isPreOrder",
        label: t("Pre Order"),
        placeholder: t("Pre Order"),
        required: false,
      },
      ...(singleItemGroup?.category?.isLimitedTime
        ? [
            {
              type: InputTypes.DATE,
              formKey: "startDate",
              label: t("Start Date"),
              placeholder: t("Start Date"),
              required: false,
            },
            {
              type: InputTypes.DATE,
              formKey: "endDate",
              label: t("End Date"),
              placeholder: t("End Date"),
              required: false,
            },
          ]
        : []),
    ],
    [t, singleItemGroup, discounts, products, categories, rowToAction]
  );

  const formKeys = useMemo(
    () => [
      { key: "name", type: FormKeyTypeEnum.STRING },
      { key: "description", type: FormKeyTypeEnum.STRING },
      { key: "price", type: FormKeyTypeEnum.NUMBER },
      { key: "onlinePrice", type: FormKeyTypeEnum.NUMBER },
      { key: "referencePrice", type: FormKeyTypeEnum.NUMBER },
      { key: "category", type: FormKeyTypeEnum.NUMBER },
      { key: "additionalCategories", type: FormKeyTypeEnum.ARRAY },
      // { key: "ikasDiscountedPrice", type: FormKeyTypeEnum.NUMBER },
      { key: "imageUrl", type: FormKeyTypeEnum.STRING },
      { key: "suggestedDiscount", type: FormKeyTypeEnum.STRING },
      { key: "matchedProduct", type: FormKeyTypeEnum.STRING },
      { key: "productCategories", type: FormKeyTypeEnum.STRING },
      // { key: "ikasId", type: FormKeyTypeEnum.STRING },
      { key: "shopifyId", type: FormKeyTypeEnum.STRING },
      { key: "trendyolBarcode", type: FormKeyTypeEnum.STRING },
      { key: "hepsiBuradaSku", type: FormKeyTypeEnum.STRING },
      { key: "n11StockCode", type: FormKeyTypeEnum.STRING },
      { key: "idefixBarcode", type: FormKeyTypeEnum.STRING },
      { key: "amazonSku", type: FormKeyTypeEnum.STRING },
      { key: "sku", type: FormKeyTypeEnum.STRING },
      { key: "barcode", type: FormKeyTypeEnum.STRING },
      { key: "isDaVinciGame", type: FormKeyTypeEnum.BOOLEAN },
      { key: "isNeotroyGame", type: FormKeyTypeEnum.BOOLEAN },
      { key: "isPreOrder", type: FormKeyTypeEnum.BOOLEAN },
      { key: "startDate", type: FormKeyTypeEnum.STRING },
      { key: "endDate", type: FormKeyTypeEnum.STRING },
    ],
    []
  );

  // these are the columns and rowKeys for the table
  const { columns, rowKeys } = useMemo(() => {
    const cols = [
      { key: t("Action"), isSortable: false },
      { key: "", isSortable: false },
      { key: t("Name"), isSortable: true },
      { key: t("Description"), isSortable: true },
      { key: `${t("Price")}`, isSortable: true },
      ...(singleItemGroup?.category?.isOnlineOrder
        ? [{ key: `${t("Online Price")}`, isSortable: true }]
        : []),
      // ...(singleItemGroup?.category?.isOnlineOrder
      //   ? [{ key: `${t("Ikas Discounted Price")}`, isSortable: true }]
      //   : []),
      ...(!showMenuCostPrices ||
      menuPageDisabledCondition?.actions?.some(
        (ac) =>
          ac.action === ActionEnum.SHOWPRICES &&
          user?.role?._id &&
          !ac?.permissionsRoles?.includes(user?.role?._id)
      )
        ? []
        : [{ key: t("Cost"), isSortable: false }]),
      // ...(isMenuShowIkasCategories
      //   ? [{ key: t("Ikas Categories"), isSortable: false }]
      //   : []),
      // { key: "Ikas ID", isSortable: true },
      { key: "Shopify ID", isSortable: true },
      { key: t("Trendyol Barcode"), isSortable: false },
      { key: t("Hepsi Burada Sku"), isSortable: false },
      { key: t("n11 Barcode"), isSortable: false },
      { key: t("idefix Barcode"), isSortable: false },
      { key: t("Amazon Sku"), isSortable: false },
      { key: t("Created At"), isSortable: true },
      ...(showMenuBarcodeInfo
        ? [
            { key: t("Barcode"), isSortable: true },
            { key: t("Sku"), isSortable: true },
          ]
        : []),
      { key: t("Suggested Discount"), isSortable: false },
      { key: t("Matched Product"), isSortable: false },
      ...(singleItemGroup?.category?.isLimitedTime
        ? [
            { key: t("Start Date"), isSortable: true },
            { key: t("End Date"), isSortable: true },
          ]
        : []),
      { key: t("Shown In Menu"), isSortable: false },
      // { key: t("Auto Served"), isSortable: false },
      { key: t("Auto Prepared"), isSortable: false },
      { key: t("Da Vinci Game"), isSortable: false },
      { key: t("Neotroy Game"), isSortable: false },
      { key: t("Pre Order"), isSortable: false },
    ];

    const keys: RowKeyType<MenuItem & { formattedCreatedAt?: string }>[] = [
      { key: "imageUrl", isImage: true, className: "min-w-24 " },
      {
        key: "name",
        node: (item: MenuItem) => {
          return (
            <p
              className="text-blue-700  w-fit  cursor-pointer hover:text-blue-500 transition-transform"
              onClick={() => {
                const foundItem = getItem(item._id, items);
                if (foundItem) {
                  setSelectedMenuItem(foundItem);
                  window.scrollTo(0, 0);
                }
              }}
            >
              {item.name}
            </p>
          );
        },
      },
      {
        key: "description",
        className: "min-w-48 pr-1",
        node: (item: MenuItem) => {
          if (!item?.description) return null;
          const DESCRIPTION_PREVIEW_LENGTH = 40;
          const description = item.description;
          const isTruncatable = description.length > DESCRIPTION_PREVIEW_LENGTH;
          const isOpen = openDescriptionId === item._id;
          const previewText = isTruncatable
            ? `${description.slice(0, DESCRIPTION_PREVIEW_LENGTH).trimEnd()}...`
            : description;
          return (
            <div className="max-w-64 whitespace-pre-wrap">
              {isOpen ? description : previewText}
              {isTruncatable && (
                <button
                  onClick={() => setOpenDescriptionId(isOpen ? null : item._id)}
                  className="inline-flex items-center align-text-bottom text-xl text-gray-700 hover:text-blue-500"
                >
                  {isOpen ? <IoChevronUp /> : <IoChevronDown />}
                </button>
              )}
            </div>
          );
        },
      },
      {
        key: "price",
        node: (item: MenuItem) => {
          return `${item?.price} ₺`;
        },
      },
      ...(singleItemGroup?.category?.isOnlineOrder
        ? [
            {
              key: "onlinePrice",
              node: (item: MenuItem) => {
                return `${
                  item?.onlinePrice ? item?.onlinePrice + TURKISHLIRA : "-"
                } `;
              },
            },
          ]
        : []),
      // ...(singleItemGroup?.category?.isOnlineOrder
      //   ? [
      //       {
      //         key: "ikasDiscountedPrice",
      //         node: (item: MenuItem) => {
      //           return `${
      //             item?.ikasDiscountedPrice
      //               ? item?.ikasDiscountedPrice + TURKISHLIRA
      //               : "-"
      //           } `;
      //         },
      //       },
      //     ]
      //   : []),
      ...(!showMenuCostPrices ||
      menuPageDisabledCondition?.actions?.some(
        (ac) =>
          ac.action === ActionEnum.SHOWPRICES &&
          user?.role?._id &&
          !ac?.permissionsRoles?.includes(user?.role?._id)
      )
        ? []
        : [
            {
              key: "cost",
              node: (item: MenuItem) => {
                const total =
                  item?.itemProduction?.reduce((acc, curr) => {
                    const product = products?.find(
                      (product) => product._id === curr.product
                    );
                    const unitPrice = product?.unitPrice ?? 0;
                    return acc + unitPrice * curr.quantity;
                  }, 0) ?? 0;

                return total === 0 ? "-" : `${formatPrice(total)} ₺`;
              },
            },
          ]),
      // ...(isMenuShowIkasCategories
      //   ? [
      //       {
      //         key: "productCategories",
      //         node: (item: MenuItem) => {
      //           return item?.productCategories
      //             ?.map((productCategory) => {
      //               const foundProductCategory = getItem(
      //                 productCategory,
      //                 productCategories
      //               );
      //               return foundProductCategory?.name;
      //             })
      //             ?.join(", ");
      //         },
      //       },
      //     ]
      //   : []),
      // {
      //   key: "ikasId",
      //   className: "min-w-32 pr-1",
      // },
      {
        key: "shopifyId",
        className: "min-w-32 pr-1",
      },
      { key: "trendyolBarcode", className: "min-w-32 pr-1" },
      { key: "hepsiBuradaSku", className: "min-w-32 pr-1" },
      {
        key: "n11StockCode",
        className: "min-w-32 pr-1",
        // n11 ürünü GTIN ile eşleşir; GTIN bizdeki barkoddur.
        node: (row: MenuItem) => (row.n11StockCode ? row.barcode : ""),
      },
      { key: "idefixBarcode", className: "min-w-32 pr-1" },
      { key: "amazonSku", className: "min-w-32 pr-1" },
      {
        key: "createdAt",
        node: (row: MenuItem & { formattedCreatedAt?: string }) => {
          return row?.formattedCreatedAt;
        },
      },
      ...(showMenuBarcodeInfo ? [{ key: "barcode" }, { key: "sku" }] : []),
      { key: "suggestedDiscountName" },
      { key: "matchedProductName" },
      ...(singleItemGroup?.category?.isLimitedTime
        ? [{ key: "startDate" }, { key: "endDate" }]
        : []),
      {
        key: "shownInMenu",
        node: (row: MenuItem) => {
          if (isShownInMenu) {
            return (
              <CheckSwitch
                checked={row?.shownInMenu ?? false}
                onChange={() => {
                  updateItem({
                    id: row._id,
                    updates: {
                      ...row,
                      shownInMenu: !row.shownInMenu,
                    },
                  });
                }}
              />
            );
          }
          return row?.shownInMenu ? (
            <IoCheckmark className="text-blue-500 text-2xl" />
          ) : (
            <IoCloseOutline className="text-red-800 text-2xl" />
          );
        },
      },
      // {
      //   key: "isAutoServed",
      //   node: (row: MenuItem) => {
      //     return (
      //       <CheckSwitch
      //         checked={row?.isAutoServed ?? false}
      //         onChange={() => {
      //           updateItem({
      //             id: row._id,
      //             updates: {
      //               ...row,
      //               isAutoServed: !row.isAutoServed,
      //             },
      //           });
      //         }}
      //       />
      //     );
      //   },
      // },
      {
        key: "isAutoPrepared",
        node: (row: MenuItem) => {
          return (
            <CheckSwitch
              checked={row?.isAutoPrepared ?? false}
              onChange={() => {
                updateItem({
                  id: row._id,
                  updates: {
                    ...row,
                    isAutoPrepared: !row.isAutoPrepared,
                  },
                });
              }}
            />
          );
        },
      },
      {
        key: "isDaVinciGame",
        node: (row: MenuItem) => {
          return (
            <CheckSwitch
              checked={row?.isDaVinciGame ?? false}
              onChange={() => {
                updateItem({
                  id: row._id,
                  updates: {
                    ...row,
                    isDaVinciGame: !row.isDaVinciGame,
                  },
                });
              }}
            />
          );
        },
      },
      {
        key: "isNeotroyGame",
        node: (row: MenuItem) => {
          return (
            <CheckSwitch
              checked={row?.isNeotroyGame ?? false}
              onChange={() => {
                updateItem({
                  id: row._id,
                  updates: {
                    ...row,
                    isNeotroyGame: !row.isNeotroyGame,
                  },
                });
              }}
            />
          );
        },
      },
      {
        key: "isPreOrder",
        node: (row: MenuItem) => {
          return (
            <CheckSwitch
              checked={row?.isPreOrder ?? false}
              onChange={() => {
                updateItem({
                  id: row._id,
                  updates: {
                    ...row,
                    isPreOrder: !row.isPreOrder,
                  },
                });
              }}
            />
          );
        },
      },
    ];

    const insertIndex = 3;
    for (const location of locations) {
      if (singleItemGroup?.category?.locations?.includes(location._id)) {
        // cols'un başında "Action" sütunu var, keys'te karşılığı yok
        cols.splice(insertIndex + 1, 0, {
          key: location.name,
          isSortable: false,
        });
        keys.splice(insertIndex, 0, {
          key: location.name,
          node: (row: MenuItem) => {
            const isExist = row?.locations?.includes(location._id);
            if (isMenuLocationEdit) {
              return (
                <CheckSwitch
                  checked={isExist}
                  onChange={() => handleLocationUpdate(row, location._id)}
                />
              );
            }
            return isExist ? (
              <IoCheckmark className="text-blue-500 text-2xl" />
            ) : (
              <IoCloseOutline className="text-red-800 text-2xl" />
            );
          },
        });
      }
    }

    return { columns: cols, rowKeys: keys };
  }, [
    t,
    singleItemGroup,
    menuPageDisabledCondition,
    user,
    // isMenuShowIkasCategories,
    showMenuBarcodeInfo,
    showMenuCostPrices,
    items,
    setSelectedMenuItem,
    products,
    // productCategories,
    isShownInMenu,
    updateItem,
    locations,
    isMenuLocationEdit,
    openDescriptionId,
  ]);

  const addButton = useMemo(
    () => ({
      name: t(`Add Item`),
      isModal: true,
      modal: (
        <GenericAddEditPanel
          isOpen={isAddModalOpen}
          close={() => setIsAddModalOpen(false)}
          inputs={inputs}
          formKeys={formKeys}
          submitItem={(payload) => createItem(payload as Partial<MenuItem>)}
          constantValues={{
            category: singleItemGroup?.category._id,
            locations: [1, 2],
            additionalCategories: [],
          }}
          folderName="menu"
          generalClassName="overflow-scroll min-w-[90%] min-h-[95%]"
          anotherPanelTopClassName=""
          topClassName="flex flex-col gap-2"
          nonImageInputsClassName="grid grid-cols-1 sm:grid-cols-2 gap-4"
        />
      ),
      isModalOpen: isAddModalOpen,
      setIsModal: setIsAddModalOpen,
      isPath: false,
      icon: null,
      className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500",
      isDisabled: menuPageDisabledCondition?.actions?.some(
        (ac) =>
          ac.action === ActionEnum.ADD &&
          user?.role?._id &&
          !ac?.permissionsRoles?.includes(user?.role?._id)
      ),
    }),
    [
      t,
      isAddModalOpen,
      inputs,
      formKeys,
      createItem,
      singleItemGroup,
      menuPageDisabledCondition,
      user,
    ]
  );

  const handleDrag = (DragRow: MenuItem, DropRow: MenuItem) => {
    updateItemsOrder({
      id: DragRow._id,
      newOrder: DropRow.order,
    });
  };

  const addCollapsible = useMemo(
    () => ({
      name: "+",
      isModal: true,
      setRow: setRowToAction,
      modal: rowToAction ? (
        <GenericAddEditPanel
          topClassName="flex flex-col gap-2 "
          buttonName={t("Add")}
          isOpen={isAddCollapsibleOpen}
          close={() => setIsAddCollapsibleOpen(false)}
          inputs={collapsibleInputs}
          formKeys={collapsibleFormKeys}
          submitItem={(payload) =>
            updateItem(payload as UpdatePayload<MenuItem>)
          }
          isEditMode={true}
          setForm={setForm}
          handleUpdate={() => {
            updateItem({
              id: rowToAction?._id,
              updates: {
                ...rowToAction,
                itemProduction: [...(rowToAction?.itemProduction || []), form],
              },
            });
          }}
        />
      ) : null,
      isModalOpen: isAddCollapsibleOpen,
      setIsModal: setIsAddCollapsibleOpen,
      isPath: false,
      icon: null,
      className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500",
    }),
    [
      t,
      rowToAction,
      isAddCollapsibleOpen,
      collapsibleInputs,
      collapsibleFormKeys,
      updateItem,
      form,
    ]
  );

  const collapsibleActions = useMemo(
    () => [
      {
        name: t("Delete"),
        icon: <HiOutlineTrash />,
        node: (row: any) => {
          return (
            <div
              className="text-red-500 cursor-pointer text-xl"
              onClick={() => {
                const foundMenuItem = getItem(row?._id, items);
                if (!foundMenuItem) return;
                updateItem({
                  id: row?._id,
                  updates: {
                    ...foundMenuItem,
                    itemProduction: row?.itemProduction?.filter(
                      (item: any) => item?.product !== row?.product
                    ),
                  },
                });
              }}
            >
              <ButtonTooltip content={t("Delete")}>
                <HiOutlineTrash />
              </ButtonTooltip>
            </div>
          );
        },
        className: "text-red-500 cursor-pointer text-2xl",
        isModal: false,
        isModalOpen: isCloseAllConfirmationDialogOpen,
        setIsModal: setIsCloseAllConfirmationDialogOpen,
        isPath: false,
      },
    ],
    [t, items, updateItem]
  );

  const actions = useMemo(
    () => [
      {
        name: t("Edit"),
        icon: <FiEdit />,
        className: "text-blue-500 cursor-pointer text-xl",
        isModal: true,
        setRow: setRowToAction,
        modal: rowToAction ? (
          <GenericAddEditPanel
            isOpen={isEditModalOpen}
            close={() => setIsEditModalOpen(false)}
            inputs={inputs}
            formKeys={formKeys}
            submitItem={(payload) =>
              updateItem(payload as UpdatePayload<MenuItem>)
            }
            constantValues={{ category: singleItemGroup?.category?._id }}
            isEditMode={true}
            itemToEdit={{ id: rowToAction?._id, updates: rowToAction }}
            generalClassName="overflow-scroll min-w-[90%]  min-h-[95%]"
            anotherPanelTopClassName=""
            topClassName="flex flex-col gap-2"
            nonImageInputsClassName="grid grid-cols-1 sm:grid-cols-2 gap-4"
          />
        ) : null,

        isModalOpen: isEditModalOpen,
        setIsModal: setIsEditModalOpen,
        isPath: false,
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.UPDATE &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        name: t("Delete"),
        icon: <HiOutlineTrash />,
        setRow: setRowToAction,
        modal: rowToAction ? (
          <ConfirmationDialog
            isOpen={isCloseAllConfirmationDialogOpen}
            close={() => setIsCloseAllConfirmationDialogOpen(false)}
            confirm={() => {
              deleteItem(rowToAction?._id);
              setIsCloseAllConfirmationDialogOpen(false);
            }}
            title={t("Delete Item")}
            text={`${rowToAction?.name} ${t("GeneralDeleteMessage")}`}
          />
        ) : null,
        className: "text-red-500 cursor-pointer text-2xl",
        isModal: true,
        isModalOpen: isCloseAllConfirmationDialogOpen,
        setIsModal: setIsCloseAllConfirmationDialogOpen,
        isPath: false,
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.DELETE &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        name: t(`Add Product`),
        icon: <CiCirclePlus />,
        isModal: true,
        className: "text-2xl mt-1 cursor-pointer",
        setRow: setRowToAction,
        modal: rowToAction ? (
          <GenericAddEditPanel
            isOpen={isProductAddModalOpen}
            close={() => setIsProductAddModalOpen(false)}
            inputs={productInputs}
            formKeys={productFormKeys}
            setForm={setProductInputForm}
            submitItem={createAccountProduct as any}
            generalClassName="overflow-visible"
            topClassName="flex flex-col gap-2 "
            submitFunction={() => {
              createAccountProduct({
                ...productInputForm,
                matchedMenuItem: rowToAction?._id,
                name: rowToAction?.name,
              });
              setProductInputForm({
                brand: [],
                vendor: [],
                expenseType: [],
              });
            }}
          />
        ) : null,
        isModalOpen: isProductAddModalOpen,
        setIsModal: setIsProductAddModalOpen,
        isPath: false,
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.ADD_TO_ELEMENT &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        name: t("Popular"),
        isPath: false,
        isModal: false,
        icon: null,
        node: (row: MenuItem) => {
          const isPopular = popularItems?.some(
            (popularItem) => popularItem?.item === row?._id
          );
          return isPopular ? (
            <button
              className="text-blue-500 cursor-pointer text-xl mt-1"
              onClick={() => deletePopular(row?._id)}
            >
              <ButtonTooltip content={t("Unpopular")}>
                <FaStar className="text-yellow-700" />
              </ButtonTooltip>
            </button>
          ) : (
            <button
              className="text-gray-500 cursor-pointer text-xl mt-1"
              onClick={() => createPopular({ item: row?._id })}
            >
              <ButtonTooltip content={t("Popular")}>
                <FaRegStar />
              </ButtonTooltip>
            </button>
          );
        },
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.POPULARIZE &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        name: t("Toggle Active"),
        isDisabled: !showDeletedItems,
        isModal: false,
        isPath: false,
        icon: null,
        node: (row: any) => (
          <div className="mt-2 mr-auto">
            <CheckSwitch
              checked={!row?.deleted}
              onChange={() => {
                updateItem({
                  id: row?._id,
                  updates: {
                    ...row,
                    deleted: !row?.deleted,
                  },
                });
              }}
            ></CheckSwitch>
          </div>
        ),
      },
    ],
    [
      t,
      rowToAction,
      isCloseAllConfirmationDialogOpen,
      deleteItem,
      isEditModalOpen,
      inputs,
      formKeys,
      updateItem,
      singleItemGroup,
      isProductAddModalOpen,
      productInputs,
      productFormKeys,
      createAccountProduct,
      productInputForm,
      popularItems,
      deletePopular,
      createPopular,
      showDeletedItems,
      menuPageDisabledCondition,
      user,
    ]
  );

  const filters = useMemo(
    () => [
      {
        label: t("Show Prices"),
        isUpperSide: false,
        isInMobileMenu: true,
        node: (
          <SwitchButton
            checked={showMenuCostPrices}
            onChange={() => {
              setShowMenuCostPrices(!showMenuCostPrices);
            }}
          />
        ),
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.SHOWPRICES &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        label: t("Location Edit"),
        isUpperSide: false,
        isInMobileMenu: true,
        node: (
          <SwitchButton
            checked={isMenuLocationEdit}
            onChange={() => {
              setIsMenuLocationEdit(!isMenuLocationEdit);
            }}
          />
        ),
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.UPDATE_LOCATION &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        label: t("Shown In Menu"),
        isUpperSide: false,
        isInMobileMenu: true,
        node: (
          <SwitchButton
            checked={isShownInMenu}
            onChange={() => {
              setIsShownInMenu(!isShownInMenu);
            }}
          />
        ),
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.SHOW_ON_MENU &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      // {
      //   label: t("Show Ikas Categories"),
      //   isUpperSide: false,
      //   node: (
      //     <SwitchButton
      //       checked={isMenuShowIkasCategories}
      //       onChange={() => {
      //         setIsMenuShowIkasCategories(!isMenuShowIkasCategories);
      //       }}
      //     />
      //   ),
      //   isDisabled: menuPageDisabledCondition?.actions?.some(
      //     (ac) =>
      //       ac.action === ActionEnum.SHOW_IKAS_CATEGORIES &&
      //       user?.role?._id &&
      //       !ac?.permissionsRoles?.includes(user?.role?._id)
      //   ),
      // },
      {
        label: t("Show Barcode Info"),
        isUpperSide: true,
        node: (
          <SwitchButton
            checked={showMenuBarcodeInfo}
            onChange={() => {
              setShowMenuBarcodeInfo(!showMenuBarcodeInfo);
            }}
          />
        ),
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.SHOW_BARCODE_INFO &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        label: t("Show Deleted Items"),
        isUpperSide: true,
        node: (
          <SwitchButton
            checked={showDeletedItems}
            onChange={() => {
              setShowDeletedItems(!showDeletedItems);
            }}
          />
        ),
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.SHOW_DELETED_ELEMENTS &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        isUpperSide: true,
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.UPDATE_PRODUCT_SLUGS &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
        node: (
          <ButtonFilter
            buttonName={t("Update Items Slugs")}
            onclick={updateItemsSlugs}
          />
        ),
      },
    ],
    [
      t,
      showMenuCostPrices,
      setShowMenuCostPrices,
      isMenuLocationEdit,
      setIsMenuLocationEdit,
      isShownInMenu,
      setIsShownInMenu,
      // isMenuShowIkasCategories,
      // setIsMenuShowIkasCategories,
      showMenuBarcodeInfo,
      setShowMenuBarcodeInfo,
      showDeletedItems,
      setShowDeletedItems,
      menuPageDisabledCondition,
      user,
      updateItemsSlugs,
    ]
  );

  const selectionActions = useMemo(
    () => [
      {
        name: t(`Edit`),
        isButton: true,
        buttonClassName:
          "px-2 ml-auto bg-blue-500 hover:text-blue-500 hover:border-blue-500 sm:px-3 py-1 h-fit w-fit  text-white  hover:bg-white  transition-transform  border  rounded-md cursor-pointer",
        isModal: true,
        className: "cursor-pointer",
        setRow: setRowToAction,
        modal: rowToAction ? (
          <GenericAddEditPanel
            isOpen={isBulkEditModalOpen}
            close={() => setIsBulkEditModalOpen(false)}
            inputs={bulkEditInputs}
            formKeys={bulkEditFormKeys}
            setForm={setBulkInputForm}
            submitItem={updateBulkItems as any}
            generalClassName="overflow-visible"
            topClassName="flex flex-col gap-2 "
            submitFunction={() => {
              if (!isEditSelectionCompeted) {
                setIsEditSelectionCompeted(true);
                return;
              }
              const adjustedBulkInputForm =
                bulkInputForm.bulkEditSelection.reduce((acc, key) => {
                  acc[key] =
                    key in bulkInputForm
                      ? bulkInputForm[key]
                      : initialBulkInputForm[key];
                  return acc;
                }, {});
              updateBulkItems({
                itemIds: selectedRows.map((row) => row._id),
                updates: adjustedBulkInputForm,
              });
              setSelectedRows([]);
              setIsSelectionActive(false);
              setIsEditSelectionCompeted(false);
            }}
            isSubmitButtonActive={isEditSelectionCompeted}
            buttonName={t("Edit")}
            additionalButtons={[
              {
                label: isEditSelectionCompeted ? t("Back") : t("Forward"),
                isInputRequirementCheck: true,
                onClick: () => {
                  if (isEditSelectionCompeted) {
                    setIsEditSelectionCompeted(false);
                    return;
                  }
                  setIsEditSelectionCompeted(true);
                },
              },
            ]}
            additionalCancelFunction={() => {
              setSelectedRows([]);
              setIsSelectionActive(false);
              setIsEditSelectionCompeted(false);
            }}
          />
        ) : null,
        isModalOpen: isBulkEditModalOpen,
        setIsModal: setIsBulkEditModalOpen,
        isPath: false,
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.ACTIVATE_THE_SELECTION &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      // {
      //   name: t("Create Ikas Product"),
      //   isButton: true,
      //   buttonClassName:
      //     "px-2 ml-auto bg-blue-500 hover:text-blue-500 hover:border-blue-500 sm:px-3 py-1 h-fit w-fit  text-white  hover:bg-white  transition-transform  border  rounded-md cursor-pointer",
      //   onClick: () => {
      //     createMultipleIkasProduct({
      //       itemIds: selectedRows?.map((row) => row._id),
      //     } as any);
      //     setSelectedRows([]);
      //     setIsSelectionActive(false);
      //     setIsEditSelectionCompeted(false);
      //   },
      //   isDisabled: menuPageDisabledCondition?.actions?.some(
      //     (ac) =>
      //       ac.action === ActionEnum.ACTIVATE_THE_SELECTION &&
      //       user?.role?._id &&
      //       !ac?.permissionsRoles?.includes(user?.role?._id)
      //   ),
      // },
      {
        name: t("Create Shopify Product"),
        isButton: true,
        buttonClassName:
          "px-2 ml-auto bg-green-400 hover:text-green-500 hover:border-green-500 sm:px-3 py-1 h-fit w-fit  text-white  hover:bg-white  transition-transform  border  rounded-md cursor-pointer",
        onClick: () => {
          createMultipleShopifyProduct({
            itemIds: selectedRows?.map((row) => row._id),
          } as any);
          setSelectedRows([]);
          setIsSelectionActive(false);
          setIsEditSelectionCompeted(false);
        },
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.ACTIVATE_THE_SELECTION &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        name: t("TY - HB Match"),
        isButton: true,
        buttonClassName:
          "px-2 ml-auto bg-orange-600 hover:text-orange-600 hover:border-orange-600 sm:px-3 py-1 h-fit w-fit  text-white  hover:bg-white  transition-transform  border  rounded-md cursor-pointer",
        onClick: async () => {
          // 1) Trendyol: barcode → trendyolBarcode, tüm güncellemelerin onSettled'ı bitsin
          await Promise.all(
            selectedRows
              .filter((row) => row.barcode)
              .map((row) =>
                updateItemAsync({
                  id: row._id,
                  updates: {
                    ...row,
                    trendyolBarcode: row.barcode,
                  },
                })
              )
          );
          // 2) Trendyol onSettled cache'i yazdıktan sonra HB'yi çalıştır
          await matchHepsiburadaByBarcodeAsync(
            selectedRows.map((row) => row._id)
          );
          setSelectedRows([]);
          setIsSelectionActive(false);
          setIsEditSelectionCompeted(false);
        },
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.ACTIVATE_THE_SELECTION &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        name: t("n11 Match"),
        isButton: true,
        buttonClassName:
          "px-2 ml-auto bg-purple-700 hover:text-purple-700 hover:border-purple-700 sm:px-3 py-1 h-fit w-fit  text-white  hover:bg-white  transition-transform  border  rounded-md cursor-pointer",
        onClick: async () => {
          await matchN11ByBarcodeAsync(selectedRows.map((row) => row._id));
          setSelectedRows([]);
          setIsSelectionActive(false);
          setIsEditSelectionCompeted(false);
        },
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.ACTIVATE_THE_SELECTION &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        name: t("idefix Match"),
        isButton: true,
        buttonClassName:
          "px-2 ml-auto bg-purple-700 hover:text-purple-700 hover:border-purple-700 sm:px-3 py-1 h-fit w-fit  text-white  hover:bg-white  transition-transform  border  rounded-md cursor-pointer",
        onClick: async () => {
          await matchIdefixByBarcodeAsync(selectedRows.map((row) => row._id));
          setSelectedRows([]);
          setIsSelectionActive(false);
          setIsEditSelectionCompeted(false);
        },
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.ACTIVATE_THE_SELECTION &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
      {
        name: t("Amazon Match"),
        isButton: true,
        buttonClassName:
          "px-2 ml-auto bg-purple-700 hover:text-purple-700 hover:border-purple-700 sm:px-3 py-1 h-fit w-fit  text-white  hover:bg-white  transition-transform  border  rounded-md cursor-pointer",
        onClick: async () => {
          await matchAmazonByBarcodeAsync(selectedRows.map((row) => row._id));
          setSelectedRows([]);
          setIsSelectionActive(false);
          setIsEditSelectionCompeted(false);
        },
        isDisabled: menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.ACTIVATE_THE_SELECTION &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ),
      },
    ],
    [
      t,
      rowToAction,
      isBulkEditModalOpen,
      bulkEditInputs,
      bulkEditFormKeys,
      updateBulkItems,
      isEditSelectionCompeted,
      bulkInputForm,
      initialBulkInputForm,
      selectedRows,
      setSelectedRows,
      setIsSelectionActive,
      // createMultipleIkasProduct,
      createMultipleShopifyProduct,
      updateItem,
      updateItemAsync,
      matchHepsiburadaByBarcodeAsync,
      matchN11ByBarcodeAsync,
      matchIdefixByBarcodeAsync,
      matchAmazonByBarcodeAsync,
      menuPageDisabledCondition,
      user,
    ]
  );

  return (
    <div className="w-[95%] mx-auto">
      <GenericTable
        rowKeys={rowKeys}
        actions={actions}
        {...(!menuPageDisabledCondition?.actions?.some(
          (ac) =>
            ac.action === ActionEnum.ACTIVATE_THE_SELECTION &&
            user?.role?._id &&
            !ac?.permissionsRoles?.includes(user?.role?._id)
        ) && { selectionActions: selectionActions })}
        isActionsActive={true}
        columns={columns}
        rows={rows}
        filters={filters}
        title={singleItemGroup?.category?.name}
        imageHolder={NO_IMAGE_URL}
        addButton={addButton}
        isCollapsibleCheckActive={false}
        addCollapsible={addCollapsible}
        isCollapsible={products.length > 0}
        isActionsAtFront={true}
        collapsibleActions={collapsibleActions}
        isDraggable={true}
        isToolTipEnabled={false}
        onDragEnter={(DragRow, DropRow) => handleDrag(DragRow, DropRow)}
      />
    </div>
  );
};

export default MenuItemTable;
