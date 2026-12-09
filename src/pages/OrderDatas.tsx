import { BiCategory } from "react-icons/bi";
import { BsClipboard2Data } from "react-icons/bs";
import { GiVitruvianMan } from "react-icons/gi";
import { HiOutlineDocumentReport } from "react-icons/hi";
import { SiFampay } from "react-icons/si";
import {
  TbCategoryPlus,
  TbDeviceGamepad2,
  TbDiscount,
  TbReportAnalytics,
  TbReportMoney,
  TbReportSearch,
} from "react-icons/tb";
import { Header } from "../components/header/Header";
import CategoryBasedSalesReport from "../components/orderDatas/CategoryBasedSalesReport";
import Collections from "../components/orderDatas/Collections";
import DailyIncome from "../components/orderDatas/DailyIncome";
import DaVinciGameSalesReport, {
  NEOTROY_CONFIG,
} from "../components/orderDatas/DaVinciGameSalesReport";
import DiscountBasedSales from "../components/orderDatas/DiscountBasedSales";
import GameSalesByChannel from "../components/orderDatas/GameSalesByChannel";
import GroupedProductSalesReport from "../components/orderDatas/GroupedProductSalesReport";
import HepsiburadaOrders from "../components/orderDatas/HepsiburadaOrders";
import IkasOrders from "../components/orderDatas/IkasOrders";
import KitchenDataPage from "../components/orderDatas/KitchenDataPage";
import MarketplaceOrders from "../components/orderDatas/MarketplaceOrders";
import OrdersReport from "../components/orderDatas/OrdersReport";
import PersonalOrderDatas from "../components/orderDatas/PersonalOrderDatas";
import PreOrders from "../components/orderDatas/PreOrders";
import ShopifyCollections from "../components/orderDatas/ShopifyCollections";
import ShopifyOrders from "../components/orderDatas/ShopifyOrders";
import SingleProductSalesReport from "../components/orderDatas/SingleProductSalesReport";
import TrendyolOrders from "../components/orderDatas/TrendyolOrders";
import UpperCategoryBasedSalesReport from "../components/orderDatas/UpperCategoryBasedSalesReport";
import UnifiedTabPanel from "../components/panelComponents/TabPanel/UnifiedTabPanel";
import { useGeneralContext } from "../context/General.context";
import { useUserContext } from "../context/User.context";
import { OrderDataTabEnum } from "../types";
import { useGetAllCategories } from "../utils/api/menu/category";
import { useGetPanelControlPages } from "../utils/api/panelControl/page";
import { AMAZON_CHANNEL } from "../utils/api/amazon";
import { IDEFIX_CHANNEL } from "../utils/api/idefix";
import { N11_CHANNEL } from "../utils/api/n11";

export const OrderDataTabs = [
  {
    number: OrderDataTabEnum.DAILYINCOME,
    label: "Daily Income",
    icon: <TbReportMoney className="text-lg font-thin" />,
    content: <DailyIncome />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.GROUPEDPRODUCTSALESREPORT,
    label: "Product Sales",
    icon: <HiOutlineDocumentReport className="text-lg font-thin" />,
    content: <GroupedProductSalesReport />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.SINGLEPRODUCTSALESREPORT,
    label: "Product Based Sales",
    icon: <TbReportSearch className="text-lg font-thin" />,
    content: <SingleProductSalesReport />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.DAVINCIGAMESALESREPORT,
    label: "Product Sales (Da Vinci)",
    icon: <GiVitruvianMan className="text-lg font-thin" />,
    content: <DaVinciGameSalesReport />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.NEOTROYGAMESALESREPORT,
    label: "Product Sales (Neotroy)",
    icon: <TbDeviceGamepad2 className="text-lg font-thin" />,
    content: <DaVinciGameSalesReport config={NEOTROY_CONFIG} />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.UPPERCATEGORYBASEDSALESREPORT,
    label: "Upper Category Based Sales",
    icon: <TbCategoryPlus className="text-lg font-thin" />,
    content: <UpperCategoryBasedSalesReport />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.CATEGORYBASEDSALESREPORT,
    label: "Category Based Sales",
    icon: <BiCategory className="text-lg font-thin" />,
    content: <CategoryBasedSalesReport />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.DISCOUNTBASEDSALES,
    label: "Discount Based Sales",
    icon: <TbDiscount className="text-lg font-thin" />,
    content: <DiscountBasedSales />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.GAMESALESBYCHANNEL,
    label: "Game Sales by Channel",
    icon: <TbDeviceGamepad2 className="text-lg font-thin" />,
    content: <GameSalesByChannel />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.COLLECTIONS,
    label: "Collections",
    icon: <SiFampay className="text-lg font-thin" />,
    content: <Collections />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.SHOPIFYCOLLECTIONS,
    label: "Shopify Collections",
    icon: <SiFampay className="text-lg font-thin" />,
    content: <ShopifyCollections />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.ORDERS,
    label: "Cafe Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <OrdersReport />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.IKASORDERS,
    label: "Ikas Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <IkasOrders />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.SHOPIFYORDERS,
    label: "Shopify Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <ShopifyOrders />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.SHOPIFYPREORDERS,
    label: "Shopify Pre Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <PreOrders />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.TRENDYOLORDERS,
    label: "Trendyol Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <TrendyolOrders />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.HEPSIBURADAORDERS,
    label: "Hepsiburada Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <HepsiburadaOrders />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.N11ORDERS,
    label: "n11 Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <MarketplaceOrders channel={N11_CHANNEL} />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.IDEFIXORDERS,
    label: "idefix Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <MarketplaceOrders channel={IDEFIX_CHANNEL} />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.AMAZONORDERS,
    label: "Amazon Orders",
    icon: <TbReportAnalytics className="text-lg font-thin" />,
    content: <MarketplaceOrders channel={AMAZON_CHANNEL} />,
    isDisabled: false,
  },
  {
    number: OrderDataTabEnum.PERSONALORDERDATAS,
    label: "Personal Order Datas",
    icon: <BsClipboard2Data className="text-lg font-thin" />,
    content: <PersonalOrderDatas />,
    isDisabled: false,
  },
];

const OrderDatas = () => {
  const {
    setCurrentPage,
    setSearchQuery,
    orderDataActiveTab,
    setOrderDataActiveTab,
  } = useGeneralContext();
  const categories = useGetAllCategories();
  const enumTabCount = Object.keys(OrderDataTabEnum).length / 2;
  const currentPageId = "order_datas";
  const pages = useGetPanelControlPages();
  const { user } = useUserContext();
  if (!user || (pages && pages?.length === 0)) return <></>;
  const currentPageTabs = pages.find(
    (page) => page._id === currentPageId
  )?.tabs;
  const tabs = [
    ...OrderDataTabs,
    ...(categories ?? [])
      .filter((cat) => cat?.isKitchenMenu)
      .map((category, index) => ({
        number: enumTabCount + index,
        label: category.name,
        content: (
          <KitchenDataPage
            categoryId={category._id}
            categoryName={category.name}
          />
        ),
        isDisabled: false,
        kitchen: null,
      })),
  ].map((tab) => {
    return {
      ...tab,
      isDisabled: currentPageTabs
        ?.find((item) => item.name === tab.label)
        ?.permissionRoles?.includes(user.role._id)
        ? false
        : true,
    };
  });
  return (
    <>
      <Header showLocationSelector={false} />
      <UnifiedTabPanel
        tabs={tabs}
        activeTab={orderDataActiveTab}
        setActiveTab={setOrderDataActiveTab}
        additionalOpenAction={() => {
          setCurrentPage(1);
          setSearchQuery("");
        }}
        allowOrientationToggle={true}
      />
    </>
  );
};

export default OrderDatas;
