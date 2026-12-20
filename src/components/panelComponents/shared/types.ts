import { Dispatch, SetStateAction } from "react";

export interface Tab {
  number: number;
  content: React.ReactNode;
  icon?: React.ReactNode | null;
  label: string;
  count?: number;
  isDisabled: boolean;
  onOpenAction?: () => void;
  onCloseAction?: () => void;
  adjustedNumber?: number;
}

export interface BreadCrumbItem {
  title: string;
  path: string;
}

export interface ActionType<T> {
  name: string;
  isModal?: boolean;
  className?: string;
  icon?: React.ReactNode;
  isButton?: boolean;
  buttonClassName?: string;
  isDisabled?: boolean | ((row: T) => boolean);
  node?: (row: T) => React.ReactNode;
  modal?: React.ReactNode;
  onClick?: (row: T) => void;
  isModalOpen?: boolean;
  setIsModal?: (value: boolean) => void;
  setRow?: (value: T) => void;
  isPath?: boolean;
  path?: string;
}

export interface FilterType<T> {
  node: React.ReactNode;
  label?: string;
  isUpperSide: boolean;
  isDisabled?: boolean;
  // Telefonda alt taraftaki filtre de filtre menüsünün içinde gösterilir
  isInMobileMenu?: boolean;
  // Sayfa bunu telefonda kendisi gösteriyorsa filtre menüsüne konmaz
  isHiddenInMobileMenu?: boolean;
}

export interface RowKeyType<T> {
  key: string;
  node?: (row: T) => React.ReactNode;
  isParseFloat?: boolean;
  isOptional?: boolean;
  isImage?: boolean;
  className?: string;
  options?: {
    label: string;
    bgColor: string; // must be css color
    textColor: string; // must be css color
  }[];
}
export interface ColumnType {
  key: string;
  isSortable: boolean;
  isAddable?: boolean;
  className?: string;
  columnClassName?: string;
  isActive?: boolean;
  correspondingKey?: string;
  node?: (columnClassName?: string) => React.ReactNode;
  onClick?: () => void;
}
type FormElementsState = {
  [key: string]: any; // Adjust the type as needed for your form elements
};

export interface PanelFilterType {
  isFilterPanelActive: boolean;
  inputs: GenericInputType[];
  formElements: FormElementsState; // Add this to hold the current form state
  setFormElements: Dispatch<SetStateAction<FormElementsState>>; // Add this to update the form state
  closeFilters: () => void;
  isApplyButtonActive?: boolean;
  isFilterPanelCoverTable?: boolean;
  additionalFilterCleanFunction?: () => void;
  isCloseButtonActive?: boolean;
}
export interface GenericInputType {
  type: InputTypes;
  required: boolean;
  additionalType?: string;
  formKey: string;
  options?: any[];
  label?: string;
  placeholder?: string;
  folderName?: string;
  isSelectAbove?: boolean;
  isSelectBelow?: boolean;
  isSelectAlwaysVisible?: boolean;
  inputClassName?: string;
  labelClassName?: string;
  isMultiple?: boolean;
  isDatePicker?: boolean;
  suggestedOption?: { value: string; label: string }[] | null;
  isDateInitiallyOpen?: boolean;
  isTopFlexRow?: boolean;
  isDisabled?: boolean;
  gridRow?: number;
  gridCol?: number;
  minNumber?: number;
  isNumberButtonsActive?: boolean;
  isOnClearActive?: boolean;
  isAutoFill?: boolean;
  isMinNumber?: boolean;
  isDebounce?: boolean;
  isDatePickerLabel?: boolean;
  isArrowsEnabled?: boolean;
  triggerTabOpenOnChangeFor?: string;
  isSortDisabled?: boolean;
  minCharacters?: number;
  quickOptions?: any[];
  allOptions?: any[];
  setIsExtraModalOpen?: Dispatch<SetStateAction<boolean>>;
  isExtraModalOpen?: boolean;
  extraModal?: React.ReactNode;
  handleTriggerTabOptions?: (value: any) => {
    value: any;
    label: string;
    imageUrl?: string;
  }[];
  additionalOnChange?: (
    value: any,
    setFormElements?: Dispatch<SetStateAction<FormElementsState>>
  ) => void;
  onChangeTrigger?: (value: any) => void;
  isReadOnly?: boolean;
  // onClick, oluşturulan kaydın değerini forma yazan `select` fonksiyonunu alır
  createNew?: {
    label: string;
    onClick: (select: (value: number | string) => void) => void;
  };
  helperText?: string;
  helperNode?: React.ReactNode;
  invalidateKeys?: {
    key: string;
    defaultValue:
      | string
      | boolean
      | number
      | undefined
      | Array<string>
      | Array<number>;
  }[];
}

export interface FormKeyType {
  key: string;
  type: string;
}

export enum InputTypes {
  TEXT = "text",
  DATE = "date",
  NUMBER = "number",
  SELECT = "select",
  TEXTAREA = "textarea",
  IMAGE = "image",
  PASSWORD = "password",
  TIME = "time",
  COLOR = "color",
  CHECKBOX = "checkbox",
  CUSTOMINPUT = "customInput",
  HOUR = "hour",
  MONTHYEAR = "monthYear",
  TAB = "tab",
  DAILYHOURS = "dailyHours",
  QUICKSELECT = "quickSelect",
  AUTOCOMPLETE = "autocomplete",
}
export enum FormKeyTypeEnum {
  STRING = "string",
  NUMBER = "number",
  COLOR = "color",
  DATE = "date",
  BOOLEAN = "boolean",
  CHECKBOX = "checkbox",
  ARRAY = "array",
}

export interface NavigationType {
  name: string;
  path: string;
  additionalSubmitFunction?: () => void;
  canBeClicked: boolean;
}

export interface DateRangeFilterType {
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
}
