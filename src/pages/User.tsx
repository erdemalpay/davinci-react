import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FaRegListAlt, FaRegUserCircle } from "react-icons/fa";
import { IoMdNotificationsOff } from "react-icons/io";
import { MdOutlineEventNote } from "react-icons/md";
import { useNavigate, useParams } from "react-router-dom";
import CommonSelectInput from "../components/common/SelectInput";
import GameAssignmentActions from "../components/games/UserGameAssignments";
import { Header } from "../components/header/Header";
import PersonalDetails from "../components/panelComponents/Profile/PersonalDetails";
import UnifiedTabPanel from "../components/panelComponents/TabPanel/UnifiedTabPanel";
import NotificationPreferences from "../components/notification/NotificationPreferences";
import GameMasterSummary from "../components/user/GameMasterSummary";
import GamesIKnow from "../components/user/GamesIKnow";
import GamesIMentored from "../components/user/GamesIMentored";
import ServicePersonalSummary from "../components/user/ServicePersonalSummary";
import UserGameAssignments from "../components/user/UserGameAssignments";
import { useGeneralContext } from "../context/General.context";
import { useUserContext } from "../context/User.context";
import { RoleEnum } from "../types";
import { useGetMentorGamePlays } from "../utils/api/gameplay";
import {
  MinimalUser,
  useGetUsersMinimal,
  useGetUserWithId,
} from "../utils/api/user";

export default function UserView() {
  const navigate = useNavigate();
  const { userId } = useParams();
  const {
    setCurrentPage,
    userPageActiveTab,
    setUserPageActiveTab,
    setSearchQuery,
    setSortConfigKey,
  } = useGeneralContext();
  const { user: viewer } = useUserContext();
  const [tabPanelKey, setTabPanelKey] = useState(0);
  const [selectedUser, setSelectedUser] = useState<MinimalUser>();
  const user = useGetUserWithId(userId as string);
  const { t } = useTranslation();
  const users = useGetUsersMinimal();
  const { data } = useGetMentorGamePlays(userId as string);
  const userOptions = users?.map((user) => {
    return {
      value: user._id,
      label: user.name,
    };
  });
  const tabs = [
    {
      number: 0,
      label: "Personal Details",
      icon: <FaRegUserCircle className="text-lg font-thin" />,
      content: user && <PersonalDetails isEditable={false} user={user} />,
      isDisabled: false,
    },
    {
      number: 1,
      label: "Mentored Games",
      icon: <MdOutlineEventNote className="text-lg font-thin" />,
      content: user && data && (
        <div className="px-4 w-full">
          <GamesIMentored data={data} />
        </div>
      ),
      isDisabled: !(
        user?.role._id === RoleEnum.GAMEMASTER ||
        user?.role._id === RoleEnum.GAMEMANAGER ||
        user?.role._id === RoleEnum.MANAGER
      ),
    },
    {
      number: 2,
      label: `${t("Known Games")}(${user?.userGames.length})`,
      icon: <MdOutlineEventNote className="text-lg font-thin" />,
      content: user && (
        <div className="px-4 w-full">
          <GamesIKnow userId={user._id} />
        </div>
      ),
      isDisabled: !(
        user?.role._id === RoleEnum.GAMEMASTER ||
        user?.role._id === RoleEnum.GAMEMANAGER ||
        user?.role._id === RoleEnum.MANAGER
      ),
    },
    {
      number: 3,
      label: `${t("Assign Game")}`,
      icon: <FaRegListAlt className="text-lg font-thin" />,
      content: user && (
        <div className="px-4 w-full">
          <GameAssignmentActions userId={user._id} />
        </div>
      ),
      // Only managers assign games.
      isDisabled:
        viewer?.role._id !== RoleEnum.MANAGER ||
        !(
          user?.role._id === RoleEnum.GAMEMANAGER ||
          user?.role._id === RoleEnum.GAMEMASTER
        ),
    },
    {
      number: 4,
      label: `${t("User Game Assignments")}`,
      icon: <FaRegListAlt className="text-lg font-thin" />,
      content: user && <UserGameAssignments userId={user._id} />,
      isDisabled: !(
        user?.role._id === RoleEnum.GAMEMANAGER ||
        user?.role._id === RoleEnum.GAMEMASTER
      ),
    },

    {
      number: 5,
      label: `${t("User Summary")}`,
      icon: <FaRegListAlt className="text-lg font-thin" />,
      content: user && (
        <div className="px-4 w-full">
          <GameMasterSummary userId={user._id} />
        </div>
      ),
      isDisabled: !(
        user?.role._id === RoleEnum.GAMEMANAGER ||
        user?.role._id === RoleEnum.GAMEMASTER
      ),
    },

    {
      number: 6,
      label: `${t("User Summary")}`,
      icon: <FaRegListAlt className="text-lg font-thin" />,
      content: user && (
        <div className="px-4 w-full">
          <ServicePersonalSummary userId={user._id} />
        </div>
      ),
      isDisabled: !(
        user?.role._id === RoleEnum.BARISTA ||
        user?.role._id === RoleEnum.SERVICE ||
        user?.role._id === RoleEnum.BARCHEF ||
        user?.role._id === RoleEnum.OPERATIONSASISTANT
      ),
    },
    {
      number: 5,
      label: "Notification Preferences",
      icon: <IoMdNotificationsOff className="text-lg font-thin" />,
      content: user && (
        <NotificationPreferences
          targetUserId={user._id}
          isManagerView={true}
        />
      ),
      isDisabled: viewer?.role._id !== RoleEnum.MANAGER,
    },
  ];
  if (!user) return <></>;
  return (
    <>
      <Header showLocationSelector={false} />
      <div className="flex flex-col gap-4">
        <div className="w-[98%] mx-auto mt-4">
          <div className="sm:w-1/4 ">
            <CommonSelectInput
              options={userOptions}
              value={
                selectedUser
                  ? {
                      value: selectedUser._id,
                      label: selectedUser.name,
                    }
                  : {
                      value: user._id,
                      label: user.name,
                    }
              }
              onChange={(selectedOption) => {
                setSelectedUser(
                  users?.find((user) => user._id === selectedOption?.value)
                );
                setCurrentPage(1);
                // setRowsPerPage(RowPerPageEnum.FIRST);
                setSearchQuery("");
                setTabPanelKey(tabPanelKey + 1);
                setSortConfigKey(null);
                navigate(`/user/${selectedOption?.value}`);
              }}
              placeholder={t("Select a user")}
            />
          </div>
        </div>

        {user && (
          <UnifiedTabPanel
            key={tabPanelKey}
            tabs={tabs}
            activeTab={userPageActiveTab}
            setActiveTab={setUserPageActiveTab}
            additionalOpenAction={() => {
              setCurrentPage(1);
              setSearchQuery("");
            }}
            allowOrientationToggle={true}
          />
        )}
      </div>
    </>
  );
}
