import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BreakTypeEnum } from "../../types";
import { BusyStateDialog } from "./BusyStateDialog";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}));

describe("BusyStateDialog", () => {
  it("offers a break among the busy states", () => {
    const onSelect = vi.fn();
    render(<BusyStateDialog onSelect={onSelect} onCancel={vi.fn()} />);

    fireEvent.click(screen.getByText("Break"));
    expect(onSelect).toHaveBeenCalledWith(BreakTypeEnum.BREAK);
  });

  it("selects a busy state", () => {
    const onSelect = vi.fn();
    render(<BusyStateDialog onSelect={onSelect} onCancel={vi.fn()} />);

    fireEvent.click(screen.getByText("I'm taking a payment"));
    expect(onSelect).toHaveBeenCalledWith(BreakTypeEnum.TAKING_PAYMENT);
  });

  it("sends only the first pick of a double tap", () => {
    const onSelect = vi.fn();
    render(<BusyStateDialog onSelect={onSelect} onCancel={vi.fn()} />);

    const button = screen.getByText("I'm preparing an order");
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(BreakTypeEnum.PREPARING_ORDER);
  });

  it("offers the warehouse, no longer WC", () => {
    const onSelect = vi.fn();
    render(<BusyStateDialog onSelect={onSelect} onCancel={vi.fn()} />);

    expect(screen.queryByText("WC")).toBeNull();
    expect(screen.queryByText("I'm cleaning the bar")).toBeNull();
    fireEvent.click(screen.getByText("I'm at the warehouse"));
    expect(onSelect).toHaveBeenCalledWith(BreakTypeEnum.WAREHOUSE);
  });

  it("offers bar cleaning to baristas", () => {
    const onSelect = vi.fn();
    render(
      <BusyStateDialog onSelect={onSelect} onCancel={vi.fn()} isBarista />
    );

    fireEvent.click(screen.getByText("I'm cleaning the bar"));
    expect(onSelect).toHaveBeenCalledWith(BreakTypeEnum.BAR_CLEANING);
  });

  it("asks for an explanation for other", () => {
    const onSelect = vi.fn();
    render(<BusyStateDialog onSelect={onSelect} onCancel={vi.fn()} />);

    fireEvent.click(screen.getByText("Other"));
    const submit = screen.getByText("Mark me busy") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Explanation"), {
      target: { value: "  Depoya gidiyorum " },
    });
    fireEvent.click(submit);
    expect(onSelect).toHaveBeenCalledWith(
      BreakTypeEnum.OTHER,
      "Depoya gidiyorum"
    );
  });

  it("can be cancelled", () => {
    const onCancel = vi.fn();
    const onSelect = vi.fn();
    render(<BusyStateDialog onSelect={onSelect} onCancel={onCancel} />);

    fireEvent.click(screen.getByText("Cancel"));
    expect(onCancel).toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });
});
