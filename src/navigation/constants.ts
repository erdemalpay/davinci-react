import { ComponentType } from "react";
import ExpenseTypeRoles from "../components/accounting/ExpenseTypeRoles";
import { Tab } from "../components/panelComponents/shared/types";
import DisabledConditionActions from "../components/panelControl/DisabledConditionAction";
import Accounting, { AccountingPageTabs } from "../pages/Accounting";
import AccountingAnalyticsPage, {
  AccountingAnalyticsTabs,
} from "../pages/AccountingAnalyticsPage";
import Activities, { ActivitiesPageTabs } from "../pages/Activities";
import GameplayAnalyticsPage, {
  GameplayAnalyticsTabs,
} from "../pages/GameplayAnalyticsPage";
import Checklists, { ChecklistTabs } from "../pages/Checklists";
import Consumer, { ConsumerPageTabs } from "../pages/Consumer";
import CountLists, { CountListsPageTabs } from "../pages/CountLists";
import Expirations, { ExpirationTabs } from "../pages/Expiration";
import GameAssignments, {
  GameAssignmentsPageTabs,
} from "../pages/GameAssignments";
import Games, { GamesPageTabs } from "../pages/Games";
import Integration, { IntegrationPageTabs } from "../pages/Integration";
import Inventory, { InventoryPageTabs } from "../pages/Inventory";
import GiftTracking from "../pages/GiftTracking";
import LocationPage, { LocationPageTabs } from "../pages/Location";
import Mail, { MailPageTabs } from "../pages/Mail";
import PanelControl, { PanelControlPageTabs } from "../pages/PanelControl";
import Profile, { ProfilePageTabs } from "../pages/Profile";
import Retailer, { RetailerPageTabs } from "../pages/Retailer";
import RetailerOrders, {
  RetailerOrdersPageTabs,
} from "../pages/RetailerOrders";
import ShopifyCustomerDetail, {
  ShopifyCustomerDetailPageTabs,
} from "../pages/ShopifyCustomerDetail";
import StockHistoriesReports, {
  StockHistoriesReportsPageTabs,
} from "../pages/StockHistoriesReports";
import Tables from "../pages/Tables";
import { BrandPageTabs } from "./../pages/Brand";
import { CheckoutPageTabs } from "./../pages/Checkout";
import { ExpensePageTabs } from "./../pages/Expenses";
import Logs, { LogsPageTabs } from "./../pages/Logs";
import Notifications, { NotificationPageTabs } from "./../pages/Notifications";
import { OrderDataTabs } from "./../pages/OrderDatas";
import { PointsPageTabs } from "./../pages/Points";
import { ProductPageTabs } from "./../pages/Product";
import { StockPageTabs } from "./../pages/Stocks";
import { VendorPageTabs } from "./../pages/Vendor";
import { VisitPageTabs } from "./../pages/Visits";
import { RoleEnum } from "./../types/index";
import { lazyWithReload } from "../utils/lazyWithReload";

// Pages load when first opened, so the panel starts with less code.
const Brand = lazyWithReload(() => import("../pages/Brand"));
const BulkProductAdding = lazyWithReload(
  () => import("../pages/BulkProductAdding")
);
const ButtonCalls = lazyWithReload(() => import("../pages/ButtonCalls"));
const UnmetExplanationRequests = lazyWithReload(
  () => import("../pages/UnmetExplanationRequests")
);
const Anomalies = lazyWithReload(() => import("../pages/Anomalies"));
const OnlinePoints = lazyWithReload(() => import("../pages/OnlinePoints"));
const GroupEvents = lazyWithReload(() => import("../pages/GroupEvents"));
const StaffPerformance = lazyWithReload(
  () => import("../pages/StaffPerformance")
);
const CallSummary = lazyWithReload(() => import("../pages/CallSummary"));
const CallAssignmentLog = lazyWithReload(
  () => import("../pages/CallAssignmentLog")
);
const PersonTimeline = lazyWithReload(() => import("../pages/PersonTimeline"));
const TableTimeline = lazyWithReload(() => import("../pages/TableTimeline"));
const DayLoad = lazyWithReload(() => import("../pages/DayLoad"));
const WaitingCalls = lazyWithReload(() => import("../pages/WaitingCalls"));
const StaffStateSummary = lazyWithReload(
  () => import("../pages/StaffStateSummary")
);
const Check = lazyWithReload(() => import("../pages/Check"));
const Checklist = lazyWithReload(() => import("../pages/Checklist"));
const Checkout = lazyWithReload(() => import("../pages/Checkout"));
const Comparision = lazyWithReload(() => import("../pages/Comparision"));
const Count = lazyWithReload(() => import("../pages/Count"));
const CountList = lazyWithReload(() => import("../pages/CountList"));
const DailySummary = lazyWithReload(() => import("../pages/DailySummary"));
const Education = lazyWithReload(() => import("../pages/Education"));
const Expenses = lazyWithReload(() => import("../pages/Expenses"));
const ExpirationCount = lazyWithReload(
  () => import("../pages/ExpirationCount")
);
const ExpirationList = lazyWithReload(() => import("../pages/ExpirationList"));
const Feedback = lazyWithReload(() => import("../pages/Feedback"));
const Gameplays = lazyWithReload(() => import("../pages/Gameplays"));
const Images = lazyWithReload(() => import("../pages/Images"));
const Memberships = lazyWithReload(() => import("../pages/Memberships"));
const Menu = lazyWithReload(() => import("../pages/Menu"));
const MenuPrice = lazyWithReload(() => import("../pages/MenuPrice"));
const OnlineSales = lazyWithReload(() => import("../pages/OnlineSales"));
const FairDetail = lazyWithReload(() => import("../pages/FairDetail"));
const FairSales = lazyWithReload(() => import("../pages/FairSales"));
const OrderDatas = lazyWithReload(() => import("../pages/OrderDatas"));
const Orders = lazyWithReload(() => import("../pages/Orders"));
const OrdersSummary = lazyWithReload(() => import("../pages/OrdersSummary"));
const PageDetails = lazyWithReload(() => import("../pages/PageDetails"));
const Points = lazyWithReload(() => import("../pages/Points"));
const Product = lazyWithReload(() => import("../pages/Product"));
const QrDisplay = lazyWithReload(() => import("../pages/QrDisplay"));
const Reservations = lazyWithReload(() => import("../pages/Reservations"));
const Rewards = lazyWithReload(() => import("../pages/Rewards"));
const Service = lazyWithReload(() => import("../pages/Service"));
const ShopifyPickUp = lazyWithReload(() => import("../pages/ShopifyPickUp"));
const SingleCheckArchive = lazyWithReload(
  () => import("../pages/SingleCheckArchive")
);
const SingleCountArchive = lazyWithReload(
  () => import("../pages/SingleCountArchive")
);
const SingleExpirationCountArchive = lazyWithReload(
  () => import("../pages/SingleExpirationCountArchive")
);
const SingleFolderPage = lazyWithReload(
  () => import("../pages/SingleFolderPage")
);
const Stocks = lazyWithReload(() => import("../pages/Stocks"));
const User = lazyWithReload(() => import("../pages/User"));
const UserActivities = lazyWithReload(() => import("../pages/UserActivities"));
const Users = lazyWithReload(() => import("../pages/Users"));
const Vendor = lazyWithReload(() => import("../pages/Vendor"));
const Visits = lazyWithReload(() => import("../pages/Visits"));
const EventSurveyBuilder = lazyWithReload(
  () => import("./../pages/EventSurveyBuilder")
);
const EventSurveyQuestions = lazyWithReload(
  () => import("./../pages/EventSurveyQuestions")
);
const TournamentDetail = lazyWithReload(
  () => import("./../pages/TournamentDetail")
);
const Tournaments = lazyWithReload(() => import("./../pages/Tournaments"));
const RequestedGames = lazyWithReload(
  () => import("./../pages/RequestedGames")
);
const SurveyAnalytics = lazyWithReload(
  () => import("./../pages/SurveyAnalytics")
);
const SurveyRedeem = lazyWithReload(() => import("./../pages/SurveyRedeem"));

export enum PublicRoutes {
  NotFound = "*",
  Login = "/login",
  CampaignForm = "/campaign/:eventSlug",
  TournamentRegister = "/tournament/:slug",
  TournamentLive = "/tournament/:slug/live",
  TournamentCancel = "/tournament/registration/:code/cancel",
  Events = "/events",
}

export enum Routes {
  Games = "/games",
  GameAssignments = "/game-assignments",
  RequestedGames = "/games/requested",
  Feedback = "/feedback",
  Memberships = "/memberships",
  Reservations = "/reservations",
  Rewards = "/rewards",
  Tables = "/tables",
  NewTables = "/new-tables",
  OnlineSales = "/online-sales",
  FairSales = "/fair-sales",
  FairDetail = "/fair-sales/:fairId",
  Visits = "/visits",
  Education = "/education",
  Menu = "/menu",
  MenuPrice = "/menu-price",
  User = "/user/:userId",
  Orders = "/orders",
  Users = "/users",
  GameplayAnalytics = "/gameplay-analytics",
  AccountingAnalytics = "/accounting-analytics",
  Gameplays = "/gameplays",
  Profile = "/profile",
  Accounting = "/accounting",
  Expenses = "/expenses",
  Stocks = "/stocks",
  Inventory = "/inventory",
  GiftTracking = "/gift-tracking",
  Comparision = "/comparision",
  Integration = "/integration",
  StockHistoriesReports = "/stock-histories-reports",
  Count = "/count/:location/:countListId",
  Check = "/check/:location/:checklistId",
  Product = "/product/:productId",
  Vendor = "/vendor/:vendorId",
  Brand = "/brand/:brandId",
  Service = "/service/:serviceId",
  SingleCountArchive = "/archive/:archiveId",
  SingleCheckArchive = "/check-archive/:archiveId",
  SingleFolderPage = "/folder/:folderName",
  CountLists = "/count-lists",
  CountList = "/count-list/:countListId",
  Checkout = "/checkout",
  PanelControl = "/panel-control",
  PageDetails = "/page-details/:pageDetailsId",
  DisabledConditionActions = "/disabled-condition/:disabledConditionId",
  ExpenseTypeRoles = "/expense-type-roles/:expenseTypeId",
  OrderDatas = "/order-datas",
  UserActivities = "/user-activities",
  OrdersSummary = "/orders-summary",
  Images = "/images",
  BulkProductAdding = "/bulk-product-adding",
  Checklists = "/checklists",
  Checklist = "/checklist/:checklistId",
  ButtonCalls = "/button-calls",
  UnmetExplanationRequests = "/unmet-explanation-requests",
  CallAssignmentLog = "/call-assignment-log",
  CallSummary = "/call-summary",
  StaffPerformance = "/staff-performance",
  Anomalies = "/anomalies",
  OnlinePoints = "/online-points",
  GroupEvents = "/group-events",
  StaffStateSummary = "/staff-state-summary",
  PersonTimeline = "/person-timeline",
  TableTimeline = "/table-timeline",
  DayLoad = "/day-load",
  WaitingCalls = "/waiting-calls",
  Notifications = "/notifications",
  Expirations = "/expirations",
  ExpirationList = "/expiration-list/:expirationListId",
  ExpirationCount = "/expiration/:location/:expirationListId",
  SingleExpirationCountArchive = "/expiration-archive/:archiveId",
  Location = "/location/:locationId",
  Activities = "/activities",
  DailySummary = "/daily-summary",
  QrDisplay = "/qr-display",
  IkasPickUp = "/ikas-pickup",
  ShopifyPickUp = "/shopify-pickup",
  Points = "/points",
  Mail = "/mail",
  Retailer = "/retailer",
  RetailerOrders = "/retailer/:retailerId",
  Consumers = "/consumers",
  ShopifyCustomerDetail = "/shopify-customer/:customerId",
  Logs = "/logs",
  BackInStock = "/back-in-stock",
  EventSurveyBuilder = "/event-survey-builder",
  EventSurveyQuestions = "/event-survey-builder/:eventId",
  SurveyRedeem = "/survey-redeem",
  SurveyAnalytics = "/survey-analytics",
  Tournaments = "/tournaments",
  TournamentDetail = "/tournaments/:tournamentId",
}

export const allRoutes: {
  name: string;
  // Shown on a sidebar group instead of name, which must keep matching the
  // panel-control page because the group is also the route for its path.
  sidebarLabel?: string;
  path?: string;
  isOnSidebar: boolean;
  exceptionalRoles?: number[];
  // When the page has no permission record yet, start with this page's roles.
  permissionsFrom?: string;
  link?: string;
  element?: ComponentType;
  tabs?: Tab[];
  children?: typeof allRoutes;
}[] = [
  {
    name: "Tables",
    sidebarLabel: "Table Management",
    path: Routes.Tables,
    element: Tables,
    isOnSidebar: true,
    children: [
      {
        name: "Tables",
        path: Routes.Tables,
        element: Tables,
        isOnSidebar: true,
      },
      {
        name: "Online Sales",
        path: Routes.OnlineSales,
        element: OnlineSales,
        isOnSidebar: true,
      },
      {
        name: "Fair Sales",
        permissionsFrom: "Online Sales",
        path: Routes.FairSales,
        element: FairSales,
        isOnSidebar: true,
      },
      {
        name: "Feedbacks",
        path: Routes.Feedback,
        element: Feedback,
        isOnSidebar: true,
      },
    ],
  },
  {
    name: "Tables",
    path: Routes.Tables,
    element: Tables,
    isOnSidebar: false,
  },
  {
    name: "Online Sales",
    path: Routes.OnlineSales,
    element: OnlineSales,
    isOnSidebar: false,
  },
  {
    name: "Fair Sales",
    permissionsFrom: "Online Sales",
    path: Routes.FairSales,
    element: FairSales,
    isOnSidebar: false,
  },
  {
    name: "Fair Detail",
    permissionsFrom: "Online Sales",
    path: Routes.FairDetail,
    element: FairDetail,
    isOnSidebar: false,
  },
  {
    name: "Feedbacks",
    path: Routes.Feedback,
    element: Feedback,
    isOnSidebar: false,
  },
  {
    name: "Daily Summary",
    path: Routes.DailySummary,
    element: DailySummary,
    isOnSidebar: true,
  },
  {
    name: "QR Display",
    path: Routes.QrDisplay,
    element: QrDisplay,
    isOnSidebar: true,
  },
  {
    name: "Orders",
    path: Routes.Orders,
    element: Orders,
    isOnSidebar: true,
  },
  {
    name: "Orders Details",
    path: Routes.OrdersSummary,
    element: OrdersSummary,
    isOnSidebar: true,
    children: [
      {
        name: "Orders Summary",
        path: Routes.OrdersSummary,
        element: OrdersSummary,
        isOnSidebar: true,
      },
      {
        name: "Order Datas",
        path: Routes.OrderDatas,
        element: OrderDatas,
        isOnSidebar: true,
        tabs: OrderDataTabs,
      },
    ],
  },
  {
    name: "Orders Summary",
    path: Routes.OrdersSummary,
    element: OrdersSummary,
    isOnSidebar: false,
  },
  {
    name: "Order Datas",
    path: Routes.OrderDatas,
    element: OrderDatas,
    isOnSidebar: false,
    tabs: OrderDataTabs,
  },
  {
    name: "Shopify Pick Up",
    path: Routes.ShopifyPickUp,
    element: ShopifyPickUp,
    isOnSidebar: true,
  },
  {
    name: "Reservations",
    sidebarLabel: "Reservations & Events",
    path: Routes.Reservations,
    element: Reservations,
    isOnSidebar: true,
    children: [
      {
        name: "Reservations",
        path: Routes.Reservations,
        element: Reservations,
        isOnSidebar: true,
      },
      {
        name: "Activities",
        path: Routes.Activities,
        element: Activities,
        isOnSidebar: true,
        tabs: ActivitiesPageTabs,
      },
      {
        name: "Memberships",
        path: Routes.Memberships,
        element: Memberships,
        isOnSidebar: true,
      },
      {
        name: "Rewards",
        path: Routes.Rewards,
        element: Rewards,
        isOnSidebar: true,
      },
    ],
  },
  {
    name: "Reservations",
    path: Routes.Reservations,
    element: Reservations,
    isOnSidebar: false,
  },
  {
    name: "Activities",
    path: Routes.Activities,
    element: Activities,
    isOnSidebar: false,
    tabs: ActivitiesPageTabs,
  },
  {
    name: "Memberships",
    path: Routes.Memberships,
    element: Memberships,
    isOnSidebar: false,
  },
  {
    name: "Rewards",
    path: Routes.Rewards,
    element: Rewards,
    isOnSidebar: false,
  },
  {
    name: "Games",
    sidebarLabel: "Game Management",
    path: Routes.Games,
    element: Games,
    isOnSidebar: true,
    tabs: GamesPageTabs,
    children: [
      {
        name: "Games",
        path: Routes.Games,
        element: Games,
        isOnSidebar: true,
        tabs: GamesPageTabs,
      },
      {
        name: "Gameplays",
        path: Routes.Gameplays,
        element: Gameplays,
        isOnSidebar: true,
      },
      {
        name: "Requested Games",
        path: Routes.RequestedGames,
        element: RequestedGames,
        isOnSidebar: true,
      },
      {
        name: "Game Assignments",
        path: Routes.GameAssignments,
        element: GameAssignments,
        isOnSidebar: true,
        tabs: GameAssignmentsPageTabs,
      },
    ],
  },
  {
    name: "Gameplay Analytics",
    path: Routes.GameplayAnalytics,
    element: GameplayAnalyticsPage,
    isOnSidebar: false,
    tabs: GameplayAnalyticsTabs,
  },
  {
    name: "Accounting Analytics",
    path: Routes.AccountingAnalytics,
    element: AccountingAnalyticsPage,
    isOnSidebar: false,
    tabs: AccountingAnalyticsTabs,
  },
  {
    name: "Analytics",
    path: Routes.GameplayAnalytics,
    element: GameplayAnalyticsPage,
    isOnSidebar: true,
    children: [
      {
        name: "Gameplay Analytics",
        path: Routes.GameplayAnalytics,
        element: GameplayAnalyticsPage,
        isOnSidebar: true,
        tabs: GameplayAnalyticsTabs,
      },
      {
        name: "Accounting Analytics",
        path: Routes.AccountingAnalytics,
        element: AccountingAnalyticsPage,
        isOnSidebar: true,
        tabs: AccountingAnalyticsTabs,
      },
    ],
  },
  {
    name: "Game Assignments",
    path: Routes.GameAssignments,
    element: GameAssignments,
    isOnSidebar: false,
    tabs: GameAssignmentsPageTabs,
  },
  {
    name: "Games",
    path: Routes.Games,
    element: Games,
    isOnSidebar: false,
    tabs: GamesPageTabs,
  },
  {
    name: "Button Calls",
    path: Routes.ButtonCalls,
    element: ButtonCalls,
    isOnSidebar: true,
  },
  {
    name: "Unmet Explanation Requests",
    path: Routes.UnmetExplanationRequests,
    element: UnmetExplanationRequests,
    isOnSidebar: true,
  },
  {
    name: "Call Assignment Log",
    path: Routes.CallAssignmentLog,
    element: CallAssignmentLog,
    isOnSidebar: true,
  },
  {
    name: "Call Summary",
    path: Routes.CallSummary,
    element: CallSummary,
    isOnSidebar: true,
  },
  {
    name: "Staff Performance",
    path: Routes.StaffPerformance,
    element: StaffPerformance,
    isOnSidebar: true,
  },
  {
    name: "Staff State Summary",
    path: Routes.StaffStateSummary,
    element: StaffStateSummary,
    isOnSidebar: true,
  },
  {
    name: "Person Timeline",
    path: Routes.PersonTimeline,
    element: PersonTimeline,
    isOnSidebar: true,
  },
  {
    name: "Table Timeline",
    path: Routes.TableTimeline,
    element: TableTimeline,
    isOnSidebar: true,
  },
  {
    name: "Day Load",
    path: Routes.DayLoad,
    element: DayLoad,
    isOnSidebar: true,
  },
  {
    name: "Waiting Calls",
    path: Routes.WaitingCalls,
    element: WaitingCalls,
    isOnSidebar: true,
  },
  {
    name: "Gameplays",
    path: Routes.Gameplays,
    element: Gameplays,
    isOnSidebar: false,
  },
  {
    name: "Requested Games",
    path: Routes.RequestedGames,
    element: RequestedGames,
    isOnSidebar: false,
  },
  {
    name: "Shifts",
    path: Routes.Visits,
    element: Visits,
    isOnSidebar: true,
    tabs: VisitPageTabs,
  },
  {
    name: "Notifications",
    path: Routes.Notifications,
    element: Notifications,
    isOnSidebar: false,
    tabs: NotificationPageTabs,
  },
  {
    name: "Images",
    path: Routes.Images,
    element: Images,
    isOnSidebar: false,
  },
  {
    name: "Single Folder Page",
    path: Routes.SingleFolderPage,
    element: SingleFolderPage,
    isOnSidebar: false,
  },
  {
    name: "Profile",
    path: Routes.Profile,
    element: Profile,
    isOnSidebar: true,
    tabs: ProfilePageTabs,
  },

  {
    name: "User Activities",
    path: Routes.UserActivities,
    element: UserActivities,
    isOnSidebar: false,
  },
  {
    name: "Count",
    path: Routes.Count,
    element: Count,
    isOnSidebar: false,
  },
  {
    name: "Count List",
    path: Routes.CountList,
    element: CountList,
    isOnSidebar: false,
  },
  {
    name: "Single Count Archive",
    path: Routes.SingleCountArchive,
    element: SingleCountArchive,
    isOnSidebar: false,
  },
  {
    name: "Count Lists",
    sidebarLabel: "Counts & Checks",
    path: Routes.CountLists,
    element: CountLists,
    isOnSidebar: true,
    tabs: CountListsPageTabs,
    children: [
      {
        name: "Count Lists",
        path: Routes.CountLists,
        element: CountLists,
        isOnSidebar: true,
        tabs: CountListsPageTabs,
      },
      {
        name: "Checklists",
        path: Routes.Checklists,
        element: Checklists,
        isOnSidebar: true,
        tabs: ChecklistTabs,
      },
      {
        name: "Expirations",
        path: Routes.Expirations,
        element: Expirations,
        isOnSidebar: true,
        tabs: ExpirationTabs,
      },
    ],
  },
  {
    name: "Count Lists",
    path: Routes.CountLists,
    element: CountLists,
    isOnSidebar: false,
    tabs: CountListsPageTabs,
  },
  {
    name: "Checklists",
    path: Routes.Checklists,
    element: Checklists,
    isOnSidebar: false,
    tabs: ChecklistTabs,
  },
  {
    name: "Checklist",
    path: Routes.Checklist,
    element: Checklist,
    isOnSidebar: false,
  },
  {
    name: "Check",
    path: Routes.Check,
    element: Check,
    isOnSidebar: false,
  },
  {
    name: "Single Check Archive",
    path: Routes.SingleCheckArchive,
    element: SingleCheckArchive,
    isOnSidebar: false,
  },
  {
    name: "Expirations",
    path: Routes.Expirations,
    element: Expirations,
    isOnSidebar: false,
    tabs: ExpirationTabs,
  },
  {
    name: "Expiration Count",
    path: Routes.ExpirationCount,
    element: ExpirationCount,
    isOnSidebar: false,
  },
  {
    name: "ExpirationList",
    path: Routes.ExpirationList,
    element: ExpirationList,
    isOnSidebar: false,
  },
  {
    name: "Single Expiration Count Archive",
    path: Routes.SingleExpirationCountArchive,
    element: SingleExpirationCountArchive,
    isOnSidebar: false,
  },
  {
    name: "Stocks",
    sidebarLabel: "Stock Management",
    path: Routes.Stocks,
    element: Stocks,
    isOnSidebar: true,
    tabs: StockPageTabs,
    children: [
      {
        name: "Stocks",
        path: Routes.Stocks,
        element: Stocks,
        isOnSidebar: true,
        tabs: StockPageTabs,
      },
      {
        name: "Integration",
        path: Routes.Integration,
        element: Integration,
        isOnSidebar: true,
        tabs: IntegrationPageTabs,
      },
      {
        name: "Inventory",
        path: Routes.Inventory,
        element: Inventory,
        isOnSidebar: true,
        tabs: InventoryPageTabs,
      },
      {
        name: "Gift Tracking",
        path: Routes.GiftTracking,
        element: GiftTracking,
        isOnSidebar: true,
      },
      {
        name: "Comparision",
        path: Routes.Comparision,
        element: Comparision,
        isOnSidebar: true,
      },
      {
        name: "Stock Histories Reports",
        path: Routes.StockHistoriesReports,
        element: StockHistoriesReports,
        isOnSidebar: true,
        tabs: StockHistoriesReportsPageTabs,
      },
    ],
  },
  {
    name: "Comparision",
    path: Routes.Comparision,
    element: Comparision,
    isOnSidebar: false,
  },
  {
    name: "Integration",
    path: Routes.Integration,
    element: Integration,
    isOnSidebar: false,
    tabs: IntegrationPageTabs,
  },
  {
    name: "Mail",
    path: Routes.Mail,
    element: Mail,
    isOnSidebar: true,
    tabs: MailPageTabs,
  },
  {
    name: "Stock Histories Reports",
    path: Routes.StockHistoriesReports,
    element: StockHistoriesReports,
    isOnSidebar: false,
    tabs: StockHistoriesReportsPageTabs,
  },
  {
    name: "Constants",
    sidebarLabel: "Definitions & Images",
    path: Routes.Accounting,
    element: Accounting,
    isOnSidebar: true,
    tabs: AccountingPageTabs,
    children: [
      {
        name: "Constants",
        path: Routes.Accounting,
        element: Accounting,
        isOnSidebar: true,
        tabs: AccountingPageTabs,
      },
      {
        name: "Images",
        path: Routes.Images,
        element: Images,
        isOnSidebar: true,
      },
    ],
  },
  {
    name: "Constants",
    path: Routes.Accounting,
    element: Accounting,
    isOnSidebar: false,
    tabs: AccountingPageTabs,
  },
  {
    name: "Product",
    path: Routes.Product,
    element: Product,
    isOnSidebar: false,
    tabs: ProductPageTabs,
  },
  {
    name: "Location",
    path: Routes.Location,
    element: LocationPage,
    isOnSidebar: false,
    tabs: LocationPageTabs as any,
  },
  {
    name: "Service",
    path: Routes.Service,
    element: Service,
    isOnSidebar: false,
  },
  {
    name: "Vendor",
    path: Routes.Vendor,
    element: Vendor,
    isOnSidebar: false,
    tabs: VendorPageTabs,
  },
  {
    name: "Brand",
    path: Routes.Brand,
    element: Brand,
    isOnSidebar: false,
    tabs: BrandPageTabs,
  },
  {
    name: "Retailer",
    path: Routes.Retailer,
    element: Retailer,
    isOnSidebar: true,
    tabs: RetailerPageTabs,
  },
  {
    name: "Retailer",
    path: Routes.RetailerOrders,
    element: RetailerOrders,
    isOnSidebar: false,
    tabs: RetailerOrdersPageTabs,
  },
  {
    // Own permission record: sharing "Consumers" made the two pages overwrite
    // each other's tabs, leaving the Consumers page blank.
    name: "Shopify Customer Detail",
    permissionsFrom: "Consumers",
    path: Routes.ShopifyCustomerDetail,
    element: ShopifyCustomerDetail,
    isOnSidebar: false,
    tabs: ShopifyCustomerDetailPageTabs,
  },
  {
    name: "Menu",
    sidebarLabel: "Menu Management",
    path: Routes.Menu,
    element: Menu,
    isOnSidebar: true,
    children: [
      {
        name: "Menu",
        path: Routes.Menu,
        element: Menu,
        isOnSidebar: true,
      },
      {
        name: "Menu Price",
        path: Routes.MenuPrice,
        element: MenuPrice,
        isOnSidebar: true,
      },
      {
        name: "Bulk Product Adding",
        path: Routes.BulkProductAdding,
        element: BulkProductAdding,
        isOnSidebar: true,
      },
    ],
  },
  {
    name: "Menu",
    path: Routes.Menu,
    element: Menu,
    isOnSidebar: false,
  },
  {
    name: "Menu Price",
    path: Routes.MenuPrice,
    element: MenuPrice,
    isOnSidebar: false,
  },
  {
    name: "Bulk Product Adding",
    path: Routes.BulkProductAdding,
    element: BulkProductAdding,
    isOnSidebar: false,
  },
  {
    name: "User",
    path: Routes.User,
    element: User,
    isOnSidebar: false,
  },
  {
    name: "Expenses",
    sidebarLabel: "Expenses & Cash",
    path: Routes.Expenses,
    element: Expenses,
    isOnSidebar: true,
    tabs: ExpensePageTabs,
    children: [
      {
        name: "Expenses",
        path: Routes.Expenses,
        element: Expenses,
        isOnSidebar: true,
        tabs: ExpensePageTabs,
      },
      {
        name: "Checkout",
        path: Routes.Checkout,
        element: Checkout,
        isOnSidebar: true,
        tabs: CheckoutPageTabs,
      },
    ],
  },
  {
    name: "Expenses",
    path: Routes.Expenses,
    element: Expenses,
    isOnSidebar: false,
    tabs: ExpensePageTabs,
  },
  {
    name: "Checkout",
    path: Routes.Checkout,
    element: Checkout,
    isOnSidebar: false,
    tabs: CheckoutPageTabs,
  },
  {
    name: "Users",
    sidebarLabel: "User Management",
    path: Routes.Users,
    element: Users,
    isOnSidebar: true,
    children: [
      {
        name: "Users",
        path: Routes.Users,
        element: Users,
        isOnSidebar: true,
      },
      {
        name: "User Activities",
        path: Routes.UserActivities,
        element: UserActivities,
        isOnSidebar: true,
      },
    ],
  },
  {
    name: "Users",
    path: Routes.Users,
    element: Users,
    isOnSidebar: false,
  },

  {
    name: "Education",
    path: Routes.Education,
    element: Education,
    isOnSidebar: false,
  },
  {
    name: "Unusual Events",
    path: Routes.Anomalies,
    element: Anomalies,
    isOnSidebar: false,
  },
  {
    name: "Points",
    path: Routes.Points,
    element: Points,
    isOnSidebar: true,
    tabs: PointsPageTabs,
  },
  {
    name: "Online Points",
    path: Routes.OnlinePoints,
    element: OnlinePoints,
    isOnSidebar: true,
  },
  {
    name: "Inventory",
    path: Routes.Inventory,
    element: Inventory,
    isOnSidebar: false,
    tabs: InventoryPageTabs,
  },
  {
    name: "Gift Tracking",
    path: Routes.GiftTracking,
    element: GiftTracking,
    isOnSidebar: false,
  },
  {
    name: "Consumers",
    path: Routes.Consumers,
    element: Consumer,
    isOnSidebar: true,
    tabs: ConsumerPageTabs,
  },
  {
    name: "Panel",
    path: Routes.PanelControl,
    exceptionalRoles: [RoleEnum.MANAGER],
    element: PanelControl,
    isOnSidebar: true,
    tabs: PanelControlPageTabs,
    children: [
      {
        name: "Panel Control",
        path: Routes.PanelControl,
        element: PanelControl,
        isOnSidebar: true,
        tabs: PanelControlPageTabs,
        exceptionalRoles: [RoleEnum.MANAGER],
      },
      {
        name: "Unusual Events",
        path: Routes.Anomalies,
        element: Anomalies,
        isOnSidebar: true,
      },
      {
        name: "Education",
        path: Routes.Education,
        element: Education,
        isOnSidebar: true,
      },
      {
        name: "Notifications",
        path: Routes.Notifications,
        element: Notifications,
        isOnSidebar: true,
        tabs: NotificationPageTabs,
      },
    ],
  },
  {
    name: "Panel Control",
    path: Routes.PanelControl,
    element: PanelControl,
    isOnSidebar: false,
    exceptionalRoles: [RoleEnum.MANAGER],
    tabs: PanelControlPageTabs,
  },
  {
    name: "Logs",
    path: Routes.Logs,
    element: Logs,
    isOnSidebar: true,
    tabs: LogsPageTabs,
  },
  {
    name: "Page Details",
    path: Routes.PageDetails,
    element: PageDetails,
    isOnSidebar: false,
    exceptionalRoles: [RoleEnum.MANAGER],
  },
  {
    name: "Disabled Condition Actions",
    path: Routes.DisabledConditionActions,
    element: DisabledConditionActions,
    isOnSidebar: false,
    exceptionalRoles: [RoleEnum.MANAGER],
  },
  {
    name: "Expense Type Roles",
    path: Routes.ExpenseTypeRoles,
    element: ExpenseTypeRoles,
    isOnSidebar: false,
    exceptionalRoles: [RoleEnum.MANAGER],
  },
  {
    name: "Links",
    isOnSidebar: true,
    children: [
      {
        name: "ShiftLink",
        link: "https://docs.google.com/spreadsheets/d/12I0SfAT97zDFjyLHnujv9pIKCUkCpLUfX36MXPK1Bek/edit",
        isOnSidebar: true,
      },
      {
        name: "Oyun Bakımı",
        link: "https://docs.google.com/spreadsheets/d/1r_8gDsQCBNKUJX4VeQtkkfZqUUQAgkQnm1a_NQg8YUA/edit",
        isOnSidebar: true,
      },
      {
        name: "Activities",
        link: "https://docs.google.com/spreadsheets/d/13C_TCrb2gkFifWkYkCDyggyAA4RNDmk_aVrCXnZ2P6Q/edit",
        isOnSidebar: true,
      },
    ],
  },
  {
    name: "ShiftLink",
    link: "https://docs.google.com/spreadsheets/d/12I0SfAT97zDFjyLHnujv9pIKCUkCpLUfX36MXPK1Bek/edit",
    isOnSidebar: false,
  },
  {
    name: "Oyun Bakımı",
    link: "https://docs.google.com/spreadsheets/d/1r_8gDsQCBNKUJX4VeQtkkfZqUUQAgkQnm1a_NQg8YUA/edit",
    isOnSidebar: false,
  },
  {
    name: "Activities",
    link: "https://docs.google.com/spreadsheets/d/13C_TCrb2gkFifWkYkCDyggyAA4RNDmk_aVrCXnZ2P6Q/edit",
    isOnSidebar: false,
  },
  {
    name: "Group Events",
    path: Routes.GroupEvents,
    element: GroupEvents,
    isOnSidebar: true,
  },
  {
    name: "Tournaments",
    path: Routes.Tournaments,
    element: Tournaments,
    isOnSidebar: true,
    exceptionalRoles: [RoleEnum.MANAGER],
  },
  {
    name: "Tournament Detail",
    path: Routes.TournamentDetail,
    element: TournamentDetail,
    isOnSidebar: false,
    exceptionalRoles: [RoleEnum.MANAGER],
  },
  {
    name: "Campaign & Survey",
    isOnSidebar: true,
    children: [
      {
        name: "Event Survey Builder",
        path: Routes.EventSurveyBuilder,
        element: EventSurveyBuilder,
        isOnSidebar: true,
        exceptionalRoles: [RoleEnum.MANAGER],
      },
      {
        name: "Survey Redeem",
        path: Routes.SurveyRedeem,
        element: SurveyRedeem,
        isOnSidebar: true,
        exceptionalRoles: [
          RoleEnum.MANAGER,
          RoleEnum.BARISTA,
          RoleEnum.GAMEMASTER,
          RoleEnum.GAMEMANAGER,
        ],
      },
      {
        name: "Survey Analytics",
        path: Routes.SurveyAnalytics,
        element: SurveyAnalytics,
        isOnSidebar: true,
        exceptionalRoles: [RoleEnum.MANAGER],
      },
    ],
  },
  {
    name: "Event Survey Builder",
    path: Routes.EventSurveyBuilder,
    element: EventSurveyBuilder,
    isOnSidebar: false,
    exceptionalRoles: [RoleEnum.MANAGER],
  },
  {
    name: "Event Survey Questions",
    path: Routes.EventSurveyQuestions,
    element: EventSurveyQuestions,
    isOnSidebar: false,
    exceptionalRoles: [RoleEnum.MANAGER],
  },
  {
    name: "Survey Redeem",
    path: Routes.SurveyRedeem,
    element: SurveyRedeem,
    isOnSidebar: false,
    exceptionalRoles: [
      RoleEnum.MANAGER,
      RoleEnum.BARISTA,
      RoleEnum.GAMEMASTER,
      RoleEnum.GAMEMANAGER,
    ],
  },
  {
    name: "Survey Analytics",
    path: Routes.SurveyAnalytics,
    element: SurveyAnalytics,
    isOnSidebar: false,
    exceptionalRoles: [RoleEnum.MANAGER],
  },
];

export const NO_IMAGE_URL =
  "https://res.cloudinary.com/dvbg/image/upload/ar_4:4,c_crop/c_fit,h_100/davinci/no-image_pyet1d.jpg";
