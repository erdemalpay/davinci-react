import { useState } from "react";
import {
  MdEventNote,
  MdOutlineCalendarMonth,
  MdOutlineEditCalendar,
} from "react-icons/md";
import CafeActivityCalendar from "../components/activities/CafeActivityCalendar";
import EventCalendarTab from "../components/activities/eventCalendar/EventCalendarTab";
import MonthlyCafeActivities from "../components/activities/MonthlyCafeActivities";
import { Header } from "../components/header/Header";
import UnifiedTabPanel from "../components/panelComponents/TabPanel/UnifiedTabPanel";
import { useGeneralContext } from "../context/General.context";
import { useUserContext } from "../context/User.context";
import { ActivitiesPageTabEnum } from "../types";
import { useGetPanelControlPages } from "../utils/api/panelControl/page";

export const ActivitiesPageTabs = [
  {
    number: ActivitiesPageTabEnum.CAFE_ACTIVITIES,
    label: "Cafe Activities",
    icon: <MdEventNote className="text-lg font-thin" />,
    content: <CafeActivityCalendar />,
    isDisabled: false,
  },
  {
    number: ActivitiesPageTabEnum.MONTHLY_CAFE_ACTIVITIES,
    label: "Monthly Cafe Activities",
    icon: <MdOutlineCalendarMonth className="text-lg font-thin" />,
    content: <MonthlyCafeActivities />,
    isDisabled: false,
  },
  {
    number: ActivitiesPageTabEnum.EVENT_CALENDAR,
    label: "Event Calendar",
    icon: <MdOutlineEditCalendar className="text-lg font-thin" />,
    content: <EventCalendarTab />,
    isDisabled: false,
  },
];

export default function Activities() {
  const [activeTab, setActiveTab] = useState<number>(0);
  const { setCurrentPage, setSearchQuery } = useGeneralContext();
  const currentPageId = "activities";
  const pages = useGetPanelControlPages();
  const { user } = useUserContext();
  if (!user || (pages && pages?.length === 0)) return <></>;
  const currentPageTabs = pages.find(
    (page) => page._id === currentPageId
  )?.tabs;
  const tabs = ActivitiesPageTabs.map((tab) => {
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
      <div className="flex flex-col gap-2 mt-5">
        <UnifiedTabPanel
          tabs={tabs}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          additionalOpenAction={() => {
            setCurrentPage(1);
            setSearchQuery("");
          }}
          allowOrientationToggle={true}
        />
      </div>
    </>
  );
}
