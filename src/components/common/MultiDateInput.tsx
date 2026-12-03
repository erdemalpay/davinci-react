import {
  Popover,
  PopoverContent,
  PopoverHandler,
} from "@material-tailwind/react";
import { format, parseISO } from "date-fns";
import { tr } from "date-fns/locale";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { useTranslation } from "react-i18next";
import { IoCloseOutline } from "react-icons/io5";
import { LuCalendar } from "react-icons/lu";

type Props = {
  selectedDates: string[]; // "yyyy-MM-dd"
  onChange: (dates: string[]) => void;
};

export function MultiDateInput({ selectedDates, onChange }: Props) {
  const { t } = useTranslation();
  const selected = selectedDates.map((date) => parseISO(date));

  const handleSelect = (days: Date[] | undefined) => {
    onChange((days ?? []).map((day) => format(day, "yyyy-MM-dd")));
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  return (
    <div className="flex flex-col gap-2">
      <Popover placement="bottom-start">
        <PopoverHandler>
          <button
            type="button"
            className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5 shadow-sm hover:border-blue-400 transition-colors cursor-pointer"
          >
            <LuCalendar className="text-gray-400 text-sm flex-shrink-0" />
            <span
              className={`text-sm whitespace-nowrap ${
                selectedDates.length
                  ? "text-gray-800 font-medium"
                  : "text-gray-400"
              }`}
            >
              {selectedDates.length
                ? t("{{count}} day(s) selected", {
                    count: selectedDates.length,
                  })
                : t("Select dates")}
            </span>
            {selectedDates.length > 0 && (
              <IoCloseOutline
                className="text-black hover:text-red-500 text-base flex-shrink-0 ml-1 transition-colors"
                onClick={handleClear}
              />
            )}
          </button>
        </PopoverHandler>
        <PopoverContent
          className="p-3 z-[9999]"
          style={
            {
              "--rdp-accent-color": "#3b82f6",
              "--rdp-accent-background-color": "#eff6ff",
            } as React.CSSProperties
          }
        >
          <DayPicker
            mode="multiple"
            selected={selected}
            onSelect={handleSelect}
            locale={tr}
            captionLayout="dropdown"
            startMonth={new Date(2020, 0)}
            endMonth={new Date(new Date().getFullYear() + 1, 11)}
          />
        </PopoverContent>
      </Popover>
      {selectedDates.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {[...selectedDates].sort().map((date) => (
            <span
              key={date}
              className="px-2 py-0.5 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-200"
            >
              {format(parseISO(date), "dd/MM/yyyy")}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
