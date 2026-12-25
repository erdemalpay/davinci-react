import { format } from "date-fns";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiEdit } from "react-icons/fi";
import { HiOutlineTrash } from "react-icons/hi2";
import { Fair, FairStatus } from "../../types";
import { UpdatePayload } from "../../utils/api";
import { FairForm, useFairMutations, useGetFairs } from "../../utils/api/fair";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import GenericTable from "../panelComponents/Tables/GenericTable";

type FairRow = {
  _id: number;
  name: string;
  createdAt: string;
  sortableCreatedAt: string;
  status: string;
};

interface Props {
  onSelectFair: (fairId: number) => void;
}

const FairList = ({ onSelectFair }: Props) => {
  const { t } = useTranslation();
  const fairs = useGetFairs();
  const { createFair, updateFair, deleteFair } = useFairMutations();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [rowToAction, setRowToAction] = useState<FairRow>();

  const statusLabels: Record<FairStatus, string> = {
    [FairStatus.ONGOING]: t("Ongoing"),
    [FairStatus.FINISHED]: t("Finished"),
  };

  // Sunucu cevabı gelmemiş fuarın numarası ve lokasyonu yoktur
  const rows: FairRow[] = fairs
    .filter((fair) => fair?._id)
    .map((fair) => ({
      _id: fair._id,
      name: fair.location.name,
      createdAt: format(new Date(fair.createdAt), "dd/MM/yyyy"),
      sortableCreatedAt: fair.createdAt,
      status: statusLabels[fair.status],
    }));

  const columns = [
    { key: t("Fair Name"), isSortable: true, correspondingKey: "name" },
    {
      key: t("Created At"),
      isSortable: true,
      correspondingKey: "sortableCreatedAt",
    },
    { key: t("Status"), isSortable: true, correspondingKey: "status" },
    { key: t("Actions"), isSortable: false },
  ];
  const rowKeys = [
    {
      key: "name",
      node: (row: FairRow) => (
        <button
          className="text-left font-medium hover:text-blue-600 transition-colors"
          onClick={() => onSelectFair(row._id)}
        >
          {row.name}
        </button>
      ),
    },
    { key: "createdAt" },
    { key: "status" },
  ];

  const inputs = [
    {
      type: InputTypes.TEXT,
      formKey: "name",
      label: t("Fair Name"),
      placeholder: t("Fair Name"),
      required: true,
    },
  ];
  const formKeys = [{ key: "name", type: FormKeyTypeEnum.STRING }];

  const addButton = {
    name: t("Create Fair"),
    isModal: true,
    modal: (
      <GenericAddEditPanel
        isOpen={isAddModalOpen}
        close={() => setIsAddModalOpen(false)}
        inputs={inputs}
        formKeys={formKeys}
        submitItem={(item) => createFair(item as FairForm)}
        topClassName="flex flex-col gap-2 "
      />
    ),
    isModalOpen: isAddModalOpen,
    setIsModal: setIsAddModalOpen,
    isPath: false,
    icon: null,
    className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500 ",
  };

  const actions = [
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
          submitItem={(item) =>
            updateFair(item as UpdatePayload<Fair & FairForm>)
          }
          isEditMode
          topClassName="flex flex-col gap-2 "
          itemToEdit={{
            id: rowToAction._id,
            updates: { name: rowToAction.name },
          }}
        />
      ) : null,
      isModalOpen: isEditModalOpen,
      setIsModal: setIsEditModalOpen,
      isPath: false,
    },
    {
      name: t("Delete"),
      icon: <HiOutlineTrash />,
      className: "text-red-500 cursor-pointer text-2xl",
      isModal: true,
      setRow: setRowToAction,
      modal: rowToAction ? (
        <ConfirmationDialog
          isOpen={isDeleteDialogOpen}
          close={() => setIsDeleteDialogOpen(false)}
          confirm={() => {
            deleteFair(rowToAction._id);
            setIsDeleteDialogOpen(false);
          }}
          title={t("Delete Fair")}
          text={`${rowToAction.name} ${t("DeleteFairMessage")}`}
        />
      ) : null,
      isModalOpen: isDeleteDialogOpen,
      setIsModal: setIsDeleteDialogOpen,
      isPath: false,
    },
  ];

  return (
    <GenericTable
      rowKeys={rowKeys}
      columns={columns}
      rows={rows}
      title={t("Fairs")}
      addButton={addButton}
      actions={actions}
      isActionsActive
    />
  );
};

export default FairList;
