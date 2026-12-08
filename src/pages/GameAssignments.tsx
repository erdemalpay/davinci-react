import { useState } from "react";
import { RiListCheck3, RiUserAddLine } from "react-icons/ri";
import AssignGame from "../components/games/AssignGame";
import GameAssignments from "../components/games/GameAssignments";
import { Header } from "../components/header/Header";
import UnifiedTabPanel from "../components/panelComponents/TabPanel/UnifiedTabPanel";
import { useGeneralContext } from "../context/General.context";
import { useUserContext } from "../context/User.context";
import { GamesPageTabEnum } from "../types";
import { useGetPanelControlPages } from "../utils/api/panelControl/page";

export const GameAssignmentsPageTabs = [
  {
    number: GamesPageTabEnum.ASSIGNGAME,
    label: "Assign Game",
    icon: <RiUserAddLine className="text-lg font-thin" />,
    content: <AssignGame />,
    isDisabled: false,
  },
  {
    number: GamesPageTabEnum.ASSIGNMENTS,
    label: "Game Assignments",
    icon: <RiListCheck3 className="text-lg font-thin" />,
    content: <GameAssignments />,
    isDisabled: false,
  },
];

export default function GameAssignmentsPage() {
  const [activeTab, setActiveTab] = useState<number>(0);
  const { setCurrentPage, setSearchQuery } = useGeneralContext();
  const { user } = useUserContext();
  const pages = useGetPanelControlPages();

  if (!user || pages.length === 0) return <></>;

  // Tab visibility comes from the panel-control page (e.g. Assign Game is Manager-only).
  const currentPageTabs = pages.find(
    (page) => page._id === "game_assignments"
  )?.tabs;
  const tabs = GameAssignmentsPageTabs.map((tab) => {
    const foundTab = currentPageTabs?.find((item) => item.name === tab.label);
    return {
      ...tab,
      isDisabled: foundTab
        ? !foundTab.permissionRoles?.includes(user.role._id)
        : false,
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
